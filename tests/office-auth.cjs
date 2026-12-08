// Eigene Büro-Anmeldung: Passwort, Sperre nach Fehlversuchen, Anmelde-Cookie, Zurücksetzen
const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite');
const sqlite = new DatabaseSync(':memory:'); sqlite.exec(fs.readFileSync('drizzle/0077_office_devices.sql', 'utf8'));
const stmt = (sql) => { let args = []; const s = { bind: (...a) => { args = a; return s; }, first: async () => sqlite.prepare(sql).get(...args) ?? null, all: async () => ({ results: sqlite.prepare(sql).all(...args) }), run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }) }; return s; };
const DB = { prepare: stmt, batch: async (list) => { for (const s of list) await s.run(); } };
const env = { DB, FTG_ADMIN_EMAILS: 'chef@fahrschulteam.info, buero@fahrschulteam.info' };
const mails = [];
const load = (file, deps) => { const out = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText; const exports = {}; new Function('exports', 'require', out)(exports, (n) => { if (!(n in deps)) throw Error('dep ' + n); return deps[n]; }); return exports; };
const hashSecret = async (v) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))).toString('hex');
const randomSecret = () => (crypto.randomUUID() + crypto.randomUUID()).replaceAll('-', '');
const mda = { hashSecret, randomSecret };
const devices = load('lib/office-devices.ts', { 'cloudflare:workers': { env }, './mobile-device-auth': mda });
const auth = load('lib/office-auth.ts', { 'cloudflare:workers': { env }, './mobile-device-auth': mda, './office-devices': devices, './brevo-mail': { sendBrevoMail: async (m) => mails.push(m) } });
const req = (cookie) => new Request('https://x.test/', { headers: cookie ? { cookie } : {} });
(async () => {
  assert.match(auth.passwordProblem('kurz'), /mindestens/);
  assert.equal((await auth.login('chef@fahrschulteam.info', 'irgendwas12', 'PC', 'ua')).error, 'E-Mail oder Passwort ist falsch.');
  await auth.setPassword('Chef@Fahrschulteam.info', 'Geheim-Passwort-1');
  const ok = await auth.login(' chef@fahrschulteam.info ', 'Geheim-Passwort-1', 'PC', 'ua'); assert.ok(ok.token);
  assert.equal(await devices.officeDeviceEmail(req(`ftg_office_session=${ok.token}`)), 'chef@fahrschulteam.info');
  assert.equal(await devices.officeDeviceEmail(req('ftg_office_session=' + 'a'.repeat(64))), null);
  for (let i = 0; i < 4; i++) assert.equal((await auth.login('chef@fahrschulteam.info', 'falsch-falsch', 'PC', 'ua')).error, 'E-Mail oder Passwort ist falsch.');
  assert.match((await auth.login('chef@fahrschulteam.info', 'falsch-falsch', 'PC', 'ua')).error, /gesperrt/);
  assert.match((await auth.login('chef@fahrschulteam.info', 'Geheim-Passwort-1', 'PC', 'ua')).error, /Fehlversuche/);
  await auth.requestPasswordReset('fremd@example.com', 'https://x.test'); assert.equal(mails.length, 0);
  await auth.requestPasswordReset('buero@fahrschulteam.info', 'https://x.test'); assert.equal(mails.length, 1);
  const link = mails[0].text.match(/token=([a-f0-9]{64})/)[1];
  assert.match((await auth.resetPassword(link, 'kurz', 'Handy', 'ua')).error, /mindestens/);
  const r = await auth.resetPassword(link, 'Neues-Passwort-22', 'Handy', 'ua'); assert.ok(r.token);
  assert.match((await auth.resetPassword(link, 'Neues-Passwort-22', 'Handy', 'ua')).error, /abgelaufen|benutzt/);
  assert.ok((await auth.login('buero@fahrschulteam.info', 'Neues-Passwort-22', 'PC', 'ua')).token);
  env.FTG_ADMIN_EMAILS = 'buero@fahrschulteam.info';
  assert.equal(await devices.officeDeviceEmail(req(`ftg_office_session=${ok.token}`)), null); // aus der Liste gestrichen → kein Zugang
  await devices.removeOfficeDeviceByToken(r.token);
  assert.equal(await devices.officeDeviceEmail(req(`ftg_office_session=${r.token}`)), null);
  console.log('office-auth ok');
})().catch(e => { console.error(e); process.exit(1); });
