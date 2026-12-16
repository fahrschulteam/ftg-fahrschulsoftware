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
  const [users, pw, dev, blk] = await Promise.all([
    db().prepare('SELECT email, name, created_by, created_at FROM office_users ORDER BY name COLLATE NOCASE, email').all<{ email: string; name: string; created_by: string; created_at: string }>(),
    db().prepare('SELECT email FROM office_passwords').all<{ email: string }>(),
    db().prepare('SELECT email, COUNT(*) AS n, MAX(last_seen_at) AS last FROM office_devices GROUP BY email').all<{ email: string; n: number; last: string }>(),
    db().prepare('SELECT email, blocked_by, blocked_at FROM office_blocks').all<{ email: string; blocked_by: string; blocked_at: string }>(),
  ]);
  const blocks = new Map((blk.results || []).map(r => [r.email, r]));
  const hasPw = new Set((pw.results || []).map(r => r.email)), devices = new Map((dev.results || []).map(r => [r.email, r]));
  const info = (email: string) => ({ hasPassword: hasPw.has(email), devices: devices.get(email)?.n || 0, lastSeenAt: devices.get(email)?.last || '', blockedAt: blocks.get(email)?.blocked_at || '', blockedBy: blocks.get(email)?.blocked_by || '' });
  return {
    owners: ownerEmails().map(email => ({ email, ...info(email) })),
    users: (users.results || []).filter(u => !isOwner(u.email)).map(u => ({ email: u.email, name: u.name, createdBy: u.created_by, createdAt: u.created_at, ...info(u.email) })),
  };
}

export async function GET(request: Request) {
  try { return json({ ...(await list()), canManage: isOwner(me(request)), self: me(request) }); }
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
    return json({ ok: true, ...(await list()), canManage: true, self: actor, mailError });
  } catch { return json({ error: 'Zugang konnte nicht gespeichert werden.' }, 500); }
}

// Sperren / Entsperren – auch für Hauptzugänge. Beim Sperren werden alle Geräte sofort abgemeldet,
// das Passwort bleibt erhalten (nach dem Entsperren kann sich die Person wieder normal anmelden).
export async function PATCH(request: Request) {
  const actor = me(request); if (!isOwner(actor)) return json({ error: 'Nur Hauptzugänge dürfen Büro-Zugänge sperren.' }, 403);
  try {
    const body = await request.json() as { email?: string; blocked?: boolean };
    const email = norm(body.email);
    if (!email) return json({ error: 'E-Mail fehlt.' }, 400);
    const known = isOwner(email) || !!(await db().prepare('SELECT 1 AS x FROM office_users WHERE email = ?').bind(email).first());
    if (!known) return json({ error: 'Für diese Adresse gibt es keinen Zugang.' }, 404);
    if (body.blocked) {
      if (email === actor) return json({ error: 'Den eigenen Zugang können Sie nicht sperren.' }, 400);
      if (isOwner(email)) {
        const blocked = new Set(((await db().prepare('SELECT email FROM office_blocks').all<{ email: string }>()).results || []).map(r => r.email));
        if (ownerEmails().filter(e => e !== email && !blocked.has(e)).length < 1) return json({ error: 'Mindestens ein Hauptzugang muss aktiv bleiben.' }, 400);
      }
      await db().batch([
        db().prepare('INSERT INTO office_blocks (email, blocked_by, blocked_at) VALUES (?, ?, ?) ON CONFLICT(email) DO UPDATE SET blocked_by = excluded.blocked_by, blocked_at = excluded.blocked_at').bind(email, actor, new Date().toISOString()),
        db().prepare('DELETE FROM office_devices WHERE email = ?').bind(email),
        db().prepare('DELETE FROM office_device_pairings WHERE email = ?').bind(email),
        db().prepare('DELETE FROM office_password_resets WHERE email = ?').bind(email),
      ]);
    } else {
      await db().prepare('DELETE FROM office_blocks WHERE email = ?').bind(email).run();
    }
    await refreshOfficeAllowList(true);
    return json({ ok: true, ...(await list()), canManage: true, self: actor });
  } catch { return json({ error: 'Sperre konnte nicht gespeichert werden.' }, 500); }
}

// Zugang löschen: Freigabe, Passwort und alle angemeldeten Geräte der Person werden endgültig entfernt.
// Hauptzugänge stehen fest in Cloudflare (FTG_ADMIN_EMAILS) und lassen sich hier nur sperren.
export async function DELETE(request: Request) {
  const actor = me(request); if (!isOwner(actor)) return json({ error: 'Nur Hauptzugänge dürfen Büro-Zugänge löschen.' }, 403);
  try {
    const email = norm((await request.json() as { email?: string }).email);
    if (!email) return json({ error: 'E-Mail fehlt.' }, 400);
    if (isOwner(email)) return json({ error: 'Hauptzugänge stehen fest in Cloudflare. Hier können Sie sie nur sperren.' }, 400);
    await removeOfficeAccess(email);
    await db().prepare('DELETE FROM office_blocks WHERE email = ?').bind(email).run();
    await refreshOfficeAllowList(true);
    return json({ ok: true, ...(await list()), canManage: true, self: actor });
  } catch { return json({ error: 'Zugang konnte nicht gelöscht werden.' }, 500); }
}
