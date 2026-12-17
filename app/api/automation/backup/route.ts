// Nächtliche Sicherung (siehe lib/nightly-backup.ts und docs/nachtsicherung.md).
// action "step": ein Arbeitsschritt – nur mit dem Tageslauf-Schlüssel (app_settings automation_token).
// action "list" / "download": fertige Sicherungen für den Büro-PC – mit dem eigenen
// Sicherungsschlüssel (app_settings backup_download_token) oder dem Tageslauf-Schlüssel.
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { appSettings } from '@/db/schema';
import { AUTOMATION_TOKEN_KEY } from '@/lib/auto-messages-run';
import { listNightlyBackups, nightlyBackupStep, nightlyBackupZip } from '@/lib/nightly-backup';
import { recordPickup } from '@/lib/backup-status';

const BACKUP_DOWNLOAD_TOKEN_KEY = 'backup_download_token';
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

async function sameSecret(given: string, expected: string) {
  if (expected.length < 32 || given.length < 32) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(given)), crypto.subtle.digest('SHA-256', enc.encode(expected))]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0; for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
async function setting(key: string) {
  const [row] = await getDb().select().from(appSettings).where(eq(appSettings.key, key));
  return row?.value || '';
}

export async function POST(request: Request) {
  const given = request.headers.get('x-ftg-automation-token') || request.headers.get('x-ftg-backup-token') || '';
  if (!env.DB || !env.DOCUMENTS) return Response.json({ error: 'Ablage nicht verfügbar.' }, { status: 503, headers });
  let body: { action?: string; id?: string; force?: boolean } = {};
  try { const raw = await request.text(); if (raw.length > 2000) throw Error(); body = raw ? JSON.parse(raw) : {}; } catch { return Response.json({ error: 'Ungültige Anfrage.' }, { status: 400, headers }); }
  const automation = await sameSecret(given, await setting(AUTOMATION_TOKEN_KEY));
  const download = automation || await sameSecret(given, await setting(BACKUP_DOWNLOAD_TOKEN_KEY));
  try {
    if (body.action === 'step') {
      if (!automation) return Response.json({ error: 'Nicht berechtigt.' }, { status: 401, headers });
      return Response.json(await nightlyBackupStep(env.DB, env.DOCUMENTS, { force: body.force === true }), { headers });
    }
    if (!download) return Response.json({ error: 'Nicht berechtigt.' }, { status: 401, headers });
    if (body.action === 'list') return Response.json({ backups: (await listNightlyBackups(env.DOCUMENTS)).complete }, { headers });
    if (body.action === 'download') {
      const stream = await nightlyBackupZip(env.DOCUMENTS, String(body.id || ''));
      // Abholung durch den Büro-PC für die Anzeige „Datensicherung“ vermerken (nur mit dem PC-Sicherungsschlüssel)
      if (!automation) await recordPickup(String(body.id || '')).catch(() => {});
      return new Response(stream, { headers: { ...headers, 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="FTG-Sicherung_${body.id}.zip"` } });
    }
    return Response.json({ error: 'Unbekannte Aktion.' }, { status: 400, headers });
  } catch (e) {
    console.error('[ftg-backup-automation]', (e as Error).message);
    return Response.json({ error: 'Sicherung nicht verfügbar.' }, { status: 500, headers });
  }
}
