import {ensureTransitionDefaults} from '@/lib/transition-defaults';
import {syncTrainingCompletion} from '@/lib/training-completion';
import { eq, sql } from "drizzle-orm";
import { portalDb } from '@/lib/portal-auth';
import { getDb } from "../../../../db";
import { studentInstructors, students } from "../../../../db/schema";
import { azavMeasureById } from "../../../../lib/azav-measures";
import { writeAuditLog } from "@/lib/audit-log";

function clean(value: unknown, max = 250) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function instructorIds(value: unknown) { return Array.isArray(value) ? Array.from(new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim().slice(0, 80)).filter(Boolean))).slice(0, 12) : []; }

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await syncTrainingCompletion(id);
    await ensureTransitionDefaults(id);
    const [rows, links] = await Promise.all([
      getDb().select().from(students).where(eq(students.id, id)).limit(1),
      getDb().select({ staffId: studentInstructors.staffId }).from(studentInstructors).where(eq(studentInstructors.studentId, id)),
    ]);
    if (!rows.length) return Response.json({ error: "Nicht gefunden" }, { status: 404 });
    return Response.json({ student: { ...rows[0], assignedInstructorIds: links.map((link) => link.staffId), data: JSON.parse(rows[0].data || "{}") } });
  } catch { return Response.json({ error: "Datensatz nicht verfügbar" }, { status: 500 }); }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const payload = await request.json() as Record<string, unknown>;
    const firstName = clean(payload.firstName, 120); const lastName = clean(payload.lastName, 120);
    if (!firstName || !lastName) return Response.json({ error: "Vor- und Nachname sind erforderlich." }, { status: 400 });
    const data = payload.data && typeof payload.data === "object" ? payload.data as Record<string, unknown> : {};
    if (String(data.payerType || "").toLocaleLowerCase("de-DE") === "agentur für arbeit" && !azavMeasureById(data.azavMeasureId)) {
      return Response.json({ error: "Bitte eine gültige AZAV-Maßnahme auswählen." }, { status: 400 });
    }
    const licenseClasses = Array.isArray(data.licenseClasses)
      ? data.licenseClasses.filter((value): value is string => typeof value === "string" && Boolean(value.trim())).map((value) => value.trim().slice(0, 20)).slice(0, 10)
      : [];
    const licenseClass = licenseClasses[0] || clean(payload.licenseClass, 80) || "B";
    const normalizedData = { ...data, licenseClasses: licenseClasses.length ? licenseClasses : [licenseClass] };
    const db = getDb();
    const [before] = await db.select().from(students).where(eq(students.id, id)).limit(1);
    const status = clean(payload.status, 40);
    await db.update(students).set({
      firstName, lastName, birthDate: clean(payload.birthDate, 10), email: clean(payload.email, 180).toLowerCase(), phone: clean(payload.phone, 60),
      branch: clean(payload.branch, 120), licenseClass, status,
      data: sql`json_set(${JSON.stringify(normalizedData)}, '$.legacyTransition', json_extract(${students.data}, '$.legacyTransition'))`, updatedAt: new Date().toISOString(),
    }).where(eq(students.id, id));
    if (status === "archiviert") {
      const accessDb=portalDb();
      await accessDb.batch([accessDb.prepare("UPDATE portal_invitations SET status='revoked' WHERE student_id=?").bind(id),accessDb.prepare('DELETE FROM portal_sessions WHERE student_id=?').bind(id)]);
      await db.delete(studentInstructors).where(eq(studentInstructors.studentId, id));
    } else if (Array.isArray(payload.assignedInstructorIds)) {
      const ids = instructorIds(payload.assignedInstructorIds);
      await db.delete(studentInstructors).where(eq(studentInstructors.studentId, id));
      if (ids.length) await db.insert(studentInstructors).values(ids.map((staffId, index) => ({ id: crypto.randomUUID(), studentId: id, staffId, isPrimary: index === 0, createdAt: new Date().toISOString() }))).onConflictDoNothing();
    }
    await writeAuditLog({ entityType: "student", entityId: id, action: status === "archiviert" ? "archiviert" : "geändert", summary: `${firstName} ${lastName}: Stammdaten ${status === "archiviert" ? "archiviert" : "aktualisiert"}.`, details: { previousStatus: before?.status || "", status, licenseClass } });
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Änderungen konnten nicht gespeichert werden." }, { status: 500 }); }
}
