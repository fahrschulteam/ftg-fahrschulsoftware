import { rawDb } from '@/db';
export const DATEV_POLICY_KEY = 'datev_feature_policy_v1';
export type DatevPolicy = { bookingExports: boolean; cashTransfer: boolean; directInterface: false };
export const lightPolicy: DatevPolicy = { bookingExports: false, cashTransfer: true, directInterface: false };
export async function readDatevPolicy(): Promise<DatevPolicy> {
  const row = await rawDb().prepare('SELECT value FROM app_settings WHERE key=?').bind(DATEV_POLICY_KEY).first<{value:string}>();
  if (!row) return { ...lightPolicy };
  try { const p = JSON.parse(row.value); return {bookingExports:p?.bookingExports === true,cashTransfer:p?.cashTransfer !== false,directInterface:false}; }
  catch { return {bookingExports:false,cashTransfer:false,directInterface:false}; }
}
export async function datevGate(feature: 'bookingExports' | 'cashTransfer') {
  try { if ((await readDatevPolicy())[feature]) return null; }
  catch { return Response.json({error:'DATEV-Freigabe konnte nicht geprüft werden. Vorgang bleibt gesperrt.'},{status:503}); }
  return Response.json({error:feature === 'bookingExports' ? 'DATEV Light: Buchungsstapel sind gesperrt. Eine gesonderte Freigabe in den Einstellungen ist erforderlich.' : 'Die DATEV-Kassenübergabe ist in den Einstellungen ausgeschaltet.'},{status:403});
}
