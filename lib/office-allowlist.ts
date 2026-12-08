// Freigegebene Büro-Personen = feste Hauptzugänge (FTG_ADMIN_EMAILS in Cloudflare)
// + in der App vergebene Zugänge (Tabelle office_users).
// Die App-Liste wird in der Middleware vor jeder Anfrage aufgefrischt (höchstens alle 15 s)
// und über globalThis geteilt, damit isOfficeIdentity() überall synchron bleibt.
import { env } from 'cloudflare:workers';

type Cache = { at: number; emails: Set<string> };
const KEY = '__ftgOfficeUsers';
const TTL_MS = 15_000;
const norm = (e: string) => String(e || '').trim().toLowerCase();
const store = () => ((globalThis as Record<string, unknown>)[KEY] ||= { at: 0, emails: new Set<string>() }) as Cache;

export const ownerEmails = () => (env.FTG_ADMIN_EMAILS || '').split(',').map(norm).filter(Boolean);
export const isOwner = (email: string) => ownerEmails().includes(norm(email));
export const appGrantedEmails = () => store().emails;

export async function refreshOfficeAllowList(force = false) {
  const c = store();
  if (!force && Date.now() - c.at < TTL_MS) return;
  try {
    if (!env.DB) return;
    const r = await env.DB.prepare('SELECT email FROM office_users').all<{ email: string }>();
    c.emails = new Set((r.results || []).map(x => norm(x.email)).filter(Boolean));
    c.at = Date.now();
  } catch { /* Tabelle fehlt noch oder DB kurz nicht erreichbar: bisherige Liste behalten */ }
}

export const isAllowedOffice = (email: string) => { const e = norm(email); return !!e && (ownerEmails().includes(e) || store().emails.has(e)); };
