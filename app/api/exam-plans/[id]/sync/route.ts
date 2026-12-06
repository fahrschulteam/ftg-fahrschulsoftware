// Trägt praktische Prüfungen mit Fahrlehrer, die noch fehlen, zeitgenau in den Kalender ein.
import { examFailure } from "@/lib/exam-booking";
import { syncPracticalAppointments } from "@/lib/exam-appointments";
import { syncTrainingCompletion } from "@/lib/training-completion";
import { getDb } from "@/db";
import { examPlanCandidates } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const sync = await syncPracticalAppointments(id);
    if (sync.created) for (const c of await getDb().select({ studentId: examPlanCandidates.studentId }).from(examPlanCandidates).where(eq(examPlanCandidates.planId, id))) await syncTrainingCompletion(c.studentId);
    return Response.json({ ok: true, created: sync.created, ...(sync.conflicts.length ? { warning: `Nicht im Kalender eingetragen: ${sync.conflicts.join(" ")}` } : {}) });
  } catch (e) { return examFailure(e); }
}
