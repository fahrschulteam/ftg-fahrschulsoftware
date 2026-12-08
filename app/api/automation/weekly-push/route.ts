// Montags-Push „Prüfungsanforderung“ (Zeitplan ruft montags 07:00 und 08:00 UTC auf;
// gesendet wird nur, wenn es in Berlin 9 Uhr ist, und höchstens einmal pro Montag).
// Zugang nur mit dem geheimen Schlüssel aus app_settings „automation_token“ im Kopf
// „x-ftg-automation-token“. Ohne hinterlegten Schlüssel ist der Lauf gesperrt.
// Der Lauf selbst sendet nur, was in den Einstellungen eingeschaltet ist.
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { appSettings } from '@/db/schema';
import { env } from 'cloudflare:workers';
import { AUTOMATION_TOKEN_KEY, loadAutoMessageSettings } from '@/lib/auto-messages-run';
import { runExamRequestPush } from '@/lib/exam-request-push';

async function sameSecret(given: string, expected: string) {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(given)), crypto.subtle.digest('SHA-256', enc.encode(expected))]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0; for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function POST(request: Request) {
  const given = request.headers.get('x-ftg-automation-token') || '';
  const [row] = await getDb().select().from(appSettings).where(eq(appSettings.key, AUTOMATION_TOKEN_KEY));
  const expected = row?.value || '';
  if (expected.length < 32 || given.length < 32 || !(await sameSecret(given, expected))) return Response.json({ error: 'Nicht berechtigt.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  try {
    if (!env.DB) throw new Error('DB fehlt');
    const settings = await loadAutoMessageSettings();
    const report = await runExamRequestPush(env.DB, settings.examRequestPush);
    return Response.json({ ok: true, ...report }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Lauf fehlgeschlagen.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
