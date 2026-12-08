// Montags-Erinnerung per Push an alle Fahrlehrer: Prüfungsanforderung für die Woche in 2 Wochen.
// Läuft montags um 09:00 Uhr (Berlin). Ein Anspruch in app_settings verhindert doppelten Versand.
import { pushToStaff, type PushMessage } from './web-push';

const pad = (n: number) => String(n).padStart(2, '0');
const berlinParts = (now: Date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), weekday: p.weekday as string };
};

/** ISO-Kalenderwoche eines Datums (YYYY-MM-DD). */
export function isoWeek(iso: string) {
  const d = new Date(iso + 'T12:00:00Z'), day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}

/** Text der Erinnerung: Woche in zwei Wochen (Montag bis Freitag). */
export function examRequestMessage(now = new Date()): PushMessage {
  const { date } = berlinParts(now);
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 14); // Montag in zwei Wochen
  const mon = d.toISOString().slice(0, 10), fri = new Date(d.getTime() + 4 * 86400000).toISOString().slice(0, 10);
  const de = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
  return { title: '🐕 Prüfungsanforderung', body: `Guten Morgen! Denk bitte an deine Prüfungsanforderung für in 2 Wochen: KW ${isoWeek(mon)} (${de(mon)}–${de(fri)}). Bitte per Mail oder Telefon ans Büro.`, url: '/fahrlehrer', tag: `pruefungsanforderung-${mon}` };
}

/** true, wenn jetzt Montag zwischen 09:00 und 11:59 Uhr in Berlin ist. */
export function examRequestDue(now = new Date()) {
  const { weekday, hour } = berlinParts(now);
  return weekday === 'Mon' && hour >= 9 && hour < 12;
}

async function activeInstructors(db: D1Database, staffId?: string) {
  const rows = (await db.prepare("SELECT id FROM staff_members WHERE status = 'aktiv' AND role = 'Fahrlehrer'" + (staffId ? ' AND id = ?' : '')).bind(...(staffId ? [staffId] : [])).all<{ id: string }>()).results || [];
  return rows.map(r => r.id);
}

/** Planmäßiger Lauf. enabled = Schalter im Büro. */
export async function runExamRequestPush(db: D1Database, enabled: boolean, now = new Date()) {
  if (!enabled) return { status: 'ausgeschaltet' as const };
  if (!examRequestDue(now)) return { status: 'nicht-faellig' as const };
  const key = `push:exam-request:${berlinParts(now).date}`;
  const claim = await db.prepare('INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING').bind(key, '{"status":"laeuft"}', now.toISOString()).run();
  if (!claim.meta.changes) return { status: 'schon-gesendet' as const };
  const result = await pushToStaff(db, await activeInstructors(db), examRequestMessage(now));
  await db.prepare('UPDATE app_settings SET value = ?, updated_at = ? WHERE key = ?').bind(JSON.stringify({ status: 'gesendet', ...result }), new Date().toISOString(), key).run();
  return { status: 'gesendet' as const, ...result };
}

/** Probe-Nachricht an die Geräte eines Fahrlehrers (aus der Fahrlehrer-App). */
export async function testExamRequestPush(db: D1Database, staffId: string, now = new Date()) {
  const message = examRequestMessage(now);
  return pushToStaff(db, await activeInstructors(db, staffId), { ...message, title: message.title + ' (Test)', tag: 'pruefungsanforderung-test' });
}
