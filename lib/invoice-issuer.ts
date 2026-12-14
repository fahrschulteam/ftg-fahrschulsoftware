import { sharedIssuer } from './shared-core/native';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { appSettings } from '@/db/schema';

export const INVOICE_ISSUER_KEY = 'invoice_issuer_details';
export type InvoiceIssuer = { name: string; street: string; city: string; phone: string; email: string; taxId: string; bankName: string; iban: string; bic: string; accountHolder: string; eInvoice: string; taxExemptNote: string; passThroughNote: string; azavNote: string };
export const issuerDefaults: InvoiceIssuer = {
  name: 'Fahrschulteam Thorsten Gels', street: 'Rheiner Str. 158', city: '49809 Lingen (Ems)',
  phone: '0591 51403', email: 'lingen@fahrschulteam.info', taxId: '', bankName: '', iban: '', bic: '', accountHolder: '',
  // E-Rechnung (ZUGFeRD) in jede Rechnungs-PDF einbetten: 'an' | 'aus' (Einstellungen → Rechnungsangaben).
  eInvoice: 'an', taxExemptNote: 'Umsatzsteuerfrei nach § 4 Nr. 21 UStG',
  passThroughNote: 'Durchlaufende Posten (amtliche Gebühren und Auslagen) – nicht umsatzsteuerbar',
  azavNote: 'Umsatzsteuerfrei nach § 4 Nr. 21 UStG'
};
export function cleanIssuer(input: unknown): InvoiceIssuer {
  const source = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  return Object.fromEntries(Object.entries(issuerDefaults).map(([key, fallback]) => [key, typeof source[key] === 'string' ? (source[key] as string).trim().slice(0, 180) : fallback])) as InvoiceIssuer;
}
export async function readInvoiceIssuer(): Promise<InvoiceIssuer> {
  const [row] = await getDb().select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, INVOICE_ISSUER_KEY)).limit(1);
  try { return sharedIssuer(cleanIssuer(row ? JSON.parse(row.value) : {})); } catch { return issuerDefaults; }
}
