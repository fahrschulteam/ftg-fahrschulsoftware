import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { vehicles } from "../../../../db/schema";

function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function list(value: unknown) { return Array.isArray(value) ? value.map((item) => clean(item, 120)).filter(Boolean) : clean(value, 1000).split(",").map((item) => item.trim()).filter(Boolean); }

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params; const payload = await request.json() as Record<string, unknown>; const plate = clean(payload.plate, 30).toUpperCase();
    if (!plate) return Response.json({ error: "Das Kennzeichen ist erforderlich." }, { status: 400 });
    await getDb().update(vehicles).set({ plate, brand: clean(payload.brand, 80), model: clean(payload.model, 100), vehicleType: clean(payload.vehicleType, 60) || "Pkw", licenseClasses: JSON.stringify(list(payload.licenseClasses)), transmission: clean(payload.transmission, 40) || "Schaltung", branch: clean(payload.branch, 120) || "Darme · Hauptstelle", status: clean(payload.status, 30) || "aktiv", odometer: Math.max(0, Number(payload.odometer) || 0), fleetSince: clean(payload.fleetSince, 10), plannedFleetEnd: clean(payload.plannedFleetEnd, 10), nextHu: clean(payload.nextHu, 10), nextSp: clean(payload.nextSp, 10), nextMaintenance: clean(payload.nextMaintenance, 10), note: clean(payload.note, 2000), updatedAt: new Date().toISOString() }).where(eq(vehicles.id, id));
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Fahrzeug konnte nicht aktualisiert werden." }, { status: 500 }); }
}
