// Anmeldung der Verwaltung über Cloudflare Access.
//
// Früher (ChatGPT Sites) hat der Hosting-Dienst die geprüfte E-Mail-Adresse
// als Kopfzeile `oai-authenticated-user-email` mitgeschickt. Bei Cloudflare
// kann diese Kopfzeile von jedem Aufrufer gefälscht werden. Deshalb gilt:
//
// 1. Jede eingehende `oai-authenticated-user-*`-Kopfzeile wird verworfen.
// 2. Nur ein gültiger, von Cloudflare Access signierter Anmelde-Nachweis
//    (`Cf-Access-Jwt-Assertion`) zählt. Aus ihm wird die E-Mail gelesen und
//    intern wieder als `oai-authenticated-user-email` eingesetzt, damit der
//    übrige Programmcode unverändert weiterarbeitet.
//
// Benötigte Einstellungen (Cloudflare → Worker → Einstellungen → Variablen):
//   CF_ACCESS_TEAM_DOMAIN  z. B. "fahrschulteam.cloudflareaccess.com"
//   CF_ACCESS_AUD          die "Application Audience (AUD) Tag" der Access-App
// Fehlt eine davon, ist niemand als Büro angemeldet (sicherer Standard).

type Jwk = JsonWebKey & { kid?: string };
type AccessConfig = { teamDomain?: string; audience?: string };

const IDENTITY_PREFIX = "oai-authenticated-user-";
let keyCache: { domain: string; fetchedAt: number; keys: Jwk[] } | null = null;

function base64UrlDecode(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

function decodeJson<T>(part: string): T {
  return JSON.parse(new TextDecoder().decode(base64UrlDecode(part))) as T;
}

async function signingKeys(domain: string, forceRefresh = false): Promise<Jwk[]> {
  if (!forceRefresh && keyCache && keyCache.domain === domain && Date.now() - keyCache.fetchedAt < 3600_000) return keyCache.keys;
  const response = await fetch(`https://${domain}/cdn-cgi/access/certs`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Access-Schlüssel nicht abrufbar");
  const body = (await response.json()) as { keys?: Jwk[] };
  keyCache = { domain, fetchedAt: Date.now(), keys: body.keys || [] };
  return keyCache.keys;
}

/** Prüft den Cloudflare-Access-Nachweis und liefert die E-Mail-Adresse oder null. */
export async function verifiedAccessEmail(token: string | null, config: AccessConfig): Promise<string | null> {
  const domain = config.teamDomain?.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const audience = config.audience?.trim();
  if (!token || !domain || !audience || !/^[a-z0-9.-]+\.cloudflareaccess\.com$/i.test(domain)) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = decodeJson<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeJson<{ aud?: string | string[]; iss?: string; exp?: number; nbf?: number; email?: string }>(parts[1]);
    if (header.alg !== "RS256" || !header.kid) return null;
    const now = Math.floor(Date.now() / 1000);
    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!audiences.includes(audience)) return null;
    if (payload.iss !== `https://${domain}`) return null;
    if (typeof payload.exp !== "number" || payload.exp < now - 30) return null;
    if (typeof payload.nbf === "number" && payload.nbf > now + 30) return null;
    let jwk = (await signingKeys(domain)).find((k) => k.kid === header.kid);
    if (!jwk) jwk = (await signingKeys(domain, true)).find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, base64UrlDecode(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!valid || typeof payload.email !== "string") return null;
    return payload.email.trim().toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Liefert neue Anfrage-Kopfzeilen: alle mitgeschickten Identitäts-Kopfzeilen
 * entfernt, bei gültigem Access-Nachweis die geprüfte E-Mail eingesetzt.
 * `trustIncoming` nur für die lokale Entwicklung (Test-Anmeldung) verwenden.
 */
export async function trustedIdentityHeaders(request: Request, config: AccessConfig & { trustIncoming?: boolean }): Promise<Headers> {
  const headers = new Headers(request.headers);
  if (config.trustIncoming) return headers;
  for (const name of [...headers.keys()]) if (name.toLowerCase().startsWith(IDENTITY_PREFIX)) headers.delete(name);
  const email = await verifiedAccessEmail(request.headers.get("cf-access-jwt-assertion"), config);
  if (email) {
    headers.set("oai-authenticated-user-email", email);
    headers.set("oai-authenticated-user-id", `cf-access:${email}`);
  }
  return headers;
}
