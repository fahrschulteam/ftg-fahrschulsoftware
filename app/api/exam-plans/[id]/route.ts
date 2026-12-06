import {validateSlots,slotCapacity,minute,slotClass} from '@/lib/exam-slots';
import {examMinute,examFailure,validateExamList} from '@/lib/exam-booking';
import { eq, inArray } from "drizzle-orm";
import { getDb } from "../../../../db";
import { appointments, examPlanCandidates, examPlans, invoices, students, lessonQrSessions, lessonQrTokens, mobileAttendance, serviceEntries, studentEvents, vehicleTrips } from "../../../../db/schema";
import {syncTrainingCompletion} from '@/lib/training-completion';
import {syncPracticalAppointments} from '@/lib/exam-appointments';

const examTypes = new Set(["praktisch", "theoretisch"]); const statuses = new Set(["entwurf", "geplant", "abgeschlossen"]);
function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

// Theorieprüfung: Datum, Uhrzeit, Ort, Bezeichnung, Platzzahl und Freigabe ändern.
async function updateTheoryPlan(existing: typeof examPlans.$inferSelect, payload: Record<string, unknown>) {
  const examDate = clean(payload.examDate, 10), startTime = clean(payload.startTime, 5), location = clean(payload.location, 120), seats = Math.round(Number(payload.capacity));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) return Response.json({ error: "Bitte ein gültiges Datum angeben." }, { status: 400 });
  if (startTime) examMinute(startTime);
  const linked = await getDb().select().from(examPlanCandidates).where(eq(examPlanCandidates.planId, existing.id));
  if (!Number.isInteger(seats) || seats < 1 || seats > 30) return Response.json({ error: "Bitte 1 bis 30 Plätze angeben." }, { status: 400 });
  if (seats < linked.length) return Response.json({ error: `Es sind schon ${linked.length} Schüler eingetragen. Die Platzzahl kann nicht darunter liegen.` }, { status: 409 });
  if (linked.some((c) => c.appointmentId) && (existing.examDate !== examDate || existing.startTime !== startTime || existing.location !== location)) return Response.json({ error: "Übernommene Termine bitte im Verwaltungskalender bearbeiten." }, { status: 409 });
  const now = new Date().toISOString();
  const status = linked.length && linked.every((c) => c.examResult !== "ausstehend") ? "abgeschlossen" : linked.some((c) => c.appointmentId) ? "geplant" : "entwurf";
  await getDb().update(examPlans).set({ title: clean(payload.title, 180) || "Theorieprüfung", examDate, startTime, location, capacity: seats, published: payload.published === true, status, note: clean(payload.note, 2000), updatedAt: now }).where(eq(examPlans.id, existing.id));
  if (linked.length && existing.startTime !== startTime) await getDb().update(examPlanCandidates).set({ startTime, updatedAt: now }).where(eq(examPlanCandidates.planId, existing.id));
  return Response.json({ ok: true });
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const payload = await request.json() as Record<string, unknown>;
    const [theoryPlan] = await getDb().select().from(examPlans).where(eq(examPlans.id, id));
    if (theoryPlan?.examType === "theoretisch") return updateTheoryPlan(theoryPlan, payload);
    const examType = clean(payload.examType, 20); const examDate = clean(payload.examDate, 10); const status = clean(payload.status, 30) || "entwurf"; const capacity = Math.max(1, Math.min(100, Number(payload.capacity) || 1));
    const slots=validateSlots(payload.slots,clean(payload.startTime,5));const capacityMinutes=slotCapacity(slots,clean(payload.startTime,5));
    if(!/^\d{4}-\d{2}-\d{2}$/.test(examDate)||!Number.isInteger(capacity)||(examType==='praktisch'&&(!Number.isInteger(capacityMinutes)||capacityMinutes<1||capacityMinutes>960)))return Response.json({error:'Bitte Datum und ein gültiges Kontingent angeben.'},{status:400});
    if(examType==='praktisch'&&examMinute(clean(payload.startTime,5))+capacityMinutes>=1440)return Response.json({error:'Das Minutenkontingent muss am Prüfungstag enden.'},{status:400});
    if (!examTypes.has(examType) || !examDate || !statuses.has(status)) return Response.json({ error: "Prüfungsart, Datum und Status sind erforderlich." }, { status: 400 });
    const [existing]=await getDb().select().from(examPlans).where(eq(examPlans.id,id));
    if(!existing)return Response.json({error:'Prüfungsplanung nicht gefunden.'},{status:404});
    const linked=await getDb().select().from(examPlanCandidates).where(eq(examPlanCandidates.planId,id));
    if(linked.some(c=>c.appointmentId)&&(existing.examDate!==examDate||existing.startTime!==clean(payload.startTime,5)||existing.location!==clean(payload.location,120)))return Response.json({error:'Übernommene Termine bitte im Verwaltungskalender bearbeiten.'},{status:409});
    const revised=linked.map(c=>{const slot=slots.find(s=>s.id===c.slotId);if(!slot)throw Error('Bitte zuerst den Schüler vom zu entfernenden Platz lösen.');if(slotClass(slot.licenseClass)!==c.licenseClass)throw Error('Die Klasse eines belegten Platzes kann nicht geändert werden.');if(c.appointmentId&&(slot.startTime!==c.startTime||slot.durationMinutes!==c.durationMinutes))throw Error('Übernommene Termine bitte im Verwaltungskalender bearbeiten.');return {...c,startTime:slot.startTime,durationMinutes:slot.durationMinutes,position:slots.indexOf(slot)+1};});
    if(payload.published===true)validateExamList({startTime:clean(payload.startTime,5),capacityMinutes},revised);
    const db=getDb(),now=new Date().toISOString(),startTime=clean(payload.startTime,5);
    // Widen the temporary window within one transaction, then update occupied slots and commit the final window.
    const temporaryStart=existing.startTime<startTime?existing.startTime:startTime;
    const temporaryCapacity=Math.max(minute(existing.startTime)+existing.capacityMinutes,minute(startTime)+capacityMinutes)-minute(temporaryStart)+linked.reduce((n,c)=>n+c.durationMinutes,0);
    const writes:any[]=[db.update(examPlans).set({slots:JSON.stringify(slots),startTime:temporaryStart,capacityMinutes:temporaryCapacity}).where(eq(examPlans.id,id))];
    for(const c of revised.sort((a,b)=>a.durationMinutes-b.durationMinutes))writes.push(db.update(examPlanCandidates).set({startTime:c.startTime,durationMinutes:c.durationMinutes,position:c.position,updatedAt:now}).where(eq(examPlanCandidates.id,c.id)));
    writes.push(db.update(examPlans).set({slots:JSON.stringify(slots),examType,title:clean(payload.title,180)||'Praktische Prüfung',examDate,startTime,location:clean(payload.location,120),capacity:slots.length,capacityMinutes,published:payload.published===true,licenseClass:'alle',status:linked.length&&linked.every(c=>c.examResult!=='ausstehend')?'abgeschlossen':linked.some(c=>c.appointmentId)?'geplant':status,note:clean(payload.note,2000),updatedAt:now}).where(eq(examPlans.id,id)));
    await db.batch(writes as [any,...any[]]);
    // Prüfungen mit Fahrlehrer stehen immer auch im Kalender (auch nachträglich).
    const sync = await syncPracticalAppointments(id);
    if (sync.conflicts.length) return Response.json({ ok: true, warning: `Gespeichert, aber nicht im Kalender eingetragen: ${sync.conflicts.join(" ")}` });
    return Response.json({ ok: true });
  } catch(e) { return examFailure(e); }
}

