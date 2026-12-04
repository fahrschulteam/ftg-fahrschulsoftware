import { and, eq, gt } from "drizzle-orm";
import { getDb } from "../../../db";
import { mobileDevicePairings, mobileDevices, staffMembers } from "../../../db/schema";
import { hashSecret, randomSecret } from "../../../lib/mobile-device-auth";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { code?: string; name?: string; deviceType?: string };
    if (!body.code) return Response.json({ error: "Der Verbindungscode fehlt." }, { status: 400 });
    const db = getDb();
    const now = new Date().toISOString();
    const [pairing] = await db.select().from(mobileDevicePairings).where(and(eq(mobileDevicePairings.codeHash, await hashSecret(body.code)), eq(mobileDevicePairings.usedAt, ""), gt(mobileDevicePairings.expiresAt, now))).limit(1);
    if (!pairing) return Response.json({ error: "Dieser QR-Code ist abgelaufen oder wurde bereits verwendet." }, { status: 410 });
    const [staff] = await db.select().from(staffMembers).where(eq(staffMembers.id, pairing.staffId)).limit(1);
    if (!staff || staff.status !== "aktiv" || staff.role !== "Fahrlehrer") return Response.json({ error: "Der Fahrlehrer ist nicht mehr aktiv." }, { status: 403 });
    const token = randomSecret();
    const deviceId = crypto.randomUUID();
    await db.batch([
      db.insert(mobileDevices).values({ id: deviceId, staffId: pairing.staffId, tokenHash: await hashSecret(token), name: String(body.name || "Mobilgerät").slice(0, 120), deviceType: String(body.deviceType || "Unbekannt").slice(0, 60), userAgent: request.headers.get("user-agent")?.slice(0, 500) || "", createdAt: now, lastSeenAt: now }),
      db.update(mobileDevicePairings).set({ usedAt: now }).where(eq(mobileDevicePairings.id, pairing.id)),
    ]);
    return Response.json({ token, deviceId, instructor: { id: staff.id, firstName: staff.firstName, lastName: staff.lastName } });
  } catch {
    return Response.json({ error: "Das Gerät konnte nicht verbunden werden." }, { status: 500 });
  }
}
