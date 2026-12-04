import QRCode from "qrcode";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { mobileDevicePairings, mobileDevices, staffMembers } from "../../../db/schema";
import { hashSecret, randomSecret } from "../../../lib/mobile-device-auth";
import { portalOrigin } from "../../../lib/portal-auth";

export async function GET() {
  try {
    const db = getDb();
    const [devices, staff] = await Promise.all([
      db.select().from(mobileDevices).orderBy(desc(mobileDevices.lastSeenAt)),
      db.select().from(staffMembers),
    ]);
    const names = new Map(staff.map((person) => [person.id, `${person.firstName} ${person.lastName}`.trim()]));
    return Response.json({ devices: devices.map((device) => ({ ...device, instructorName: names.get(device.staffId) || "Unbekannter Fahrlehrer" })) });
  } catch {
    return Response.json({ error: "Geräte konnten nicht geladen werden." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { staffId, validity } = await request.json() as { staffId?: string; validity?: string };
    if (!staffId) return Response.json({ error: "Bitte einen Fahrlehrer auswählen." }, { status: 400 });
    const db = getDb();
    const [staff] = await db.select().from(staffMembers).where(eq(staffMembers.id, staffId)).limit(1);
    if (!staff || staff.role !== "Fahrlehrer" || staff.status !== "aktiv") return Response.json({ error: "Der Fahrlehrer ist nicht aktiv." }, { status: 404 });
    const code = randomSecret();
    const pairingId = crypto.randomUUID();
    const durations: Record<string, number> = { "10m": 10 * 60_000, "1d": 86400_000, "7d": 7 * 86400_000 };
    if (validity && !(validity in durations) && validity !== "unlimited") return Response.json({ error: "Ungültige QR-Code-Gültigkeit." }, { status: 400 });
    const expiresAt = validity === "unlimited" ? "9999-12-31T23:59:59.999Z" : new Date(Date.now() + durations[validity || "10m"]).toISOString();
    await db.batch([
      db.delete(mobileDevicePairings).where(and(eq(mobileDevicePairings.staffId, staffId), eq(mobileDevicePairings.usedAt, ""))),
      db.insert(mobileDevicePairings).values({ id: pairingId, staffId, codeHash: await hashSecret(code), expiresAt }),
    ]);
    // Öffentliche Adresse (Fahrlehrer-Handys haben keinen Zugang zur Büro-Adresse).
    const origin = portalOrigin();
    const connectUrl = `${origin}/fahrlehrer?code=${encodeURIComponent(code)}`;
    const qrCode = await QRCode.toDataURL(connectUrl, { width: 360, margin: 2, color: { dark: "#20242a", light: "#ffffff" } });
    return Response.json({ pairingId, connectUrl, qrCode, expiresAt, instructorName: `${staff.firstName} ${staff.lastName}`.trim() });
  } catch {
    return Response.json({ error: "QR-Code konnte nicht erstellt werden." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id, pairingId } = await request.json() as { id?: string; pairingId?: string };
    if (pairingId) {
      await getDb().delete(mobileDevicePairings).where(and(eq(mobileDevicePairings.id, pairingId), eq(mobileDevicePairings.usedAt, "")));
      return Response.json({ ok: true });
    }
    if (!id) return Response.json({ error: "Gerät fehlt." }, { status: 400 });
    await getDb().delete(mobileDevices).where(eq(mobileDevices.id, id));
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Gerät konnte nicht getrennt werden." }, { status: 500 });
  }
}
