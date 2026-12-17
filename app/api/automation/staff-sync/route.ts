// Mitarbeiter-Abgleich aus der Fahrschulverwaltung (Supabase ruft diese Adresse bei jeder Mitarbeiter-Änderung
// und täglich auf). Zugang nur mit dem Tageslauf-Schlüssel (app_settings „automation_token“).
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { appSettings } from '@/db/schema';
import { AUTOMATION_TOKEN_KEY } from '@/lib/auto-messages-run';
import { syncStaff, type VerwaltungStaff } from '@/lib/staff-sync';

const headers = { 'Cache-Control': 'no-store' };
async function sameSecret(given: string, expected: string) {
  if (expected.length < 32 || given.length < 32) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(given)), crypto.subtle.digest('SHA-256', enc.encode(expected))]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0; for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function POST(request: Request) {
  const [row] = await getDb().select().from(appSettings).where(eq(appSettings.key, AUTOMATION_TOKEN_KEY));
  if (!(await sameSecret(request.headers.get('x-ftg-automation-token') || '', row?.value || ''))) return Response.json({ error: 'Nicht berechtigt.' }, { status: 401, headers });
  let body: { staff?: VerwaltungStaff[] } = {};
  try { const raw = await request.text(); if (raw.length > 500_000) throw Error(); body = JSON.parse(raw || '{}'); } catch { return Response.json({ error: 'Ungültige Anfrage.' }, { status: 400, headers }); }
  if (!Array.isArray(body.staff) || body.staff.length > 500) return Response.json({ error: 'Mitarbeiterliste fehlt.' }, { status: 400, headers });
  try { return Response.json({ ok: true, ...(await syncStaff(body.staff)) }, { headers }); }
  catch (error) { console.error('staff sync', error); return Response.json({ error: 'Abgleich fehlgeschlagen.' }, { status: 500, headers }); }
}
