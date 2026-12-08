import { env } from 'cloudflare:workers';
import { requestPasswordReset } from '@/lib/office-auth';
import { isOwner, ownerEmails, refreshOfficeAllowList } from '@/lib/office-allowlist';
import { removeOfficeAccess } from '@/lib/office-devices';
import { portalOrigin } from '@/lib/portal-auth';

// Büro-Zugänge in der App vergeben/sperren. Ansehen dürfen alle Büro-Personen (Middleware),
// ändern nur die festen Hauptzugänge aus FTG_ADMIN_EMAILS – so kann sich niemand selbst Rechte geben.
const me = (r: Request) => r.headers.get('oai-authenticated-user-email')?.trim().toLowerCase() || '';
const norm = (e: unknown) => String(e || '').trim().toLowerCase();
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const validEmail = (e: string) => /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i.test(e) && e.length <= 200;
function db() { if (!env.DB) throw new Error('Datenbank ist nicht verfügbar.'); return env.DB; }

async function list() {
  const [users, pw, dev] = await Promise.all([
    db().prepare('SELECT email, name, created_by, created_at FROM office_users ORDER BY name COLLATE NOCASE, email').all<{ email: string; name: string; created_by: string; created_at: string }>(),
    db().prepare('SELECT email FROM office_passwords').all<{ email: string }>(),
    db().prepare('SELECT email, COUNT(*) AS n, MAX(last_seen_at) AS last FROM office_devices GROUP BY email').all<{ email: string; n: number; last: string }>(),
  ]);
  const hasPw = new Set((pw.results || []).map(r => r.email)), devices = new Map((dev.results || []).map(r => [r.email, r]));
  const info = (email: string) => ({ hasPassword: hasPw.has(email), devices: devices.get(email)?.n || 0, lastSeenAt: devices.get(email)?.last || '' });
  return {
    owners: ownerEmails().map(email => ({ email, ...info(email) })),
    users: (users.results || []).map(u => ({ email: u.email, name: u.name, createdBy: u.created_by, createdAt: u.created_at, ...info(u.email) })),
  };
}

export async function GET(request: Request) {
  try { return json({ ...(await list()), canManage: isOwner(me(request)) }); }
  catch { return json({ error: 'Büro-Zugänge konnten nicht geladen werden.' }, 500); }
}

// Person hinzufügen (oder Einladung erneut senden) – verschickt eine Einladungs-Mail zum Passwort-Festlegen.
export async function POST(request: Request) {
  const actor = me(request); if (!isOwner(actor)) return json({ error: 'Nur Hauptzugänge dürfen Büro-Zugänge vergeben.' }, 403);
  try {
    const body = await request.json() as { email?: string; name?: string; resend?: boolean; sendMail?: boolean };
    const email = norm(body.email), name = String(body.name || '').trim().slice(0, 120);
    if (!validEmail(email)) return json({ error: 'Bitte eine gültige E-Mail-Adresse eingeben.' }, 400);
    if (!body.resend) {
      if (isOwner(email)) return json({ error: 'Diese Adresse ist bereits ein Hauptzugang.' }, 400);
      const r = await db().prepare('INSERT INTO office_users (email, name, created_by, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING').bind(email, name, actor, new Date().toISOString()).run();
      if (!r.meta.changes) return json({ error: 'Diese Person hat bereits einen Zugang.' }, 400);
    } else if (!isOwner(email) && !(await db().prepare('SELECT 1 AS x FROM office_users WHERE email = ?').bind(email).first())) {
      return json({ error: 'Für diese Adresse gibt es keinen Zugang.' }, 404);
    }
    await refreshOfficeAllowList(true);
    let mailError = '';
    if (body.resend || body.sendMail !== false) try { await requestPasswordReset(email, portalOrigin(), { name, by: actor }); } catch (e) { mailError = (e as Error).message || 'unbekannter Fehler'; }
    return json({ ok: true, ...(await list()), canManage: true, mailError });
  } catch { return json({ error: 'Zugang konnte nicht gespeichert werden.' }, 500); }
}

// Zugang sperren: Freigabe, Passwort und alle angemeldeten Geräte der Person werden sofort entfernt.
export async function DELETE(request: Request) {
  const actor = me(request); if (!isOwner(actor)) return json({ error: 'Nur Hauptzugänge dürfen Büro-Zugänge sperren.' }, 403);
  try {
    const email = norm((await request.json() as { email?: string }).email);
    if (!email) return json({ error: 'E-Mail fehlt.' }, 400);
    if (isOwner(email)) return json({ error: 'Hauptzugänge lassen sich nur in Cloudflare ändern.' }, 400);
    await removeOfficeAccess(email);
    await refreshOfficeAllowList(true);
    return json({ ok: true, ...(await list()), canManage: true });
  } catch { return json({ error: 'Zugang konnte nicht gesperrt werden.' }, 500); }
}
