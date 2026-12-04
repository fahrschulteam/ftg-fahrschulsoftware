const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/\bRETURNING\b/i.test(q)){const results=sql.prepare(q).all(...p);return{results,meta:{changes:Number(sql.prepare('SELECT changes() n').get().n)}}}const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});

const {createInvoicesAtomically,changeInvoiceStatus,InvoiceConflict}=load('lib/invoice-write.ts');
const {getDb}=load('db/index.ts'),schema=load('db/schema.ts');
const single=load('app/api/invoices/route.ts'),run=load('app/api/invoice-run/route.ts'),statusRoute=load('app/api/invoices/[id]/route.ts');
const scalar=q=>sql.prepare(q).get().n;
function reset(){sql.exec('DELETE FROM invoices; DELETE FROM service_entries; DELETE FROM students; DELETE FROM app_settings;');failBatch=false;}
function seed(id,student='s'){
 sql.prepare("INSERT OR IGNORE INTO students(id,student_no,first_name,last_name,status,branch,data) VALUES(?,?, 'Test','Person','aktiv','Darme','{}')").run(student,student);
 sql.prepare("INSERT INTO service_entries(id,student_id,kind,description,service_date,quantity,unit_price_cents,tax_rate,status) VALUES(?,?,'uebungsfahrt','Testfahrt','2020-01-01',1,10000,19,'offen')").run(id,student);
}
async function plan(id,entryIds,student='s',block=true){
 const entries=(await getDb().select().from(schema.serviceEntries)).filter(e=>entryIds.includes(e.id));
 return {entries,blockExistingDraft:block,invoice:{id,invoiceNo:id,studentId:student,items:JSON.stringify(entries.map(e=>({description:e.description,quantity:e.quantity,unitPriceCents:e.unitPriceCents,taxRate:e.taxRate}))),grossAmountCents:11900,netAmountCents:10000,taxAmountCents:1900,createdAt:'2026-09-22',updatedAt:'2026-09-22'}};
}
async function invoice(id){return(await getDb().select().from(schema.invoices)).find(i=>i.id===id)}

const cashRoute=load('app/api/cashbook/[id]/reverse/route.ts');
function cash(){sql.prepare("INSERT INTO cash_entries(id,entry_no,entry_date,kind,amount_cents,description,note) VALUES('c',1,'2026-09-22','einnahme',50000,'Test',?)").run(JSON.stringify({customerId:'s',customer:'Test Person'}));sql.prepare("INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents) VALUES('old','cash:c','prior',19900)").run();}
(async()=>{
 reset();seed('a');seed('b');cash();
 let a=await plan('new',['a'],'s',false);a.invoice.grossAmountCents=50000;
 let b=await plan('other',['b'],'s',false);b.invoice.grossAmountCents=50000;
 await createInvoicesAtomically([a,b]);
 await Promise.all([changeInvoiceStatus(await invoice('new'),'offen'),changeInvoiceStatus(await invoice('other'),'offen')]);
 assert.equal(scalar("SELECT SUM(amount_cents) n FROM payment_allocations WHERE id LIKE 'credit:%'"),30100);
 assert.equal((await invoice('new')).status,'teilbezahlt');assert.equal((await invoice('other')).status,'offen');
 const list=await (await single.GET()).json();assert.equal(list.invoices.find(i=>i.id==='new').openCents,19900);assert.equal(list.invoices.find(i=>i.id==='new').creditAppliedCents,30100);
 await changeInvoiceStatus(await invoice('new'),'storniert');assert.equal(scalar("SELECT SUM(amount_cents) n FROM payment_allocations WHERE bank_entry_id='cash:c'"),19900);
 await changeInvoiceStatus(await invoice('new'),'storniert');assert.equal(scalar("SELECT SUM(amount_cents) n FROM payment_allocations WHERE bank_entry_id='cash:c'"),19900);
 const reversal=await cashRoute.POST(request({reason:'Test Fehlbuchung',date:'2026-09-22',confirmed:true}),params('c'));assert.equal(reversal.status,200);assert.equal(scalar("SELECT SUM(amount_cents) n FROM payment_allocations"),0);
 sql.exec('DELETE FROM payment_allocations;DELETE FROM cash_entries');reset();seed('a');cash();a=await plan('rollback',['a']);await createInvoicesAtomically([a]);failBatch=true;await assert.rejects(changeInvoiceStatus(await invoice('rollback'),'offen'));failBatch=false;assert.equal((await invoice('rollback')).status,'entwurf');assert.equal(scalar("SELECT COUNT(*) n FROM payment_allocations WHERE id LIKE 'credit:%'"),0);
 await changeInvoiceStatus(await invoice('rollback'),'offen');assert.equal((await invoice('rollback')).status,'bezahlt');assert.equal(scalar("SELECT SUM(amount_cents) n FROM payment_allocations WHERE id LIKE 'credit:%'"),11900);
 // Amount-only run: 500 minus 301 = 199 is below 200, but above 190.
 sql.exec('DELETE FROM payment_allocations;DELETE FROM cash_entries');reset();seed('a');cash();sql.exec("UPDATE service_entries SET unit_price_cents=50000,tax_rate=0");
 const settings={periodEnabled:false,amountEnabled:true,minimumGrossCents:20000};
 let r=await run.PUT(request(settings,'PUT'));assert.equal((await r.json()).candidates.length,0);
 r=await run.PUT(request({...settings,minimumGrossCents:19000},'PUT'));let result=await r.json();assert.equal(result.candidates.length,1);assert.equal(result.candidates[0].remainingCents,19900);
 const {requestBalance}=load('lib/invoice-request-balance.ts');assert.equal(requestBalance([],[],[{status:'offen',quantity:1,unitPriceCents:50000,taxRate:0}],30100).balanceCents,19900);
 console.log('PASS credit allocation: concurrent release, 500/301/199, invoice display, cancellation release, payment reversal, rollback, full payment, net threshold');
})().catch(e=>{console.error(e);process.exitCode=1});
