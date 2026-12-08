// Eigene Büro-Anmeldung: E-Mail + Passwort (PBKDF2-SHA-256), danach Anmelde-Cookie
// über lib/office-devices.ts. Nur freigegebene Büro-Personen (FTG_ADMIN_EMAILS oder Büro-Zugänge in der App) können sich anmelden.
import { env } from 'cloudflare:workers';
import { hashSecret, randomSecret } from './mobile-device-auth';
import { allowed, createOfficeSession } from './office-devices';
import { sendBrevoMail } from './brevo-mail';

const ITERATIONS = 100_000; // Höchstwert, den Cloudflare Workers für PBKDF2 zulässt
const MAX_FAILURES = 5, LOCK_MINUTES = 15, RESET_MINUTES = 60, INVITE_MINUTES = 7 * 24 * 60;
export const MIN_PASSWORD = 10;
function db() { if (!env.DB) throw new Error('Datenbank ist nicht verfügbar.'); return env.DB; }
const norm = (e: string) => String(e || '').trim().toLowerCase();
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => new Uint8Array((h.match(/.{2}/g) || []).map(x => parseInt(x, 16)));

async function derive(password: string, saltHex: string, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations }, key, 256));
}
function sameText(a: string, b: string) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

export function passwordProblem(password: string) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) return `Das Passwort muss mindestens ${MIN_PASSWORD} Zeichen lang sein.`;
  if (password.length > 200) return 'Das Passwort ist zu lang.';
  return '';
}

export async function setPassword(email: string, password: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16))), hash = await derive(password, salt, ITERATIONS), now = new Date().toISOString();
  await db().prepare(`INSERT INTO office_passwords (email, password_hash, salt, iterations, failed_count, locked_until, updated_at) VALUES (?, ?, ?, ?, 0, '', ?)
    ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, salt = excluded.salt, iterations = excluded.iterations, failed_count = 0, locked_until = '', updated_at = excluded.updated_at`).bind(norm(email), hash, salt, ITERATIONS, now).run();
}

export async function hasPassword(email: string) {
  return !!(await db().prepare('SELECT 1 AS x FROM office_passwords WHERE email = ?').bind(norm(email)).first());
}

/** Prüft E-Mail + Passwort. Gibt bei Erfolg ein neues Anmelde-Token zurück, sonst eine Fehlermeldung. */
export async function login(emailRaw: string, password: string, deviceName: string, userAgent: string): Promise<{ token?: string; error?: string }> {
  const email = norm(emailRaw), generic = 'E-Mail oder Passwort ist falsch.';
  if (!email || !password) return { error: 'Bitte E-Mail und Passwort eingeben.' };
  const row = await db().prepare('SELECT password_hash, salt, iterations, failed_count, locked_until FROM office_passwords WHERE email = ?').bind(email).first<{ password_hash: string; salt: string; iterations: number; failed_count: number; locked_until: string }>();
  if (!row || !allowed(email)) { await derive(password, '00', ITERATIONS); return { error: generic }; } // gleiche Rechenzeit
  if (row.locked_until && Date.parse(row.locked_until) > Date.now()) return { error: `Zu viele Fehlversuche. Bitte in ${LOCK_MINUTES} Minuten erneut versuchen oder das Passwort zurücksetzen.` };
  const ok = sameText(await derive(password, row.salt, row.iterations), row.password_hash);
  if (!ok) {
    const failed = (row.locked_until && Date.parse(row.locked_until) <= Date.now() ? 0 : row.failed_count) + 1;
    const lock = failed >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : '';
    await db().prepare('UPDATE office_passwords SET failed_count = ?, locked_until = ? WHERE email = ?').bind(lock ? 0 : failed, lock, email).run();
    return { error: lock ? `Zu viele Fehlversuche. Die Anmeldung ist für ${LOCK_MINUTES} Minuten gesperrt.` : generic };
  }
  await db().prepare("UPDATE office_passwords SET failed_count = 0, locked_until = '' WHERE email = ?").bind(email).run();
  return { token: await createOfficeSession(email, deviceName, userAgent) };
}

/** Schickt einen Link zum Festlegen des Passworts – nur an freigegebene Büro-Adressen. Antwortet nach außen immer gleich. */
export async function requestPasswordReset(emailRaw: string, origin: string, invite?: { name?: string; by?: string }) {
  const email = norm(emailRaw); if (!allowed(email)) return;
  const minutes = invite ? INVITE_MINUTES : RESET_MINUTES;
  const token = randomSecret(), now = new Date();
  await db().batch([
    db().prepare("DELETE FROM office_password_resets WHERE email = ? AND used_at = ''").bind(email),
    db().prepare('INSERT INTO office_password_resets (id, email, token_hash, expires_at) VALUES (?, ?, ?, ?)').bind(crypto.randomUUID(), email, await hashSecret(token), new Date(now.getTime() + minutes * 60_000).toISOString()),
  ]);
  const link = `${origin}/passwort-setzen?token=${token}`;
  if (invite) {
    await sendBrevoMail({ toEmail: email, toName: invite.name || email, subject: 'Einladung zur Schülerverwaltung', tags: ['verwaltung-einladung'],
      text: `Hallo${invite.name ? ' ' + invite.name : ''},\n\nSie haben einen Zugang zur Schülerverwaltung des Fahrschulteams bekommen${invite.by ? ' (freigegeben von ' + invite.by + ')' : ''}.\n\nÜber diesen Link legen Sie Ihr Passwort fest und sind danach direkt angemeldet (gültig 7 Tage, nur einmal):\n\n${link}\n\nSpäter melden Sie sich hier an: ${origin}/anmelden\n\nFahrschulteam` });
    return;
  }
  await sendBrevoMail({ toEmail: email, toName: email, subject: 'Passwort für die Schülerverwaltung festlegen', tags: ['verwaltung-login'],
    text: `Hallo,\n\nüber diesen Link legen Sie Ihr Passwort für die Schülerverwaltung fest (gültig ${RESET_MINUTES} Minuten, nur einmal):\n\n${link}\n\nWenn Sie das nicht angefordert haben, können Sie diese E-Mail ignorieren.\n\nFahrschulteam` });
}

/** Löst den Link ein, setzt das Passwort und meldet direkt an. */
export async function resetPassword(token: string, password: string, deviceName: string, userAgent: string): Promise<{ token?: string; error?: string }> {
  const problem = passwordProblem(password); if (problem) return { error: problem };
  if (!/^[a-f0-9]{64}$/.test(token || '')) return { error: 'Der Link ist ungültig.' };
  const now = new Date().toISOString();
  const row = await db().prepare("SELECT id, email FROM office_password_resets WHERE token_hash = ? AND used_at = '' AND expires_at > ?").bind(await hashSecret(token), now).first<{ id: string; email: string }>();
  if (!row || !allowed(row.email)) return { error: 'Der Link ist abgelaufen oder wurde schon benutzt. Bitte einen neuen anfordern.' };
  const used = await db().prepare("UPDATE office_password_resets SET used_at = ? WHERE id = ? AND used_at = ''").bind(now, row.id).run();
  if (!used.meta.changes) return { error: 'Der Link wurde schon benutzt.' };
  await setPassword(row.email, password);
  return { token: await createOfficeSession(row.email, deviceName, userAgent) };
}
