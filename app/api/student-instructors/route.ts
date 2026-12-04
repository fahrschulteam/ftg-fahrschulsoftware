import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "../../../db";
import { staffMembers, studentInstructors, students } from "../../../db/schema";

function clean(value: unknown, max = 100) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function POST(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>;
    const studentIds = Array.from(new Set((Array.isArray(payload.studentIds) ? payload.studentIds : [payload.studentId]).map((value) => clean(value, 80)).filter(Boolean))).slice(0, 250); const staffId = clean(payload.staffId, 80);
    if (!studentIds.length || !staffId) return Response.json({ error: "Mindestens ein Fahrschüler und ein Fahrlehrer sind erforderlich." }, { status: 400 });
    const db = getDb();
    const [staff] = await db.select({ id: staffMembers.id, role: staffMembers.role, status: staffMembers.status }).from(staffMembers).where(eq(staffMembers.id, staffId)).limit(1);
    if (!staff) return Response.json({ error: "Fahrlehrer wurde nicht gefunden." }, { status: 404 });
    if (staff.role !== "Fahrlehrer" || staff.status !== "aktiv") return Response.json({ error: "Nur aktive Fahrlehrer können zugeordnet werden." }, { status: 409 });
    const available = await db.select({ id: students.id, status: students.status }).from(students).where(inArray(students.id, studentIds));
    const validIds = available.filter((student) => student.status !== "archiviert").map((student) => student.id);
    if (!validIds.length) return Response.json({ error: "Die ausgewählten Fahrschüler wurden nicht gefunden oder sind archiviert." }, { status: 409 });
    const now = new Date().toISOString();
    await db.insert(studentInstructors).values(validIds.map((studentId) => ({ id: crypto.randomUUID(), studentId, staffId, isPrimary: false, createdAt: now }))).onConflictDoNothing();
    return Response.json({ ok: true, assigned: validIds.length, skipped: studentIds.length - validIds.length });
  } catch { return Response.json({ error: "Zuordnung konnte nicht gespeichert werden." }, { status: 500 }); }
}

export async function DELETE(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>;
    const studentId = clean(payload.studentId, 80); const staffId = clean(payload.staffId, 80);
    if (!studentId || !staffId) return Response.json({ error: "Fahrschüler und Fahrlehrer sind erforderlich." }, { status: 400 });
    await getDb().delete(studentInstructors).where(and(eq(studentInstructors.studentId, studentId), eq(studentInstructors.staffId, staffId)));
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Zuordnung konnte nicht gelöst werden." }, { status: 500 }); }
}
