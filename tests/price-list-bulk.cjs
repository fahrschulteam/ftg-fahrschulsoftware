// Sammelzuordnung der Preislisten nach Vertragsdatum
const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict');
const load = (file, deps = {}) => { const out = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText; const exports = {}; new Function('exports', 'require', out)(exports, (name) => deps[name]); return exports; };
const priceChange = load('lib/price-change.ts'), classTraining = load('lib/class-training.ts');
const { planPriceLists } = load('lib/price-list-bulk.ts', { './price-change': priceChange, './class-training': classTraining });
const versions = [{ effectiveFrom: '2025-01-01', source: 'FTG Preisliste' }, { effectiveFrom: '2026-03-01', source: 'FTG Preisliste' }, { effectiveFrom: '2026-03-01', source: 'FTG Preisliste' }];
const st = (id, data, extra = {}) => ({ id, studentNo: id, firstName: 'Max', lastName: id, licenseClass: 'B', status: 'aktiv', data, ...extra });
const { assign, review } = planPriceLists([
  st('vorher', { contractSignedAt: '2026-02-28' }),
  st('nachher', { contractSignedAt: '2026-09-23' }),
  st('beginn', { trainingStart: '2026-04-10' }),
  st('schon', { contractSignedAt: '2026-09-23', classTraining: { B: { priceListEffectiveFrom: '2025-01-01' } } }),
  st('agentur', { contractSignedAt: '2026-09-23', payerType: 'Agentur für Arbeit' }),
  st('ohne', {}),
  st('zufrueh', { contractSignedAt: '2024-05-01' }),
  st('archiv', { contractSignedAt: '2026-09-23' }, { status: 'archiviert' }),
  st('fertig', { contractSignedAt: '2026-09-23', classTraining: { B: { completed: 'yes' } } }),
], versions);
const got = Object.fromEntries(assign.map(a => [a.studentId, a.effectiveFrom]));
assert.deepEqual(got, { vorher: '2025-01-01', nachher: '2026-03-01', beginn: '2026-03-01' });
assert.equal(assign.find(a => a.studentId === 'beginn').referenceSource, 'Ausbildungsbeginn');
assert.deepEqual(review.map(r => r.studentId).sort(), ['agentur', 'ohne', 'zufrueh']);
console.log('price-list-bulk ok');
