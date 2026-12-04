const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file){const filename=path.resolve(file),m=new Module(filename,module);m.filename=filename;m.paths=module.paths;m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,filename);return m.exports;}
const {placeEntries}=load('components/time-calendar.tsx');
const entry=(id,startTime,endTime)=>({id,startTime,endTime,title:id,onOpen:()=>{}});
const entries=placeEntries([entry('a','08:00','09:30'),entry('b','09:00','10:00'),entry('c','09:30','10:30'),entry('d','10:30','11:00'),entry('outside','23:00','23:30'),entry('none','','')]);
assert.equal(entries.length,4);assert.deepEqual(entries.map(e=>e.lanes),[2,2,2,1]);assert.equal(entries[0].lane,entries[2].lane);assert.notEqual(entries[0].lane,entries[1].lane);
assert.equal(placeEntries([entry('early','06:00','07:30'),entry('late','21:30','23:00')]).length,2);
const {requestBalance}=load('lib/invoice-request-balance.ts');
const totals=requestBalance([{id:'1',status:'offen',grossAmountCents:60000},{id:'2',status:'bezahlt',grossAmountCents:10000},{id:'3',status:'storniert',grossAmountCents:90000},{id:'4',status:'entwurf',grossAmountCents:20000},{id:'5',status:'offen',grossAmountCents:-10000}],[{invoiceId:'1',amountCents:15000}],[{status:'offen',quantity:1,unitPriceCents:10000,taxRate:19},{status:'in_rechnung_gestellt',quantity:1,unitPriceCents:20000,taxRate:0}]);
assert.deepEqual(totals,{invoicedCents:35000,draftCents:20000,unbilledCents:11900,balanceCents:66900});console.log('PASS: chained calendar overlaps, boundary events, payments, credits, paid/cancelled/draft invoices and unbilled amounts');

const {calendarOffsets}=load("components/time-calendar.tsx");
const free=calendarOffsets([]);assert.ok(Math.abs(free[900]-360)<0.01);
const busy=calendarOffsets([entry("lesson","08:00","08:45"),entry("next","08:45","09:30")]);
assert.ok(busy[105]-busy[60]>=95.9);assert.ok(busy[150]-busy[105]>=95.9);
for(let i=1;i<busy.length;i++)assert.ok(busy[i]>busy[i-1]);
console.log("PASS compact free hours and readable back-to-back appointments");
