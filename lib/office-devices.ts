// Büro-Handys ohne Cloudflare-Access-Anmeldung:
// 1. Am PC (über Cloudflare Access angemeldet) wird ein QR-Code erzeugt (10 Minuten gültig, einmalig).
// 2. Das Handy öffnet den Link auf der öffentlichen Adresse und bekommt ein geheimes,
//    nur dem Server lesbares Cookie (HttpOnly). In der Datenbank liegt nur der Hash.
// 3. Die Middleware erkennt das Cookie und behandelt das Handy wie die Büro-Person,
//    solange die Person freigegeben ist (FTG_ADMIN_EMAILS oder Büro-Zugänge in der App) und das Gerät nicht abgemeldet wurde.
import { env } from 'cloudflare:workers';
import { hashSecret, randomSecret } from './mobile-device-auth';
import { isAllowedOffice } from './office-allowlist';

export const OFFICE_DEVICE_COOKIE = 'ftg_office_session';
const IDLE_DAYS = 90; // ungenutzte Anmeldungen verfallen nach 90 Tagen
export const OFFICE_DEVICE_SECONDS = 365 * 86400;
const PAIRING_MINUTES = 10;

function db() { if (!env.DB) throw new Error('Datenbank ist nicht verfügbar.'); return env.DB; }
export const allowed = (email: string) => isAllowedOffice(email);

export function officeDeviceToken(request: Request) {
  const raw = request.headers.get('cookie')?.split(';').map(x => x.trim()).find(x => x.startsWith(OFFICE_DEVICE_COOKIE + '='))?.slice(OFFICE_DEVICE_COOKIE.length + 1) || '';
  return /^[a-f0-9]{64}$/.test(raw) ? raw : '';
}

export function officeDeviceCookie(request: Request, token: string, maxAge = OFFICE_DEVICE_SECONDS) {
  return `${OFFICE_DEVICE_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
}

/** E-Mail der Büro-Person, wenn das Cookie zu einem verbundenen Büro-Handy gehört, sonst null. */
export async function officeDeviceEmail(request: Request): Promise<string | null> {
  const token = officeDeviceToken(request); if (!token) return null;
  try {
    const row = await db().prepare('SELECT id, email, last_seen_at FROM office_devices WHERE token_hash = ?').bind(await hashSecret(token)).first<{ id: string; email: string; last_seen_at: string }>();
    if (!row || !allowed(row.email)) return null;
    if (Date.now() - Date.parse(row.last_seen_at || '1970-01-01') > IDLE_DAYS * 86400_000) return null;
    if (Date.now() - Date.parse(row.last_seen_at || '1970-01-01') > 3600_000) await db().prepare('UPDATE office_devices SET last_seen_at = ? WHERE id = ?').bind(new Date().toISOString(), row.id).run();
    return row.email.trim().toLowerCase();
  } catch { return null; }
}

export async function createOfficePairing(email: string) {
  const code = randomSecret(), id = crypto.randomUUID(), expiresAt = new Date(Date.now() + PAIRING_MINUTES * 60_000).toISOString();
  await db().batch([
    db().prepare("DELETE FROM office_device_pairings WHERE email = ? AND used_at = ''").bind(email),
    db().prepare('INSERT INTO office_device_pairings (id, email, code_hash, expires_at) VALUES (?, ?, ?, ?)').bind(id, email, await hashSecret(code), expiresAt),
  ]);
  return { code, expiresAt };
}

export async function createOfficeSession(email: string, name: string, userAgent: string) {
  const token = randomSecret(), now = new Date().toISOString();
  await db().prepare('INSERT INTO office_devices (id, email, token_hash, name, user_agent, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), email, await hashSecret(token), name.slice(0, 120) || 'Browser', userAgent.slice(0, 500), now, now).run();
  return token;
}

export async function redeemOfficePairing(code: string, name: string, userAgent: string) {
  const now = new Date().toISOString();
  const pairing = await db().prepare("SELECT id, email FROM office_device_pairings WHERE code_hash = ? AND used_at = '' AND expires_at > ?").bind(await hashSecret(code), now).first<{ id: string; email: string }>();
  if (!pairing || !allowed(pairing.email)) return null;
  const token = randomSecret();
  const used = await db().prepare("UPDATE office_device_pairings SET used_at = ? WHERE id = ? AND used_at = ''").bind(now, pairing.id).run();
  if (!used.meta.changes) return null; // gleichzeitig schon eingelöst
  await db().prepare('INSERT INTO office_devices (id, email, token_hash, name, user_agent, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), pairing.email, await hashSecret(token), name.slice(0, 120) || 'Handy', userAgent.slice(0, 500), now, now).run();
  return token;
}

export async function listOfficeDevices() {
  const r = await db().prepare('SELECT id, email, name, user_agent, created_at, last_seen_at FROM office_devices ORDER BY last_seen_at DESC').all<{ id: string; email: string; name: string; user_agent: string; created_at: string; last_seen_at: string }>();
  return (r.results || []).map(d => ({ id: d.id, email: d.email, name: d.name, userAgent: d.user_agent, createdAt: d.created_at, lastSeenAt: d.last_seen_at }));
}

export async function removeOfficeDevice(id: string) {
  await db().prepare('DELETE FROM office_devices WHERE id = ?').bind(id).run();
}

export async function removeOfficeDeviceByToken(token: string) {
  await db().prepare('DELETE FROM office_devices WHERE token_hash = ?').bind(await hashSecret(token)).run();
}

export async function removeOfficeAccess(email: string) {
  const e = email.trim().toLowerCase();
  await db().batch([
    db().prepare('DELETE FROM office_users WHERE email = ?').bind(e),
    db().prepare('DELETE FROM office_devices WHERE email = ?').bind(e),
    db().prepare('DELETE FROM office_device_pairings WHERE email = ?').bind(e),
    db().prepare('DELETE FROM office_passwords WHERE email = ?').bind(e),
    db().prepare('DELETE FROM office_password_resets WHERE email = ?').bind(e),
  ]);
}
