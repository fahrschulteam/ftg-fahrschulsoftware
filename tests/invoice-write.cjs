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
(async()=>{
 reset();seed('a');const p=await plan('first',['a']),p2=await plan('second',['a']);
 const results=await Promise.allSettled([createInvoicesAtomically([p]),createInvoicesAtomically([p2])]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(scalar('SELECT COUNT(*) n FROM invoices'),1);
 assert.equal(sql.prepare("SELECT invoice_id FROM service_entries WHERE id='a'").get().invoice_id,'first');
 await assert.rejects(createInvoicesAtomically([p2]),InvoiceConflict);
 // One conflict must roll back the WHOLE multi-student run, including free services.
 seed('b','t');const p3=await plan('third',['b'],'t');
 await assert.rejects(createInvoicesAtomically([p3,p2]),InvoiceConflict);assert.equal(scalar('SELECT COUNT(*) n FROM invoices'),1);
 assert.equal(sql.prepare("SELECT status FROM service_entries WHERE id='b'").get().status,'offen');
 // A failure after invoice insertion must leave neither an invoice nor a claim.
 failBatch=true;await assert.rejects(createInvoicesAtomically([p3]));failBatch=false;
 assert.equal(scalar("SELECT COUNT(*) n FROM invoices WHERE id='third'"),0);
 await createInvoicesAtomically([p3]);
 // Changed price after reading is rejected, not billed from a stale snapshot.
 reset();seed('a');const stale=await plan('stale',['a']);sql.exec("UPDATE service_entries SET unit_price_cents=9999 WHERE id='a'");
 await assert.rejects(createInvoicesAtomically([stale]),InvoiceConflict);
 assert.equal(scalar('SELECT COUNT(*) n FROM invoices'),0);
 // Explicit source IDs cannot occur twice in a run, or be claimed by another student.
 reset();seed('a');const duplicate=await plan('dup',['a']);duplicate.entries.push(duplicate.entries[0]);
 await assert.rejects(createInvoicesAtomically([duplicate]),InvoiceConflict);
 const wrong=await plan('wrong',['a'],'other');await assert.rejects(createInvoicesAtomically([wrong]),InvoiceConflict);
 // Existing drafts block even a disjoint second automated run.
 reset();seed('a');seed('b');await createInvoicesAtomically([await plan('first',['a'])]);
 await assert.rejects(createInvoicesAtomically([await plan('second',['b'])]),InvoiceConflict);
 // >100 services still remain below D1's per-statement binding limit.
 reset();for(let n=0;n<130;n++)seed('a'+n);await createInvoicesAtomically([await plan('large',Array.from({length:130},(_,n)=>'a'+n))]);
 assert.equal(scalar("SELECT COUNT(*) n FROM service_entries WHERE invoice_id='large'"),130);
 // Cancel and free services atomically; then rebill, never revive old invoices.
 reset();seed('a');await createInvoicesAtomically([await plan('old',['a'])]);const old=await invoice('old');
 failBatch=true;await assert.rejects(changeInvoiceStatus(old,'storniert'));failBatch=false;
 assert.equal((await invoice('old')).status,'entwurf');assert.equal(sql.prepare("SELECT invoice_id FROM service_entries").get().invoice_id,'old');
 await changeInvoiceStatus(old,'storniert');await createInvoicesAtomically([await plan('new',['a'])]);
 await assert.rejects(changeInvoiceStatus(old,'offen'),InvoiceConflict);
 assert.equal((await statusRoute.PUT(request({status:'offen'},'PUT'),params('old'))).status,409);
 await changeInvoiceStatus(await invoice('old'),'storniert');assert.equal(sql.prepare('SELECT invoice_id FROM service_entries').get().invoice_id,'new');
 // Concurrent cancellation of exported invoice creates only one reversal.
 sql.exec("UPDATE invoices SET status='offen',datev_status='übertragen' WHERE id='new'");const exported=await invoice('new');
 const cancelResults=await Promise.allSettled([changeInvoiceStatus(exported,'storniert'),changeInvoiceStatus(exported,'storniert')]);
 assert.equal(cancelResults.filter(r=>r.status==='fulfilled').length,1);assert.equal(scalar("SELECT COUNT(*) n FROM invoices WHERE related_invoice_id='new'"),1);
 // Actual HTTP routes share the same guard: manual versus automated race.
 reset();seed('a');const body={studentId:'s',serviceEntryIds:['a'],items:[{description:'Testfahrt',quantity:1,unitPriceCents:10000,taxRate:19}]};
 const routeResults=await Promise.all([single.POST(request(body)),run.POST(request({studentIds:['s']}))]);
 assert.equal(routeResults.filter(r=>r.ok).length,1);assert.equal(routeResults.find(r=>!r.ok).status,409);assert.equal(scalar('SELECT COUNT(*) n FROM invoices'),1);
 assert.equal((await single.POST(request(body))).status,409);
 // Run route must also roll back all students on a mid-write failure.
 reset();seed('a');seed('b','t');failBatch=true;assert.equal((await run.POST(request({studentIds:['s','t']}))).status,500);failBatch=false;
 assert.equal(scalar('SELECT COUNT(*) n FROM invoices'),0);assert.equal(scalar("SELECT COUNT(*) n FROM service_entries WHERE status='offen'"),2);
 assert.equal((await run.POST(request({studentIds:['s','t']}))).status,200);assert.equal(scalar('SELECT COUNT(*) n FROM invoices'),2);
 console.log('PASS: concurrent claims, overlapping/manual runs, retries, whole-run rollback, stale prices, duplicate IDs, existing drafts, 130 services, atomic cancellation and no reactivation');
})().catch(e=>{console.error(e);process.exitCode=1});

