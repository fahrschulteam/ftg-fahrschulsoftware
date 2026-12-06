import { getDb } from "../../../db";
import { mobileDevicePairings, staffMembers } from "../../../db/schema";
import { eq } from "drizzle-orm";
import { deviceFromRequest, hashSecret, randomSecret } from "../../../lib/mobile-device-auth";

// Ein im Browser verbundenes Gerät erhält einen persönlichen Installationscode.
// Damit verbindet sich die App auf dem Home-Bildschirm beim ersten Öffnen selbst (eigener Speicher auf iPhone/iPad).
export async function POST(request: Request) {
  try {
    const device = await deviceFromRequest(request);
    if (!device) return Response.json({ error: "Dieses Gerät ist nicht zugeordnet." }, { status: 401 });
    const db = getDb();
    const [staff] = await db.select().from(staffMembers).where(eq(staffMembers.id, device.staffId)).limit(1);
    if (!staff || staff.status !== "aktiv" || staff.role !== "Fahrlehrer") return Response.json({ error: "Der Fahrlehrer ist nicht mehr aktiv." }, { status: 403 });
    const code = randomSecret();
    const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    await db.insert(mobileDevicePairings).values({ id: crypto.randomUUID(), staffId: staff.id, codeHash: await hashSecret(code), expiresAt });
    return Response.json({ code, expiresAt }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Die Installation konnte nicht vorbereitet werden." }, { status: 500 });
  }
}
