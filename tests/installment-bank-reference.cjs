const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/\bRETURNING\b/i.test(q)){const results=sql.prepare(q).all(...p);return{results,meta:{changes:Number(sql.prepare('SELECT changes() n').get().n)}}}const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const runtimeEnv={DB:db,BREVO_API_KEY:'test-only',BREVO_SENDER_EMAIL:'office@example.test'};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:runtimeEnv}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});




// Upgrade an existing agreement without changing contractual data or receipts.
{
 const beforeDb=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')&&f<'0065').sort())beforeDb.exec(fs.readFileSync('drizzle/'+f,'utf8'));
 beforeDb.exec("INSERT INTO students(id,student_no,first_name,last_name,data) VALUES('s','OLD','Kati','Gels','{}'); INSERT INTO installment_agreements(id,student_id,invoice_id,basis,total_cents,rate_cents,first_due_date,monthly_day,rate_count) VALUES('old-plan','s','','vorauszahlung',200000,25000,'2026-11-10',10,8);");
 const snapshot=beforeDb.prepare('SELECT * FROM installment_agreements').get();beforeDb.exec(fs.readFileSync('drizzle/0065_opposite_wraith.sql','utf8'));const after=beforeDb.prepare('SELECT * FROM installment_agreements').get();assert.equal(after.payment_reference,'Ratenzahlung Kati Gels 0001');delete after.payment_reference;assert.deepEqual(after,snapshot);beforeDb.close();
}
const api=load('app/api/installments/route.ts'),bank=load('app/api/bankbook/route.ts'),imp=load('app/api/bankbook/import/route.ts'),ref=load('lib/installment-reference.ts'),{nextTenth,berlinToday}=load('lib/installment-dates.ts'),today=berlinToday();
const make=()=>({id:crypto.randomUUID(),studentId:'s',basis:'vorauszahlung',phase:'waehrend',totalCents:100000,depositCents:0,rateCents:25000,firstDueDate:nextTenth(today),reference:'Testleistungen'});
const bankRow=(key,purpose,amount=25000)=>({sourceRowKey:key,bookingDate:today,amountCents:amount,counterparty:'Andere Person GmbH',purpose});
async function importOne(row,autoAssign=true){const r=await imp.POST(request({rows:[row],autoAssign}));assert.equal(r.status,201,await r.clone().text());return r.json();}
async function plan(id){return (await (await api.GET()).json()).agreements.find(p=>p.id===id);}
const count=()=>sql.prepare("SELECT count(*) n FROM installment_receipts WHERE reversed_at='' AND bank_entry_id<>''").get().n;
(async()=>{
 sql.exec("INSERT INTO students(id,student_no,first_name,last_name,status,data) VALUES('s','TEST-1','Anna','Test','aktiv','{}'); INSERT INTO invoices(id,invoice_no,student_id,recipient,gross_amount_cents,status,issue_date,due_date) VALUES('unrelated','RE-UNRELATED','s','Anna Test',100000,'offen','2026-01-01','2026-02-01');");
 const originalInvoice=sql.prepare("SELECT * FROM invoices WHERE id='unrelated'").get();
 const a=make(),b=make();for(const p of [a,b])assert.equal((await api.POST(request(p))).status,201);a.paymentReference=(await plan(a.id)).paymentReference;b.paymentReference=(await plan(b.id)).paymentReference;const code=ref.installmentPaymentReference(a);assert.equal(code,'Ratenzahlung Anna Test 0001');assert.equal(b.paymentReference,'Ratenzahlung Anna Test 0002');assert.equal(ref.installmentReferenceMatch(ref.legacyInstallmentReference(a.id),[a,b]).plan.id,a.id);assert.equal(ref.installmentReferenceMatch('RATENZAHLUNG Anna   Test 0001',[a,b]).plan.id,a.id);assert.equal(ref.installmentReferenceMatch('Ratenzahlung Andere Person 0001',[a,b]).plan,null);assert.equal(ref.installmentReferenceMatch('Ratenzahlung Anna Test 00011',[a,b]).plan,null);assert.equal(ref.installmentReferenceMatch('Ratenzahlung Anna Test 0001 '+ref.legacyInstallmentReference(b.id),[a,b]).plan,null);assert.throws(()=>sql.prepare("UPDATE installment_agreements SET payment_reference='changed' WHERE id=?").run(a.id));
 assert.equal((await plan(a.id)).paymentReference,code);sql.prepare("UPDATE students SET first_name='Annabelle' WHERE id='s'").run();assert.equal((await plan(a.id)).paymentReference,code);assert.equal(ref.installmentReferenceMatch('Rate '+code.toLowerCase()+'.',[a,b]).plan.id,a.id);
 assert.equal(ref.installmentReferenceMatch(code+'X',[a,b]).plan,null);assert.equal(ref.installmentReferenceMatch(code+'-X',[a,b]).plan,null);assert.equal(ref.installmentReferenceMatch(code+' '+ref.installmentPaymentReference(b),[a,b]).plan,null);
 // No auto allocation without explicit opt-in; manual supports standalone plans.
 let row=bankRow('optout',code),j=await importOne(row,false);assert.equal(j.matchedCount,0);assert.equal(count(),0);
 const entry=sql.prepare("SELECT * FROM bank_entries WHERE purpose=?").get(code);assert(entry.match_note.includes('Ratenreferenz erkannt'));
 let r=await bank.PUT(request({id:entry.id,agreementId:a.id},'PUT'));assert.equal(r.status,200,await r.clone().text());assert.equal((await plan(a.id)).paidCents,25000);assert.equal(count(),1);
 // Exact reference wins even if payer differs and a conflicting invoice number is included.
 row=bankRow('thirdparty','Überweisung '+code+' RE-UNRELATED');j=await importOne(row);assert.equal(j.matchedCount,1);assert.equal((await plan(a.id)).paidCents,50000);assert.equal((await importOne(row)).duplicateCount,1);assert.equal(count(),2);
 // Ambiguous, unknown or extended tokens block invoice fallback.
 for(const [key,purpose] of [['ambiguous',code+' '+ref.installmentPaymentReference(b)],['unknown','FTG-RATE-NOTFOUND'],['suffix',code+'X']]){j=await importOne(bankRow(key,purpose+' RE-UNRELATED'));assert.equal(j.matchedCount,0);}assert.equal(count(),2);
 // Partial bank use: only remaining agreement amount is consumed.
 j=await importOne(bankRow('over',code,80000));assert.equal(j.matchedCount,1);assert.equal((await plan(a.id)).paidCents,100000);let over=sql.prepare("SELECT * FROM bank_entries WHERE amount_cents=80000").get();assert.equal(over.status,'teilzugeordnet');let g=await (await bank.GET()).json();assert.equal(g.receipts.filter(r=>r.bankEntryId===over.id).reduce((n,r)=>n+r.amountCents,0),50000);
 r=await bank.PUT(request({id:over.id,agreementId:a.id},'PUT'));assert.equal(r.status,409);
 // Bank balance is shared with invoice assignment; no double use.
 r=await bank.PUT(request({id:over.id,invoiceId:'unrelated'},'PUT'));assert.equal(r.status,200);assert.equal((await r.json()).allocationCents,30000);
 r=await bank.PUT(request({id:over.id,action:'unassign'},'PUT'));assert.equal(r.status,409);
 // Linked receipt reversal retained as evidence, releases exactly its bank amount, respects DATEV lock.
 let receipt=sql.prepare("SELECT * FROM installment_receipts WHERE bank_entry_id=? AND reversed_at=''").get(entry.id);
 sql.prepare("UPDATE bank_entries SET datev_status='vorbereitet' WHERE id=?").run(entry.id);r=await api.PUT(request({id:a.id,action:'reverse-receipt',receiptId:receipt.id},'PUT'));assert.equal(r.status,409);assert.equal((await plan(a.id)).paidCents,100000);
 sql.prepare("UPDATE bank_entries SET datev_status='nicht_exportiert' WHERE id=?").run(entry.id);r=await api.PUT(request({id:a.id,action:'reverse-receipt',receiptId:receipt.id},'PUT'));assert.equal(r.status,200);assert.equal((await plan(a.id)).paidCents,75000);assert.equal(sql.prepare('SELECT status FROM bank_entries WHERE id=?').get(entry.id).status,'offen');assert(sql.prepare('SELECT reversed_at FROM installment_receipts WHERE id=?').get(receipt.id).reversed_at);
 r=await bank.PUT(request({id:entry.id,agreementId:b.id},'PUT'));assert.equal(r.status,200);assert.equal((await plan(b.id)).paidCents,25000);
 // Paused plans can receive money without enabling reminders; ended plans cannot auto match.
 await api.PUT(request({id:b.id,action:'pause'},'PUT'));j=await importOne(bankRow('paused',ref.installmentPaymentReference(b)));assert.equal(j.matchedCount,1);assert.equal((await plan(b.id)).status,'pausiert');
 await api.PUT(request({id:b.id,action:'cancel'},'PUT'));j=await importOne(bankRow('ended',ref.installmentPaymentReference(b)+' RE-UNRELATED'));assert.equal(j.matchedCount,0);
 // Inject failure after receipt insert: transactional batch leaves no partial receipt.
 const c=make();await api.POST(request(c));const extra=await bank.POST(request({bookingDate:today,amountCents:20000,purpose:ref.installmentPaymentReference(c.id)}));const extraId=(await extra.json()).entry.id;const before=count();failBatch=true;r=await bank.PUT(request({id:extraId,agreementId:c.id},'PUT'));failBatch=false;assert.equal(r.status,409);assert.equal(count(),before);assert.equal((await plan(c.id)).paidCents,0);
 // Database-level capacity guard protects against stale concurrent or alternate writes.
 const used=sql.prepare("SELECT bank_entry_id FROM installment_receipts WHERE reversed_at='' LIMIT 1").get().bank_entry_id;
 assert.throws(()=>sql.prepare("INSERT INTO installment_receipts(id,bank_entry_id,agreement_id,payment_date,amount_cents,reference) VALUES('overflow',?,?,?,999999,'Test')").run(used,c.id,today));
 // Reference to an invoice plan changes payment state only, no invoice amounts/content.
 const invoiceBefore=sql.prepare("SELECT * FROM invoices WHERE id='unrelated'").get(),iv=make();iv.basis='rechnung';iv.invoiceIds=['unrelated'];await api.POST(request(iv));j=await importOne(bankRow('invoiceplan',ref.installmentPaymentReference(iv.id),10000));assert.equal(j.matchedCount,1);assert.equal((await plan(iv.id)).paidCents,10000);
 const invoiceAfter=sql.prepare("SELECT * FROM invoices WHERE id='unrelated'").get();for(const field of ['gross_amount_cents','net_amount_cents','tax_amount_cents','invoice_no','items','recipient','student_id'])assert.equal(invoiceAfter[field],originalInvoice[field]);
 console.log('PASS installment bank reference: stable print/API reference; exact third-party recognition; opt-in only; no ambiguous/unknown fallback; standalone and invoice plans; duplicate import; overpayment remainder; shared bank balance; locked/reversible traceable receipt; paused/ended plans; atomic rollback and DB capacity guard; immutable invoice amounts/content.');
})().catch(e=>{console.error(e);process.exitCode=1});
