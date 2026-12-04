const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const cache=new Map();function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}

const {financeInvoiceSummary}=load('lib/finance-summary.ts');
const bills=[{status:'entwurf',grossAmountCents:10000},{status:'offen',grossAmountCents:30700,paidCents:0},{status:'teilbezahlt',grossAmountCents:60201,paidCents:30100},{status:'bezahlt',grossAmountCents:20000,paidCents:20000,pdfExport:{status:'confirmed'}},{status:'offen',grossAmountCents:111580,paidCents:0}];
assert.deepEqual(financeInvoiceSummary(bills),{draftCount:1,openCount:3,openCents:172381,unexportedCount:3});
assert.equal(financeInvoiceSummary([{status:'storniert',grossAmountCents:5000},{status:'offen',documentType:'storno',grossAmountCents:-5000},{status:'offen',grossAmountCents:3000,paidCents:5000},{status:'offen',grossAmountCents:3000,openCents:0}]).openCents,0);
assert.equal(financeInvoiceSummary([{status:'bezahlt',grossAmountCents:5000}]).openCount,0);
assert.equal(financeInvoiceSummary([{status:'bezahlt',grossAmountCents:5000,paidCents:1000}]).openCents,4000);
console.log('PASS finance overview: actual residual balances, open invoice count, draft/cancellation/credit exclusions, overpayment, paid-status discrepancy, independent document package status');
