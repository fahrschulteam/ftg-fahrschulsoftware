const assert = require('node:assert/strict'), fs = require('node:fs'), ts = require('typescript'), path = require('node:path');
let stored, writes = 0;
const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  const result = {};
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'exports', source)(id => {
    if (id === '../registrations/route') return { POST: async request => {
      stored = await request.json(); writes++;
      return Response.json({ ok: true, id: 'INTERNAL-ID', duplicate: true, referenceNo: 'WEB-TEST' }, { status: 201 });
    }};
    if (id.endsWith('installment-terms-server')) return { readInstallmentTerms: async () => ({ enabled: true, minRateEur: 300 }) };
    return load(path.resolve(path.dirname(file), id + '.ts'));
  }, result);
  cache.set(file, result); return result;
}
const { POST } = load('app/api/public-registration/route.ts');
const request = (body, origin = 'https://ftg.test') => new Request('https://ftg.test/api/public-registration', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) });
const payload = { firstName: 'Test', lastName: 'Test', branch: 'Darme · Hauptstelle', data: { licenseClasses: ['B78'], note: 'Hallo', bindingConsent: true, privacyConsent: true, status: 'accepted', internalNote: 'secret', startCharges: [{grossAmountCents:1}], assignedInstructorIds:['x'] } };
(async () => {
  assert.equal((await POST(request(payload, 'https://evil.test'))).status, 403);
  assert.equal((await POST(request({...payload, branch:'Unbekannt'}))).status, 400);
  assert.equal((await POST(request({...payload, data:{licenseClasses:['ADMIN']}}))).status, 400);
  assert.equal((await POST(request({...payload, data:{licenseClasses:['B'], note:'x'.repeat(33000)}}))).status, 413);
  assert.equal(writes, 0);
  const response = await POST(request(payload));
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), {ok:true, referenceNo:'WEB-TEST'});
  for (const key of ['status','internalNote','startCharges','assignedInstructorIds']) assert.equal(stored.data[key], undefined);
  assert.equal(stored.source, 'Website');
  assert.equal(stored.data.note, 'Hallo');
  const page = fs.readFileSync('app/anmeldung/page.tsx','utf8');
  assert.ok(page.includes('/api/public-registration'));
  assert.ok(!page.includes('Zurück zur Verwaltung'));
  assert.ok(!page.includes('Zum Dashboard'));
  console.log('Public registration: origin, size, classes, branch, data whitelist, minimal receipt and independent navigation passed.');
})().catch(error => { console.error(error); process.exitCode=1; });