// Löscht einen ganzen Prüfungstag. Mit ?mitTerminen=1 werden auch die bereits in den Kalender
// übernommenen Prüfungstermine entfernt. Gesperrt, sobald Ergebnisse, Abrechnung oder Fahrtenbuch betroffen sind.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const db = getDb(); const withAppointments = new URL(request.url).searchParams.get("mitTerminen") === "1";
    const candidates = await db.select().from(examPlanCandidates).where(eq(examPlanCandidates.planId, id));
    const appointmentIds = candidates.flatMap((c) => c.appointmentId ? [c.appointmentId] : []);
    if (appointmentIds.length && !withAppointments) return Response.json({ error: "Diese Prüfungstermine stehen schon im Kalender.", needsAppointments: true }, { status: 409 });
    const withResult = candidates.filter((c) => c.examResult && c.examResult !== "ausstehend");
    if (withResult.length) return Response.json({ error: `Bei ${withResult.length} Kandidat${withResult.length === 1 ? "" : "en"} ist schon ein Prüfungsergebnis eingetragen. Bitte das Ergebnis zuerst auf „ausstehend“ zurücksetzen.` }, { status: 409 });
    const feeIds = candidates.map((c) => "exam-fee-" + c.id); const fees = feeIds.length ? await db.select().from(serviceEntries).where(inArray(serviceEntries.id, feeIds)) : [];
    const billed = fees.filter((f) => f.status !== "offen" || f.invoiceId);
    if (billed.length) {
      // Konkret sagen, wer betroffen ist und auf welcher Rechnung das Entgelt steht.
      const people = await db.select({ id: students.id, firstName: students.firstName, lastName: students.lastName }).from(students).where(inArray(students.id, billed.map((f) => f.studentId)));
      const bills = await db.select({ id: invoices.id, invoiceNo: invoices.invoiceNo, status: invoices.status }).from(invoices).where(inArray(invoices.id, billed.flatMap((f) => f.invoiceId ? [f.invoiceId] : [])));
      const list = billed.map((f) => { const p = people.find((x) => x.id === f.studentId); const b = bills.find((x) => x.id === f.invoiceId); return `${p ? `${p.firstName} ${p.lastName}` : "Fahrschüler"}${b ? ` (Rechnung ${b.invoiceNo}${b.status === "entwurf" ? ", Entwurf" : ""})` : ""}`; });
      return Response.json({ error: `Prüfungsentgelt bereits abgerechnet bei: ${list.join(", ")}. Bitte zuerst diese Rechnung stornieren (bei einem Entwurf genügt Stornieren des Entwurfs), dann den Prüfungstag löschen.` }, { status: 409 });
    }
    if (appointmentIds.length) {
      const trips = await db.select({ id: vehicleTrips.id }).from(vehicleTrips).where(inArray(vehicleTrips.appointmentId, appointmentIds)).limit(1);
      if (trips.length) return Response.json({ error: "Zu diesen Prüfungen gibt es schon Fahrtenbuch-Einträge. Bitte die Termine einzeln im Kalender bearbeiten." }, { status: 409 });
    }
    const resultIds = candidates.map((c) => "exam-result-" + c.id);
    const writes = [
      ...(feeIds.length ? [db.delete(serviceEntries).where(inArray(serviceEntries.id, feeIds))] : []),
      ...(resultIds.length ? [db.delete(studentEvents).where(inArray(studentEvents.id, resultIds))] : []),
      ...(appointmentIds.length ? [
        db.delete(studentEvents).where(inArray(studentEvents.appointmentId, appointmentIds)),
        db.delete(mobileAttendance).where(inArray(mobileAttendance.appointmentId, appointmentIds)),
        db.delete(lessonQrTokens).where(inArray(lessonQrTokens.appointmentId, appointmentIds)),
        db.delete(lessonQrSessions).where(inArray(lessonQrSessions.appointmentId, appointmentIds)),
        db.delete(appointments).where(inArray(appointments.id, appointmentIds)),
      ] : []),
      db.delete(examPlanCandidates).where(eq(examPlanCandidates.planId, id)),
      db.delete(examPlans).where(eq(examPlans.id, id)),
    ];
    await db.batch(writes as [any, ...any[]]);
    for (const studentId of new Set(candidates.map((c) => c.studentId))) await syncTrainingCompletion(studentId);
    return Response.json({ ok: true, removedAppointments: appointmentIds.length });
  } catch { return Response.json({ error: "Prüfungstag konnte nicht gelöscht werden." }, { status: 500 }); }
}
