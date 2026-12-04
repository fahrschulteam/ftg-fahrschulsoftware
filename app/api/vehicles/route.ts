import { asc } from "drizzle-orm";
import { getDb } from "../../../db";
import { vehicles } from "../../../db/schema";
import { approvedMasterRead } from "../../../lib/approved-master-read";

function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function list(value: unknown) { return Array.isArray(value) ? value.map((item) => clean(item, 120)).filter(Boolean) : clean(value, 1000).split(",").map((item) => item.trim()).filter(Boolean); }
function parseList(value: string) { try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch { return []; } }

export async function GET(request?: Request) {
  if (request && new URL(request.url).searchParams.has("scope")) return approvedMasterRead(request, "vehicles");
  try {
    const rows = await getDb().select().from(vehicles).orderBy(asc(vehicles.plate));
    return Response.json({ vehicles: rows.map((row) => ({ ...row, licenseClasses: parseList(row.licenseClasses) })) });
  } catch { return Response.json({ vehicles: [], unavailable: true }); }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>; const plate = clean(payload.plate, 30).toUpperCase();
    if (!plate) return Response.json({ error: "Das Kennzeichen ist erforderlich." }, { status: 400 });
    const id = crypto.randomUUID(); const now = new Date().toISOString();
    await getDb().insert(vehicles).values({ id, plate, brand: clean(payload.brand, 80), model: clean(payload.model, 100), vehicleType: clean(payload.vehicleType, 60) || "Pkw", licenseClasses: JSON.stringify(list(payload.licenseClasses)), transmission: clean(payload.transmission, 40) || "Schaltung", branch: clean(payload.branch, 120) || "Darme · Hauptstelle", status: clean(payload.status, 30) || "aktiv", odometer: Math.max(0, Number(payload.odometer) || 0), fleetSince: clean(payload.fleetSince, 10), plannedFleetEnd: clean(payload.plannedFleetEnd, 10), nextHu: clean(payload.nextHu, 10), nextSp: clean(payload.nextSp, 10), nextMaintenance: clean(payload.nextMaintenance, 10), note: clean(payload.note, 2000), createdAt: now, updatedAt: now });
    return Response.json({ ok: true, id }, { status: 201 });
  } catch (error) { return Response.json({ error: String(error).includes("UNIQUE") ? "Dieses Kennzeichen ist bereits vorhanden." : "Fahrzeug konnte nicht gespeichert werden." }, { status: 500 }); }
}
