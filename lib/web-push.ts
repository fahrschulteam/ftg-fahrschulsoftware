// Web Push ohne Fremdbibliothek: VAPID (RFC 8292) + Verschlüsselung aes128gcm (RFC 8291).
// Die VAPID-Schlüssel werden beim ersten Bedarf erzeugt und in app_settings gespeichert.
const VAPID_KEY = 'webpush:vapid';
const SUBJECT = 'https://www.fahrschulteam.info';

type D1 = D1Database;
export type PushSubscriptionRow = { endpoint: string; p256dh: string; auth: string };
export type PushMessage = { title: string; body: string; url?: string; tag?: string };
type Vapid = { publicKey: string; privateJwk: JsonWebKey };

const te = new TextEncoder();
export const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromB64url = (s: string) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const concat = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };

export async function vapidKeys(db: D1): Promise<Vapid> {
  const row = await db.prepare('SELECT value FROM app_settings WHERE key = ?').bind(VAPID_KEY).first<{ value: string }>();
  if (row?.value) return JSON.parse(row.value) as Vapid;
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const vapid: Vapid = { publicKey: b64url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey) as ArrayBuffer)), privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey) as JsonWebKey };
  // Gleichzeitige Erzeugung: nur der erste Schlüssel bleibt, alle lesen danach denselben.
  await db.prepare('INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING').bind(VAPID_KEY, JSON.stringify(vapid), new Date().toISOString()).run();
  const saved = await db.prepare('SELECT value FROM app_settings WHERE key = ?').bind(VAPID_KEY).first<{ value: string }>();
  return JSON.parse(saved!.value) as Vapid;
}

async function vapidHeader(endpoint: string, vapid: Vapid) {
  const header = b64url(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64url(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT })));
  const key = await crypto.subtle.importKey('jwk', vapid.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(`${header}.${claims}`)));
  return `vapid t=${header}.${claims}.${b64url(sig)}, k=${vapid.publicKey}`;
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number) {
  const key = await crypto.subtle.importKey('raw', ikm as BufferSource, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: info as BufferSource }, key, bytes * 8));
}

/** Verschlüsselt die Nachricht für ein Abo (aes128gcm, ein Datensatz). */
export async function encryptPayload(sub: PushSubscriptionRow, payload: string) {
  const uaPublic = fromB64url(sub.p256dh), authSecret = fromB64url(sub.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey) as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(te.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, concat(te.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // Datensatzgröße 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

export type PushResult = { endpoint: string; ok: boolean; gone: boolean; status: number };

/** Sendet eine Benachrichtigung. gone=true: Abo existiert nicht mehr (löschen). */
export async function sendPush(db: D1, sub: PushSubscriptionRow, message: PushMessage): Promise<PushResult> {
  try {
    const vapid = await vapidKeys(db);
    const body = await encryptPayload(sub, JSON.stringify(message));
    const r = await fetch(sub.endpoint, { method: 'POST', headers: { Authorization: await vapidHeader(sub.endpoint, vapid), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(12 * 3600), Urgency: 'high' }, body, signal: AbortSignal.timeout(15000) });
    return { endpoint: sub.endpoint, ok: r.ok, gone: r.status === 404 || r.status === 410, status: r.status };
  } catch { return { endpoint: sub.endpoint, ok: false, gone: false, status: 0 }; }
}

/** An alle Geräte der angegebenen Fahrlehrer senden; abgelaufene Abos werden entfernt. */
export async function pushToStaff(db: D1, staffIds: string[], message: PushMessage) {
  if (!staffIds.length) return { sent: 0, failed: 0, removed: 0, devices: 0 };
  const rows = (await db.prepare(`SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE staff_id IN (${staffIds.map(() => '?').join(',')})`).bind(...staffIds).all<PushSubscriptionRow>()).results || [];
  let sent = 0, failed = 0, removed = 0;
  for (const sub of rows) {
    const r = await sendPush(db, sub, message);
    if (r.ok) { sent++; await db.prepare('UPDATE push_subscriptions SET last_ok_at = ? WHERE endpoint = ?').bind(new Date().toISOString(), sub.endpoint).run(); }
    else if (r.gone) { removed++; await db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').bind(sub.endpoint).run(); }
    else failed++;
  }
  return { sent, failed, removed, devices: rows.length };
}
