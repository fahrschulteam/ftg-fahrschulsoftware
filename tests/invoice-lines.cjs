const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const exportsObject = {};
new Function('exports', ts.transpileModule(fs.readFileSync('lib/invoice-lines.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(exportsObject);
const lines = [
  { description: 'Übungsfahrt Klasse B', quantity: 1, unitPriceCents: 1, taxRate: 19 },
  { description: 'Übungsfahrt  Klasse B', quantity: 1, unitPriceCents: 1, taxRate: 19 },
  { description: 'Übungsfahrt Klasse B', quantity: 1, unitPriceCents: 6500, taxRate: 19 },
  { description: 'Überlandfahrt Klasse B', quantity: 2, unitPriceCents: 7000, taxRate: 19 },
  { description: 'Überlandfahrt Klasse B', quantity: 1, unitPriceCents: 7000, taxRate: 19 },
  { description: 'Lehrmaterial', quantity: 1, unitPriceCents: 1000, taxRate: 7 },
];
const grouped = exportsObject.groupInvoiceLines(lines);
assert.equal(grouped.length, 4);
// Feste Reihenfolge: Lehrmaterial vor Übungsfahrt vor Überlandfahrt.
assert.deepEqual(grouped.map(item => item.quantity), [1, 2, 1, 3]);
assert.equal(grouped[1].taxCents, 0, 'must preserve tax rounding per original line');
assert.equal(grouped[3].grossCents, 3 * 8330);
assert.equal(grouped.reduce((sum, item) => sum + item.netCents, 0), lines.reduce((sum, item) => sum + Math.round(item.quantity * item.unitPriceCents), 0));
assert.equal(grouped.reduce((sum, item) => sum + item.taxCents, 0), lines.reduce((sum, item) => sum + Math.round(item.quantity * item.unitPriceCents * item.taxRate / 100), 0));
console.log('Invoice grouping preserves counts, prices and tax totals.');
