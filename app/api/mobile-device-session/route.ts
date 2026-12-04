import { eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { mobileDevices, staffMembers } from "../../../db/schema";
import { deviceFromRequest } from "../../../lib/mobile-device-auth";

export async function GET(request: Request) {
  try {
    const device = await deviceFromRequest(request);
    if (!device) return Response.json({ error: "Dieses Gerät ist nicht zugeordnet." }, { status: 401 });
    const db = getDb();
    const [staff] = await db.select().from(staffMembers).where(eq(staffMembers.id, device.staffId)).limit(1);
    if (!staff || staff.status !== "aktiv" || staff.role !== "Fahrlehrer") return Response.json({ error: "Die Gerätezuordnung ist nicht mehr gültig." }, { status: 403 });
    await db.update(mobileDevices).set({ lastSeenAt: new Date().toISOString() }).where(eq(mobileDevices.id, device.id));
    return Response.json({ device: { id: device.id, name: device.name }, instructor: { ...staff, branches: JSON.parse(staff.branches || "[]") } });
  } catch {
    return Response.json({ error: "Gerätezuordnung konnte nicht geprüft werden." }, { status: 500 });
  }
}
