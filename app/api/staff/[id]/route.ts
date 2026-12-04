import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { staffMembers } from "../../../../db/schema";

function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function list(value: unknown) { return Array.isArray(value) ? value.map((item) => clean(item, 120)).filter(Boolean) : clean(value, 1000).split(",").map((item) => item.trim()).filter(Boolean); }

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params; const payload = await request.json() as Record<string, unknown>; const firstName = clean(payload.firstName, 100); const lastName = clean(payload.lastName, 100);
    if (!firstName || !lastName) return Response.json({ error: "Vor- und Nachname sind erforderlich." }, { status: 400 });
    await getDb().update(staffMembers).set({ employeeNo: clean(payload.employeeNo, 30), firstName, lastName, role: clean(payload.role, 80) || "Fahrlehrer", email: clean(payload.email, 180), phone: clean(payload.phone, 80), branches: JSON.stringify(list(payload.branches)), licenseClasses: JSON.stringify(list(payload.licenseClasses)), qualifications: JSON.stringify(list(payload.qualifications)), status: clean(payload.status, 30) || "aktiv", dailyTargetMinutes: Math.max(0, Math.min(1440, Number(payload.dailyTargetMinutes) || 450)), note: clean(payload.note, 2000), updatedAt: new Date().toISOString() }).where(eq(staffMembers.id, id));
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Mitarbeiter konnte nicht aktualisiert werden." }, { status: 500 }); }
}
