import { logbookPreferences } from "@/lib/logbook-policy";
import { and, eq, gte, lte, ne } from "drizzle-orm";
import { getDb } from "../../../../db";
import { appointments, staffActivities, staffMembers, vehicles } from "../../../../db/schema";

const allowedTypes = new Set(["urlaub", "krankheit", "fortbildung", "bkf_modul", "bgq", "gabelstapler", "ladungskran", "adr_basis", "adr_tank", "adr_fortbildung", "theorieunterricht", "pruefung", "buero", "fahrzeugpflege", "vor_nachbereitung", "sonstiges"]);
function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params; const expected=request.headers.get("x-ftg-expected-version"); const payload = await request.json() as Record<string, unknown>; const staffId = clean(payload.staffId, 80); const type = clean(payload.type, 50); const title = clean(payload.title, 180); const startDate = clean(payload.startDate, 10); const endDate = clean(payload.endDate, 10) || startDate; const startTime = clean(payload.startTime, 5); const endTime = clean(payload.endTime, 5); const isPrivate = Boolean(payload.isPrivate); const isPaid = isPrivate ? false : payload.isPaid !== false; const requiresProof = !isPrivate && (isPaid || Boolean(payload.requiresProof)); /* vergütet ⇒ nachweispflichtig, privat ⇒ weder noch */ const vehicle = clean(payload.vehicle, 120); const enabled=(await logbookPreferences(staffId)).enabled; const startOdometer = enabled ? Math.max(0, Number(payload.startOdometer) || 0) : 0; const endOdometer = enabled ? Math.max(0, Number(payload.endOdometer) || 0) : 0;
    if (!staffId || !allowedTypes.has(type) || !title || !startDate || endDate < startDate) return Response.json({ error: "Mitarbeiter, Bezeichnung und ein gültiger Zeitraum sind erforderlich." }, { status: 400 });
    if ((startTime || endTime) && (!startTime || !endTime || endTime <= startTime)) return Response.json({ error: "Bitte eine gültige Beginn- und Endzeit eintragen oder beide Zeitfelder leer lassen." }, { status: 400 });
    if ((startOdometer || endOdometer) && (!vehicle || !startOdometer || !endOdometer)) return Response.json({ error: "Für Kilometerangaben bitte Fahrzeug sowie Anfangs- und Endstand vollständig angeben." }, { status: 400 });
    if (endOdometer && endOdometer < startOdometer) return Response.json({ error: "Der Kilometerstand am Ende darf nicht kleiner sein als zu Beginn." }, { status: 400 });
    const db = getDb(); const person = await db.select({ firstName: staffMembers.firstName, lastName: staffMembers.lastName }).from(staffMembers).where(eq(staffMembers.id, staffId)).limit(1);
    if (!person.length) return Response.json({ error: "Der ausgewählte Mitarbeiter wurde nicht gefunden." }, { status: 404 });
    if (vehicle) { const selected = await db.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.plate, vehicle)).limit(1); if (!selected[0]) return Response.json({ error: "Das ausgewählte Fahrzeug wurde nicht gefunden." }, { status: 404 }); }
    const instructor = `${person[0].firstName} ${person[0].lastName}`; const scheduled = await db.select().from(appointments).where(and(eq(appointments.instructor, instructor), gte(appointments.appointmentDate, startDate), lte(appointments.appointmentDate, endDate), ne(appointments.status, "abgesagt")));
    const conflict = scheduled.find((item) => !startTime || !endTime || (item.startTime < endTime && item.endTime > startTime));
    if (conflict) return Response.json({ error: `${instructor} hat am ${new Date(`${conflict.appointmentDate}T12:00:00`).toLocaleDateString("de-DE")} bereits einen Termin von ${conflict.startTime} bis ${conflict.endTime}.` }, { status: 409 });
    const changed=await db.update(staffActivities).set({ staffId, type, title, startDate, endDate, startTime, endTime, branch: clean(payload.branch, 120), vehicle, startOdometer, endOdometer, status: clean(payload.status, 30) || "geplant", isPaid, requiresProof, isPrivate, note: clean(payload.note, 2000), updatedAt: new Date().toISOString() }).where(and(eq(staffActivities.id, id),expected?eq(staffActivities.updatedAt,expected):undefined)).run();if(expected&&!changed.meta.changes)return Response.json({error:"Die Tätigkeit wurde inzwischen geändert."},{status:409});
    return Response.json({ ok: true });
  } catch (error) { console.error("staff activity update failed", error); return Response.json({ error: "Eintrag konnte nicht geändert werden." }, { status: 500 }); }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try { const { id } = await context.params; await getDb().delete(staffActivities).where(eq(staffActivities.id, id)); return Response.json({ ok: true }); }
  catch { return Response.json({ error: "Eintrag konnte nicht gelöscht werden." }, { status: 500 }); }
}
