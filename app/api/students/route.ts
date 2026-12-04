import { and, desc, eq, inArray, like, notInArray, or } from "drizzle-orm";
import { getDb } from "../../../db";
import { studentInstructors, students, serviceEntries } from "../../../db/schema";
import { withDatevDebtor } from "../../../lib/datev";
import { azavMeasureById } from "../../../lib/azav-measures";
import { intakeServiceRows } from "../../../lib/intake";

function clean(value: unknown, max = 250) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function safeData(value: unknown) {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function instructorIds(value: unknown) {
  return Array.isArray(value)
    ? Array.from(new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim().slice(0, 80)).filter(Boolean))).slice(0, 12)
    : [];
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const assignedTo = clean(url.searchParams.get("instructorId"), 80);
    const excludeInstructorId = clean(url.searchParams.get("excludeInstructorId"), 80);
    const search = clean(url.searchParams.get("query"), 120);
    const limit = Math.max(1, Math.min(10000, Number(url.searchParams.get("limit")) || 10000));
    const db = getDb();
    let assignedIds: string[] | null = null;
    if (assignedTo) {
      assignedIds = (await db.select({ studentId: studentInstructors.studentId }).from(studentInstructors).where(eq(studentInstructors.staffId, assignedTo))).map((row) => row.studentId);
      if (!assignedIds.length) return Response.json({ students: [] });
    }
    const excludedIds = excludeInstructorId
      ? (await db.select({ studentId: studentInstructors.studentId }).from(studentInstructors).where(eq(studentInstructors.staffId, excludeInstructorId))).map((row) => row.studentId)
      : [];
    const conditions = [
      ...(assignedIds ? [inArray(students.id, assignedIds)] : []),
      ...(excludedIds.length ? [notInArray(students.id, excludedIds)] : []),
      ...(assignedTo ? [notInArray(students.status, ["archiviert"])] : []),
      ...(search ? [or(
        like(students.firstName, `%${search}%`), like(students.lastName, `%${search}%`),
        like(students.studentNo, `%${search}%`), like(students.email, `%${search}%`), like(students.phone, `%${search}%`),
      )!] : []),
    ];
    const rows = await db.select().from(students).where(conditions.length ? and(...conditions) : undefined).orderBy(desc(students.updatedAt)).limit(limit);
    const rowIds = rows.map((row) => row.id);
    // The number of student IDs can exceed D1's bound-parameter limit.
    // Read the small assignment table once and match it in memory.
    const rowIdSet = new Set(rowIds);
    const links = rowIds.length ? (await db.select().from(studentInstructors)).filter(link => rowIdSet.has(link.studentId)) : [];
    const byStudent = new Map<string, string[]>();
    for (const link of links) byStudent.set(link.studentId, [...(byStudent.get(link.studentId) ?? []), link.staffId]);
    return Response.json({ students: rows.map((row) => ({ ...row, assignedInstructorIds: byStudent.get(row.id) ?? [], data: JSON.parse(row.data || "{}") })) });
  } catch (error) {
    console.error("student list", error);
    return Response.json({ students: [], unavailable: true });
  }
}

export async function POST(request: Request) {
  let creationId = "";
  async function completed() {
    if (!creationId) return null;
    const [saved] = await getDb().select().from(students).where(eq(students.id, creationId)).limit(1);
    if (!saved || JSON.parse(saved.data || "{}").creationRequestId !== creationId) return null;
    return Response.json({ ok: true, id: saved.id, studentNo: saved.studentNo, alreadyCreated: true });
  }
  try {
    const payload = await request.json() as Record<string, unknown>;
    const requestId = clean(payload.creationRequestId, 80);
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) creationId = requestId;
    const prior = await completed();
    if (prior) return prior;
    const firstName = clean(payload.firstName, 120);
    const lastName = clean(payload.lastName, 120);
    if (!firstName || !lastName) return Response.json({ error: "Vor- und Nachname sind erforderlich." }, { status: 400 });
    const email = clean(payload.email, 180).toLowerCase();
    const birthDate = clean(payload.birthDate, 10);
    const phone = clean(payload.phone, 60);
    const db = getDb();
    if (firstName && lastName && birthDate) {
      const duplicate = await db.select({ id: students.id, studentNo: students.studentNo }).from(students)
        .where(and(eq(students.firstName, firstName), eq(students.lastName, lastName), eq(students.birthDate, birthDate))).limit(1);
      if (duplicate.length) return Response.json({ error: "Mögliche Dublette gefunden.", duplicate: duplicate[0] }, { status: 409 });
    }
    const id = creationId || crypto.randomUUID();
    const now = new Date().toISOString();
    const studentNo = `FTG-${now.slice(0, 4)}-${id.slice(0, 6).toUpperCase()}`;
    const data = safeData(payload.data);
    const isAgenturForWork = String(data.payerType || "").toLocaleLowerCase("de-DE") === "agentur für arbeit";
    if (isAgenturForWork && !azavMeasureById(data.azavMeasureId)) {
      return Response.json({ error: "Bitte eine gültige AZAV-Maßnahme auswählen." }, { status: 400 });
    }
    const licenseClasses = Array.isArray(data.licenseClasses)
      ? data.licenseClasses.filter((value): value is string => typeof value === "string" && Boolean(value.trim())).map((value) => value.trim().slice(0, 20)).slice(0, 10)
      : [];
    const licenseClass = licenseClasses[0] || clean(payload.licenseClass, 80) || "B";
    const normalizedData = await withDatevDebtor({ ...data, creationRequestId: creationId, licenseClasses: licenseClasses.length ? licenseClasses : [licenseClass] });
    const services = intakeServiceRows(id, normalizedData, now);
    const assignedInstructorIds = instructorIds(payload.assignedInstructorIds);
    await db.batch([db.insert(students).values({
      id, studentNo, firstName, lastName, birthDate, email, phone,
      branch: clean(payload.branch, 120) || "Darme · Hauptstelle",
      licenseClass,
      status: clean(payload.status, 40) || "aktiv",
      source: clean(payload.source, 40) || "Büro",
      data: JSON.stringify(normalizedData), createdAt: now, updatedAt: now,
    }),
      ...(payload.status !== "archiviert" && assignedInstructorIds.length ? [db.insert(studentInstructors).values(assignedInstructorIds.map((staffId, index) => ({ id: crypto.randomUUID(), studentId: id, staffId, isPrimary: index === 0, createdAt: now })))] : []),
      ...services.map(service => db.insert(serviceEntries).values(service)),
    ]);
    const bookedCharges = services.length;
    return Response.json({ ok: true, id, studentNo, bookedCharges }, { status: 201 });
  } catch {
    const prior = await completed().catch(() => null);
    if (prior) return prior;
    return Response.json({ error: "Fahrschüler und Startleistungen konnten nicht gespeichert werden. Bitte erneut versuchen." }, { status: 500 });
  }
}
