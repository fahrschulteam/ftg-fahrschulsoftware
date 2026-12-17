// Warnung in der Fahrlehrer-App, wenn eine Fahrstunde für einen Schüler ohne erfasstes
// Unterschriftsdatum des Ausbildungsvertrags geplant wird. Nur Hinweis – das Planen bleibt möglich.
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appSettings } from "@/db/schema";

const KEY = "contract_warning_enabled";
export async function contractWarningEnabled() {
  try { const [row] = await getDb().select().from(appSettings).where(eq(appSettings.key, KEY)); return row?.value !== "false"; } catch { return true; }
}
export async function setContractWarningEnabled(enabled: boolean) {
  const now = new Date().toISOString(), value = enabled ? "true" : "false";
  await getDb().insert(appSettings).values({ key: KEY, value, updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: now } });
}
