// Anzeige „Datensicherung“: Wann wurde die letzte Nachtsicherung erstellt, wann hat der Büro-PC sie abgeholt?
// Die Abholung wird beim Herunterladen (POST /api/automation/backup {action:"download"}) vermerkt.
import { rawDb } from "@/db";

type D1 = ReturnType<typeof rawDb>;
export const PICKUP_KEY = "backup_pc_pickups";
export const WARN_KEY = "backup_warning_enabled";
export type Pickup = { id: string; at: string };
export type BackupStatus = {
  level: "ok" | "warn" | "error";
  headline: string;
  detail: string;
  latest: { id: string; completedAt: string; bytes: number } | null;
  lastPickup: Pickup | null;
  pickups: Pickup[];
  backups: { id: string; completedAt: string; bytes: number; pickedUpAt: string }[];
  warningEnabled: boolean;
};

async function readSetting(key: string, db: D1) {
  try { return (await db.prepare("SELECT value FROM app_settings WHERE key = ?").bind(key).first<{ value: string }>())?.value ?? null; } catch { return null; }
}
async function writeSetting(key: string, value: string, db: D1) {
  await db.prepare("INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(key, value, new Date().toISOString()).run();
}
export async function readPickups(db: D1 = rawDb()): Promise<Pickup[]> {
  try { const list = JSON.parse((await readSetting(PICKUP_KEY, db)) || "[]"); return Array.isArray(list) ? list.filter((p) => p && typeof p.id === "string" && typeof p.at === "string") : []; } catch { return []; }
}
/** Vermerkt eine Abholung durch den Büro-PC (die 30 letzten bleiben gespeichert). */
export async function recordPickup(id: string, db: D1 = rawDb(), now = new Date()) {
  const list = (await readPickups(db)).filter((p) => p.id !== id);
  list.unshift({ id, at: now.toISOString() });
  await writeSetting(PICKUP_KEY, JSON.stringify(list.slice(0, 30)), db);
}
export async function warningEnabled(db: D1 = rawDb()) { return (await readSetting(WARN_KEY, db)) !== "false"; }
export async function setWarningEnabled(on: boolean, db: D1 = rawDb()) { await writeSetting(WARN_KEY, on ? "true" : "false", db); }

const HOUR = 3600_000;
/** Bewertung: Nachtsicherung älter als 36 Std. = Fehler; neueste Sicherung seit über 3 Tagen nicht abgeholt = Warnung. */
export function evaluateBackups(backups: { id: string; completedAt: string; bytes: number }[], pickups: Pickup[], warning: boolean, now = new Date()): BackupStatus {
  const latest = backups[0] || null;
  const lastPickup = pickups[0] || null;
  const picked = new Map(pickups.map((p) => [p.id, p.at]));
  const rows = backups.map((b) => ({ ...b, pickedUpAt: picked.get(b.id) || "" }));
  const base = { latest, lastPickup, pickups, backups: rows, warningEnabled: warning };
  const fmt = (iso: string) => new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" });
  if (!latest) return { ...base, level: "error", headline: "Keine Nachtsicherung vorhanden", detail: "Es wurde noch keine fertige Nachtsicherung gefunden." };
  const age = now.getTime() - new Date(latest.completedAt).getTime();
  if (age > 36 * HOUR) return { ...base, level: "error", headline: "Nachtsicherung ist ausgeblieben", detail: `Die letzte fertige Sicherung ist vom ${fmt(latest.completedAt)}. Seitdem lief keine neue.` };
  if (!lastPickup) return { ...base, level: "warn", headline: "Büro-PC hat noch keine Sicherung abgeholt", detail: "Seit Einführung der Anzeige wurde noch keine Abholung vermerkt. Das erscheint nach dem nächsten Lauf am Büro-PC." };
  const sincePickup = now.getTime() - new Date(lastPickup.at).getTime();
  if (sincePickup > 72 * HOUR) return { ...base, level: "warn", headline: "Büro-PC holt keine Sicherungen mehr ab", detail: `Letzte Abholung am ${fmt(lastPickup.at)}. Bitte prüfen, ob der Büro-PC läuft und das Programm „FTG Nachtsicherung holen“ aktiv ist.` };
  return { ...base, level: "ok", headline: "Datensicherung in Ordnung", detail: `Letzte Nachtsicherung ${fmt(latest.completedAt)} · vom Büro-PC abgeholt am ${fmt(lastPickup.at)}.` };
}
