import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { appSettings, vehicleTrips, vehicles } from "../../../db/schema";

const categories = new Set(["betrieblich", "anfahrt_fahrstunde", "rueckfahrt_fahrstunde", "wohnung_betrieb", "privat"]);
function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET() {
  try {
    const rows = await getDb().select().from(vehicleTrips).orderBy(desc(vehicleTrips.tripDate), desc(vehicleTrips.startTime), desc(vehicleTrips.createdAt)).limit(500);
    return Response.json({ trips: rows });
  } catch { return Response.json({ trips: [], unavailable: true }); }
}

export async function POST() {
  return Response.json({error:"Fahrten bitte in der Fahrlehrer-App unter Mein Fahrtenbuch erfassen."},{status:409});
}
