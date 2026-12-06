import {examFailure,examMinute} from '@/lib/exam-booking';
import {syncTrainingCompletion} from '@/lib/training-completion';
import {addMinutes,examAppointmentWrites,examConflict} from '@/lib/exam-appointments';
import { and, eq } from "drizzle-orm";
import { getDb } from "../../../../../../db";
import { appointments, examPlanCandidates, examPlans, studentEvents, serviceEntries, vehicleTrips } from "../../../../../../db/schema";

const results = new Set(["ausstehend", "bestanden", "nicht_bestanden"]);
function clean(value: unknown, max = 120) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function PUT(request: Request, { params }: { params: Promise<{ id: string; candidateId: string }> }) {
  try {
    const { id: planId, candidateId } = await params; const payload = await request.json() as Record<string, unknown>; const examResult = clean(payload.examResult, 40) || "ausstehend"; const durationMinutes = Math.max(0, Math.min(240, Number(payload.durationMinutes) || 0)); const startOdometer = Math.max(0, Number(payload.startOdometer) || 0); const endOdometer = Math.max(0, Number(payload.endOdometer) || 0);
    if (!results.has(examResult)) return Response.json({ error: "Ungültiges Prüfungsergebnis." }, { status: 400 });
    if (endOdometer && endOdometer < startOdometer) return Response.json({ error: "Der Kilometerstand am Ende darf nicht kleiner sein als zu Beginn." }, { status: 400 });
    const db = getDb(); const [current] = await db.select().from(examPlanCandidates).where(and(eq(examPlanCandidates.id, candidateId), eq(examPlanCandidates.planId, planId))).limit(1);
    if (!current) return Response.json({ error: "Prüfungskandidat wurde nicht gefunden." }, { status: 404 });
    const [plan]=await db.select().from(examPlans).where(eq(examPlans.id,planId));
    if(!plan)return Response.json({error:'Prüfungsplanung nicht gefunden.'},{status:404});
    if(!current.appointmentId&&plan.examType==='praktisch'){
      const start=examMinute(clean(payload.startTime,5)),first=examMinute(plan.startTime);
      if(!Number.isInteger(durationMinutes)||durationMinutes<1||!plan.capacityMinutes||start<first||start+durationMinutes>first+plan.capacityMinutes)return Response.json({error:'Start und Dauer müssen im Minutenkontingent liegen.'},{status:409});
    }
    if(current.slotId&&(current.startTime!==clean(payload.startTime,5)||current.durationMinutes!==durationMinutes||current.licenseClass!==(clean(payload.licenseClass,20)||'B')))return Response.json({error:'Klasse und Zeiten bitte unter Prüfungsplätze bearbeiten.'},{status:409});
    const now = new Date().toISOString();
    const instructor = clean(payload.instructor), vehicle = clean(payload.vehicle);
    // Praktische Prüfung mit Fahrlehrer: sofort zeitgenau im Kalender (bzw. dort Fahrlehrer/Fahrzeug nachziehen).
    if (plan.examType === "praktisch" && instructor) {
      const start = current.appointmentId ? current.startTime : clean(payload.startTime, 5), minutes = current.appointmentId ? current.durationMinutes : durationMinutes;
      if (!current.appointmentId || instructor !== current.instructor || vehicle !== current.vehicle) {
        const conflict = await examConflict(plan.examDate, start, addMinutes(start, minutes), instructor, vehicle, current.appointmentId);
        if (conflict) return Response.json({ error: conflict }, { status: 409 });
      }
    }
    if (current.appointmentId && plan.examType === "praktisch" && (instructor !== current.instructor || vehicle !== current.vehicle)) {
      if (!instructor) return Response.json({ error: "Der Termin steht im Kalender – bitte einen Fahrlehrer angeben oder den Schüler aus der Liste entfernen." }, { status: 409 });
      await db.batch([
        db.update(examPlanCandidates).set({ instructor, vehicle, updatedAt: now }).where(eq(examPlanCandidates.id, candidateId)),
        db.update(appointments).set({ instructor, vehicle, updatedAt: now }).where(eq(appointments.id, current.appointmentId)),
        db.update(studentEvents).set({ instructor, vehicle }).where(eq(studentEvents.appointmentId, current.appointmentId)),
      ]);
    }
    if (current.appointmentId) {
      await db.update(examPlanCandidates).set({ examResult, updatedAt: now }).where(eq(examPlanCandidates.id, candidateId));
      await db.update(appointments).set({ examResult, updatedAt: now }).where(eq(appointments.id, current.appointmentId));
      await db.update(studentEvents).set({ result: examResult === "nicht_bestanden" ? "nicht bestanden" : examResult === "ausstehend" ? "" : examResult }).where(eq(studentEvents.appointmentId, current.appointmentId));
      const planCandidates = await db.select({ id: examPlanCandidates.id, examResult: examPlanCandidates.examResult }).from(examPlanCandidates).where(eq(examPlanCandidates.planId, planId));
      const complete = planCandidates.every((candidate) => (candidate.id === candidateId ? examResult : candidate.examResult) !== "ausstehend");
      await db.update(examPlans).set({ status: complete ? "abgeschlossen" : "geplant", updatedAt: now }).where(eq(examPlans.id, planId));
    } else {
      await db.update(examPlanCandidates).set({ licenseClass: clean(payload.licenseClass, 20) || "B", startTime: clean(payload.startTime, 5), durationMinutes, instructor: clean(payload.instructor), vehicle: clean(payload.vehicle), startOdometer, endOdometer, examResult, updatedAt: now }).where(eq(examPlanCandidates.id, candidateId));
    }
    if (!current.appointmentId && plan.examType === "praktisch" && instructor) {
      const [fresh] = await db.select().from(examPlanCandidates).where(eq(examPlanCandidates.id, candidateId));
      if (fresh && fresh.startTime && fresh.durationMinutes) {
        await db.batch([...(await examAppointmentWrites(plan, fresh, fresh.licenseClass)), db.update(examPlans).set({ status: plan.status === "abgeschlossen" ? "abgeschlossen" : "geplant", updatedAt: now }).where(eq(examPlans.id, planId))] as unknown as [any, ...any[]]);
        await syncTrainingCompletion(current.studentId);
        return Response.json({ ok: true, inCalendar: true });
      }
    }
    if(!current.appointmentId){const eventId='exam-result-'+candidateId;if(examResult==='ausstehend')await db.delete(studentEvents).where(eq(studentEvents.id,eventId));else {const theory=plan.examType==='theoretisch';const values={studentId:current.studentId,kind:theory?'pruefung_theorie':'pruefung_praxis',eventDate:plan.examDate,quantity:1,durationMinutes:theory?0:durationMinutes,instructor:theory?'':clean(payload.instructor),topic:theory?'Theorieprüfung':'Praktische Prüfung',result:examResult==='bestanden'?'bestanden':'nicht bestanden'};await db.insert(studentEvents).values({id:eventId,...values}).onConflictDoUpdate({target:studentEvents.id,set:values});}}
    await syncTrainingCompletion(current.studentId);
    return Response.json({ ok: true });
  } catch(e) { return examFailure(e); }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string; candidateId: string }> }) {
  try {
    const { id: planId, candidateId } = await params; const db = getDb(); const [candidate] = await db.select().from(examPlanCandidates).where(and(eq(examPlanCandidates.id, candidateId), eq(examPlanCandidates.planId, planId))).limit(1);
    if (!candidate) return Response.json({ error: "Prüfungskandidat wurde nicht gefunden." }, { status: 404 });
    if (candidate.examResult && candidate.examResult !== "ausstehend") return Response.json({ error: "Für diesen Schüler ist schon ein Ergebnis eingetragen. Bitte zuerst auf „ausstehend“ zurücksetzen." }, { status: 409 });
    const [fee]=await db.select().from(serviceEntries).where(eq(serviceEntries.id,'exam-fee-'+candidateId));
    if(fee&&(fee.status!=='offen'||fee.invoiceId))return Response.json({error:'Das Prüfungsentgelt ist bereits abgerechnet. Bitte zuerst die Abrechnung korrigieren.'},{status:409});
    if (candidate.appointmentId) { const [trip] = await db.select({ id: vehicleTrips.id }).from(vehicleTrips).where(eq(vehicleTrips.appointmentId, candidate.appointmentId)).limit(1); if (trip) return Response.json({ error: "Zu dieser Prüfung gibt es schon einen Fahrtenbuch-Eintrag. Bitte im Kalender bearbeiten." }, { status: 409 }); }
    await db.batch([db.delete(serviceEntries).where(eq(serviceEntries.id,'exam-fee-'+candidateId)),db.delete(studentEvents).where(eq(studentEvents.id,'exam-result-'+candidateId)),...(candidate.appointmentId?[db.delete(studentEvents).where(eq(studentEvents.appointmentId,candidate.appointmentId)),db.delete(appointments).where(eq(appointments.id,candidate.appointmentId))]:[]),db.delete(examPlanCandidates).where(eq(examPlanCandidates.id,candidateId))]);return Response.json({ok:true});
  } catch { return Response.json({ error: "Prüfungskandidat konnte nicht entfernt werden." }, { status: 500 }); }
}
