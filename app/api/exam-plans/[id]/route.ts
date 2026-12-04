import {validateSlots,slotCapacity,minute,slotClass} from '@/lib/exam-slots';
import {examMinute,examFailure,validateExamList} from '@/lib/exam-booking';
import { eq, inArray } from "drizzle-orm";
import { getDb } from "../../../../db";
import { examPlanCandidates, examPlans, serviceEntries, studentEvents } from "../../../../db/schema";

const examTypes = new Set(["praktisch"]); const statuses = new Set(["entwurf", "geplant", "abgeschlossen"]);
function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const payload = await request.json() as Record<string, unknown>; const examType = clean(payload.examType, 20); const examDate = clean(payload.examDate, 10); const status = clean(payload.status, 30) || "entwurf"; const capacity = Math.max(1, Math.min(100, Number(payload.capacity) || 1));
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
    return Response.json({ ok: true });
  } catch(e) { return examFailure(e); }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const db = getDb(); const candidates = await db.select().from(examPlanCandidates).where(eq(examPlanCandidates.planId, id));
    if (candidates.some((candidate) => candidate.appointmentId)) return Response.json({ error: "Bereits übernommene Prüfungstermine müssen zuerst im Kalender bearbeitet werden." }, { status: 409 });
    const feeIds=candidates.map(c=>'exam-fee-'+c.id);const fees=feeIds.length?await db.select().from(serviceEntries).where(inArray(serviceEntries.id,feeIds)):[];
    if(fees.some(f=>f.status!=='offen'||f.invoiceId))return Response.json({error:'Prüfungsentgelte sind bereits abgerechnet. Bitte zuerst die Abrechnung korrigieren.'},{status:409});
    await db.batch([db.delete(serviceEntries).where(inArray(serviceEntries.id,feeIds)),db.delete(studentEvents).where(inArray(studentEvents.id,candidates.map(c=>'exam-result-'+c.id))),db.delete(examPlanCandidates).where(eq(examPlanCandidates.planId,id)),db.delete(examPlans).where(eq(examPlans.id,id))]);
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Prüfungsplanung konnte nicht gelöscht werden." }, { status: 500 }); }
}
