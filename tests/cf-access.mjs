// Prüft die Cloudflare-Access-Anmeldung mit einem selbst erzeugten Testschlüssel.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const src = ts.transpileModule(readFileSync("lib/cf-access.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
const { verifiedAccessEmail, trustedIdentityHeaders } = await import("data:text/javascript," + encodeURIComponent(src));
const domain = "fahrschulteam.cloudflareaccess.com", aud = "test-aud";
const { privateKey, publicKey } = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", publicKey)), kid: "k1" };
globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }));
const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
async function token(payload, kid = "k1") {
  const head = b64({ alg: "RS256", kid }), body = b64(payload);
  const sig = Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, new TextEncoder().encode(`${head}.${body}`))).toString("base64url");
  return `${head}.${body}.${sig}`;
}
const now = Math.floor(Date.now() / 1000), good = { aud: [aud], iss: `https://${domain}`, exp: now + 600, email: "Chef@Test.invalid" };
const cfg = { teamDomain: domain, audience: aud };
assert.equal(await verifiedAccessEmail(await token(good), cfg), "chef@test.invalid");
assert.equal(await verifiedAccessEmail(await token({ ...good, aud: ["andere-app"] }), cfg), null);
assert.equal(await verifiedAccessEmail(await token({ ...good, iss: "https://boese.cloudflareaccess.com" }), cfg), null);
assert.equal(await verifiedAccessEmail(await token({ ...good, exp: now - 3600 }), cfg), null);
assert.equal(await verifiedAccessEmail(await token(good, "fremd"), cfg), null);
const t = await token(good); assert.equal(await verifiedAccessEmail(t.slice(0, -4) + "AAAA", cfg), null);
assert.equal(await verifiedAccessEmail(await token(good), { teamDomain: domain }), null);
const forged = new Request("https://x/api", { headers: { "oai-authenticated-user-email": "chef@test.invalid" } });
assert.equal((await trustedIdentityHeaders(forged, cfg)).get("oai-authenticated-user-email"), null);
const real = new Request("https://x/api", { headers: { "oai-authenticated-user-email": "boese@x", "cf-access-jwt-assertion": await token(good) } });
assert.equal((await trustedIdentityHeaders(real, cfg)).get("oai-authenticated-user-email"), "chef@test.invalid");
console.log("PASS cf-access: gültiger Nachweis, falsche App, falscher Aussteller, abgelaufen, fremder Schlüssel, verfälschte Signatur, fehlende Einstellung, gefälschte Kopfzeile");
