import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { appSettings } from "../../../../db/schema";

const API_KEY = "click_learn_api_key";

function mask(value: string) {
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}

export async function GET() {
  try {
    const rows = await getDb().select().from(appSettings).where(eq(appSettings.key, API_KEY)).limit(1);
    const value = rows[0]?.value || "";
    return Response.json({ configured: Boolean(value), maskedKey: mask(value), updatedAt: rows[0]?.updatedAt || "" });
  } catch {
    return Response.json({ configured: false, maskedKey: "", unavailable: true }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  try {
    const payload = await request.json() as { apiKey?: unknown };
    const apiKey = typeof payload.apiKey === "string" ? payload.apiKey.trim() : "";
    if (apiKey.length < 8 || apiKey.length > 300) {
      return Response.json({ error: "Bitte einen gültigen API-Schlüssel eingeben." }, { status: 400 });
    }
    const now = new Date().toISOString();
    await getDb().insert(appSettings).values({ key: API_KEY, value: apiKey, updatedAt: now }).onConflictDoUpdate({
      target: appSettings.key,
      set: { value: apiKey, updatedAt: now },
    });
    return Response.json({ ok: true, configured: true, maskedKey: mask(apiKey), updatedAt: now });
  } catch {
    return Response.json({ error: "Der API-Schlüssel konnte nicht gespeichert werden." }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await getDb().delete(appSettings).where(eq(appSettings.key, API_KEY));
    return Response.json({ ok: true, configured: false, maskedKey: "" });
  } catch {
    return Response.json({ error: "Die Verbindung konnte nicht entfernt werden." }, { status: 500 });
  }
}
