// Offene Raten je Schüler für den Hinweis in der Fahrlehrer-App.
// Gewertet wird – wie bei den Zahlungserinnerungen – erst ab dem 5. Tag nach Fälligkeit und nur,
// wenn das Büro den Zahlungsstand bis zu diesem Tag geprüft hat (kein falscher Alarm durch fehlende Kontoauszüge).
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { appSettings, installmentAgreements, installmentSchedule } from "@/db/schema";
import { allocateRates, berlinToday, installmentPaidTotal } from "./installment-control";

export type InstallmentArrear = { studentId: string; openRates: number; since: string; checkedThrough: string };
const KEY = "installment_alerts_enabled";
const GRACE_DAYS = 5;
const addDays = (day: string, n: number) => new Date(Date.parse(day + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);

export async function installmentAlertsEnabled() {
  try { const [row] = await getDb().select().from(appSettings).where(eq(appSettings.key, KEY)); return row?.value !== "false"; } catch { return true; }
}
export async function setInstallmentAlertsEnabled(enabled: boolean) {
  const now = new Date().toISOString(), value = enabled ? "true" : "false";
  await getDb().insert(appSettings).values({ key: KEY, value, updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: now } });
}

export async function installmentArrears(studentIds: string[], today = berlinToday()): Promise<InstallmentArrear[]> {
  const ids = [...new Set(studentIds.filter(Boolean))];
  if (!ids.length) return [];
  const db = getDb(), result = new Map<string, InstallmentArrear>();
  for (let i = 0; i < ids.length; i += 90) {
    const plans = await db.select().from(installmentAgreements).where(and(inArray(installmentAgreements.studentId, ids.slice(i, i + 90)), eq(installmentAgreements.status, "aktiv")));
    for (const plan of plans) {
      if (!plan.signedOn) continue;
      const schedule = await db.select().from(installmentSchedule).where(eq(installmentSchedule.agreementId, plan.id));
      const rows = allocateRates(schedule, await installmentPaidTotal(plan), today);
      const missed = rows.filter((rate) => rate.paidCents < rate.amountCents && addDays(rate.dueDate, GRACE_DAYS) <= today && plan.paymentCheckedThrough >= addDays(rate.dueDate, GRACE_DAYS));
      if (!missed.length) continue;
      const prev = result.get(plan.studentId);
      const since = missed.map((r) => r.dueDate).sort()[0];
      result.set(plan.studentId, { studentId: plan.studentId, openRates: (prev?.openRates || 0) + missed.length, since: prev && prev.since < since ? prev.since : since, checkedThrough: plan.paymentCheckedThrough });
    }
  }
  return [...result.values()];
}
