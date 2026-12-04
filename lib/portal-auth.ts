import { env } from 'cloudflare:workers';
import { isOfficeIdentity } from './access-policy';
import { hashSecret, randomSecret } from './mobile-device-auth';
export { hashSecret, randomSecret };
export const SESSION_COOKIE = 'ftg_student_session';
export const SESSION_SECONDS = 180 * 86400;
export function portalDb() { if (!env.DB) throw new Error('Database unavailable'); return env.DB; }
export function officeRequest(request: Request) { return isOfficeIdentity(request.headers, env.FTG_ADMIN_EMAILS || ''); }
export function portalOrigin() {
  const url = new URL(env.STUDENT_PORTAL_ORIGIN || 'https://ftg-projektpruefung.thorsten-gels.chatgpt.site');
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('Invalid portal origin');
  return url.origin;
}
export function sessionToken(request: Request) {
  return request.headers.get('cookie')?.split(';').map(x => x.trim()).find(x => x.startsWith(SESSION_COOKIE + '='))?.slice(SESSION_COOKIE.length + 1) || '';
}
export function sessionCookie(request: Request, token: string, maxAge = SESSION_SECONDS) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
}
export async function portalStudentId(request: Request): Promise<string | null> {
  const token = sessionToken(request); if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const row = await portalDb().prepare(`SELECT p.student_id FROM portal_sessions p JOIN students s ON s.id=p.student_id
    JOIN portal_invitations i ON i.id=p.invitation_id WHERE p.token_hash=? AND p.expires_at>? AND s.status!='archiviert' AND i.status='used'`).bind(await hashSecret(token), new Date().toISOString()).first<{student_id:string}>();
  return row?.student_id || null;
}
export const privateHeaders = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
