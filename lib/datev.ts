import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { appSettings, students } from "../db/schema";

const SETTINGS_KEY = "datev_export_settings";

export async function withDatevDebtor(data: Record<string, unknown>) {
  const current = Number(data.datevDebtorNo);
  if (current >= 10000 && current <= 69999) return data;
  const db = getDb();
  const [stored, rows] = await Promise.all([
    db.select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, SETTINGS_KEY)).limit(1),
    db.select({ data: students.data }).from(students),
  ]);
  let start = 10000; let end = 69999;
  try { const settings = JSON.parse(stored[0]?.value || "{}") as Record<string, unknown>; start = Math.max(10000, Math.min(69999, Number(settings.debtorStart) || start)); end = Math.max(start, Math.min(69999, Number(settings.debtorEnd) || end)); } catch { /* Standardbereich verwenden */ }
  const used = new Set(rows.map((row) => { try { return Number((JSON.parse(row.data || "{}") as Record<string, unknown>).datevDebtorNo); } catch { return 0; } }).filter((value) => value >= 10000 && value <= 69999));
  while (used.has(start) && start <= end) start += 1;
  return start <= end ? { ...data, datevDebtorNo: String(start) } : data;
}
