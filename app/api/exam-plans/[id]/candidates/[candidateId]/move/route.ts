// Prüfungskandidat auf einen anderen Prüfungstag verschieben. Das Prüfungsentgelt bleibt bestehen.
import { rawDb } from "@/db";
import { slotClass, type ExamSlot } from "@/lib/exam-slots";
import { examToday } from "@/lib/exam-booking";

export async function POST(request: Request, { params }: { params: Promise<{ id: string; candidateId: string }> }) {
  try {
    const { id: planId, candidateId } = await params;
    const { targetPlanId } = await request.json() as { targetPlanId?: string };
    const db = rawDb();
    const candidate = await db.prepare("SELECT * FROM exam_plan_candidates WHERE id=? AND plan_id=?").bind(candidateId, planId).first<any>();
    if (!candidate) return Response.json({ error: "Prüfungskandidat wurde nicht gefunden." }, { status: 404 });
    if (candidate.appointment_id) return Response.json({ error: "Der Termin steht schon im Kalender. Bitte dort verschieben – die Berechnung bleibt dabei erhalten." }, { status: 409 });
    if (!targetPlanId || targetPlanId === planId) return Response.json({ error: "Bitte einen anderen Prüfungstag wählen." }, { status: 400 });
    const [source, target] = await Promise.all([
      db.prepare("SELECT * FROM exam_plans WHERE id=?").bind(planId).first<any>(),
      db.prepare("SELECT * FROM exam_plans WHERE id=?").bind(targetPlanId).first<any>(),
    ]);
    if (!target || target.status === "abgeschlossen" || target.exam_type !== source?.exam_type) return Response.json({ error: "Dieser Prüfungstag ist nicht verfügbar." }, { status: 409 });
    if (target.exam_date < examToday()) return Response.json({ error: "Dieser Prüfungstag liegt in der Vergangenheit." }, { status: 409 });
    const taken = (await db.prepare("SELECT student_id, slot_id FROM exam_plan_candidates WHERE plan_id=?").bind(targetPlanId).all()).results as Array<{ student_id: string; slot_id: string | null }>;
    if (taken.some((c) => c.student_id === candidate.student_id)) return Response.json({ error: "Der Schüler ist an diesem Tag schon eingeplant." }, { status: 409 });
    const now = new Date().toISOString();
    let slotId: string | null = null, startTime = target.start_time || "", duration = 0;
    if (target.exam_type === "praktisch") {
      const used = new Set(taken.map((c) => c.slot_id));
      const slot = (JSON.parse(target.slots || "[]") as ExamSlot[]).find((s) => !used.has(s.id) && slotClass(s.licenseClass) === slotClass(candidate.license_class));
      if (!slot) return Response.json({ error: `An diesem Tag ist kein freier Platz für Klasse ${candidate.license_class}.` }, { status: 409 });
      slotId = slot.id; startTime = slot.startTime; duration = slot.durationMinutes;
    } else if (taken.length >= target.capacity) return Response.json({ error: "An diesem Tag sind alle Plätze belegt." }, { status: 409 });
    const result = await db.prepare(`UPDATE exam_plan_candidates SET plan_id=?, slot_id=?, start_time=?, duration_minutes=?, position=(SELECT COALESCE(MAX(position),0)+1 FROM exam_plan_candidates WHERE plan_id=?), updated_at=? WHERE id=? AND appointment_id IS NULL`)
      .bind(targetPlanId, slotId, startTime, duration, targetPlanId, now, candidateId).run();
    if (!result.meta.changes) return Response.json({ error: "Der Kandidat wurde inzwischen geändert. Bitte neu laden." }, { status: 409 });
    return Response.json({ ok: true });
  } catch (e) {
    const m = (e as Error)?.message || "";
    return Response.json({ error: /exam_/.test(m) ? "Der Platz passt zeitlich nicht in diesen Prüfungstag." : "Verschieben nicht möglich." }, { status: 409 });
  }
}
