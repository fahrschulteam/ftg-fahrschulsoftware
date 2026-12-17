import { rawDb } from "@/db";
import { INSTALLMENT_TERMS_KEY, normalizeInstallmentTerms, type InstallmentTerms } from "./installment-terms";
export async function readInstallmentTerms(): Promise<InstallmentTerms> {
  try { const row = await rawDb().prepare("SELECT value FROM app_settings WHERE key = ?").bind(INSTALLMENT_TERMS_KEY).first<{ value: string }>(); return normalizeInstallmentTerms(row?.value ? JSON.parse(row.value) : {}); }
  catch { return normalizeInstallmentTerms({}); }
}
export async function writeInstallmentTerms(input: unknown) {
  const value = normalizeInstallmentTerms(input);
  await rawDb().prepare("INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(INSTALLMENT_TERMS_KEY, JSON.stringify(value), new Date().toISOString()).run();
  return value;
}
