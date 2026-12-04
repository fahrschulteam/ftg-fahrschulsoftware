import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { portalDb } from "@/lib/portal-auth";
import { auditActor, writeAuditLog } from "@/lib/audit-log";
import { studentInstructors, students } from "@/db/schema";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const db = getDb(); const [student] = await db.select().from(students).where(eq(students.id, id)).limit(1);
    if (!student) return Response.json({ error: "Fahrschüler nicht gefunden." }, { status: 404 });
    if (student.status === "archiviert") return Response.json({ ok: true, alreadyArchived: true });
    const now = new Date().toISOString();
    await db.update(students).set({ status: "archiviert", updatedAt: now }).where(eq(students.id, id));
    const accessDb = portalDb();
    await accessDb.batch([accessDb.prepare("UPDATE portal_invitations SET status='revoked' WHERE student_id=?").bind(id), accessDb.prepare("DELETE FROM portal_sessions WHERE student_id=?").bind(id)]);
    await db.delete(studentInstructors).where(eq(studentInstructors.studentId, id));
    await writeAuditLog({ entityType: "student", entityId: id, action: "archiviert", summary: `${student.firstName} ${student.lastName} wurde archiviert.`, actor: auditActor(request), details: { reason: "Archivierung aus der Schülerübersicht", before: { status: student.status }, after: { status: "archiviert" } } });
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Archivierung konnte nicht abgeschlossen werden. Bitte den Status der Akte prüfen." }, { status: 500 }); }
}
