// Verwaltung: Stand der Datensicherung (Nachtsicherung + Abholung durch den Büro-PC) und Ein/Aus der Warnung.
import { env } from 'cloudflare:workers';
import { listNightlyBackups } from '@/lib/nightly-backup';
import { evaluateBackups, readPickups, setWarningEnabled, warningEnabled } from '@/lib/backup-status';

const headers = { 'Cache-Control': 'private, no-store' };
export async function GET() {
  try {
    const list = env.DOCUMENTS ? (await listNightlyBackups(env.DOCUMENTS)).complete : [];
    return Response.json(evaluateBackups(list.map((b) => ({ id: b.id, completedAt: b.completedAt, bytes: b.bytes })), await readPickups(), await warningEnabled()), { headers });
  } catch (e) {
    console.error('[ftg-backup-status]', (e as Error).message);
    return Response.json({ error: 'Sicherungsstand konnte nicht gelesen werden.' }, { status: 500, headers });
  }
}
export async function PUT(request: Request) {
  const body = await request.json().catch(() => ({})) as { warningEnabled?: unknown };
  if (typeof body.warningEnabled !== 'boolean') return Response.json({ error: 'Ungültige Einstellung.' }, { status: 400, headers });
  await setWarningEnabled(body.warningEnabled);
  return Response.json({ ok: true }, { headers });
}
