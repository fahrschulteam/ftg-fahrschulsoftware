const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function load(file){const m={exports:{}};new Function('module','exports','require',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m,m.exports,id=>load('lib/'+id.replace('./','')+'.ts'));return m.exports;}
const {contractPrices,contractClasses,contractProfile}=load('lib/contract-prices.ts');
const row = {id:'b',profile:'B',category:'uebungsfahrt',description:'Übungsfahrt',grossAmountCents:7600,taxRate:19,active:true,effectiveFrom:'2025-01-01',sortOrder:1};
assert.deepEqual(contractClasses(['B','BE','B',null,' '], 'A'), ['B','BE']);
assert.deepEqual(contractClasses(undefined,'C1'), ['C1']);
assert.equal(contractProfile('A2'),'A2 / A');
assert.equal(contractProfile('B197'),'B');
const selected = contractPrices([row,{...row,id:'inactive',active:false},{...row,id:'future',effectiveFrom:'2030-01-01'},{...row,id:'other',profile:'BE'},{...row,id:'invalid',grossAmountCents:NaN}], 'B197','2026-09-19');
assert.deepEqual(selected.map(p=>p.id),['b']);
assert.equal(selected[0].grossAmountCents,7600, 'gross catalog price must not receive VAT again');
assert.equal(contractPrices([{...row,grossAmountCents:0}], 'B','2026-09-19')[0].grossAmountCents,0, 'explicit active zero is different from an absent price');
assert.deepEqual(contractPrices([row], 'C','2026-09-19'),[]);
console.log('PASS contract class selection, current active prices, VAT and missing-price semantics');
