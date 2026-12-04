const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false,beforeBatch=null;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/\bRETURNING\b/i.test(q)){const results=sql.prepare(q).all(...p);return{results,meta:{changes:Number(sql.prepare('SELECT changes() n').get().n)}}}const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(beforeBatch){const f=beforeBatch;beforeBatch=null;f()}if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const runtimeEnv={DB:db,BREVO_API_KEY:'test-only',BREVO_SENDER_EMAIL:'office@example.test'};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:runtimeEnv}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});




const api=load('app/api/installments/route.ts'),{allocateRates,berlinToday,nextTenth}=load('lib/installment-dates.ts'),{runInstallmentReminders}=load('lib/installment-reminders.ts'),{refreshInstallmentAgreementState}=load('lib/payments.ts');
const today=berlinToday(),first=nextTenth(),month=(d,n)=>{const x=new Date(d+'T12:00:00Z');return new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+n,10,12)).toISOString().slice(0,10)};
const get=async(asOf=today)=>(await(await api.GET(new Request('https://test/api?asOf='+asOf))).json()).agreements;
const create=async(extra={})=>{const id=crypto.randomUUID();assert.equal((await api.POST(request({id,studentId:'s',basis:'vorauszahlung',phase:'vor',totalCents:30000,depositCents:0,rateCents:10000,firstDueDate:first,reference:'Fahrausbildung',...extra}))).status,201);return (await get()).find(p=>p.id===id)};
const shift=(p,r,extra={})=>api.PUT(request({id:p.id,action:'defer-rate',rateId:r.id,revision:r.revision,newDueDate:month(r.dueDate,3),reason:'Mit Zahlungspflichtigem vereinbart',agreedOn:today,confirm:true,...extra},'PUT'));
(async()=>{
 sql.exec("INSERT INTO students(id,student_no,first_name,last_name,status,data) VALUES('s','TEST','Anna','Test','aktiv','{}')");
 const p=await create(),r=p.installments[0],other=p.installments.slice(1).map(x=>[x.id,x.dueDate,x.amountCents]);
 const before=sql.prepare('SELECT total_cents,rate_cents FROM installment_agreements WHERE id=?').get(p.id);
 for(const extra of [{confirm:false},{reason:''},{newDueDate:first},{newDueDate:first.slice(0,8)+'11'},{newDueDate:'2026-02-30'},{agreedOn:month(first,5)},{revision:44}])assert.equal((await shift(p,r,extra)).status,409);
 assert.equal((await shift(p,r)).status,200);let changed=(await get()).find(x=>x.id===p.id),rr=changed.installments.find(x=>x.id===r.id);
 assert.equal(rr.originalDueDate,r.dueDate);assert.equal(rr.dueDate,month(first,3));assert.equal(rr.revision,1);assert.equal(changed.deferrals.length,1);assert.equal(changed.deferrals[0].reason,'Mit Zahlungspflichtigem vereinbart');assert.equal(changed.paidCents,0);
 assert.deepEqual(sql.prepare('SELECT total_cents,rate_cents FROM installment_agreements WHERE id=?').get(p.id),before);assert.deepEqual(changed.installments.filter(x=>x.id!==r.id).map(x=>[x.id,x.dueDate,x.amountCents]),other);
 assert.equal((await shift(p,r)).status,409);assert.equal(sql.prepare('SELECT COUNT(*) n FROM installment_deferrals').get().n,1);
 assert.throws(()=>sql.exec('DELETE FROM installment_deferrals'));assert.throws(()=>sql.exec("UPDATE installment_deferrals SET reason='x'"));
 const dated=(await get(month(first,1))).find(x=>x.id===p.id);assert.equal(dated.arrearsCents,10000);
 // Cash continues to pay earliest currently due installments, not the shifted sequence.
 await api.PUT(request({id:p.id,action:'receipt',receiptId:crypto.randomUUID(),paymentDate:today,amountCents:10000,reference:'Bank 1'},'PUT'));
 changed=(await get()).find(x=>x.id===p.id);assert.equal(changed.installments.find(x=>x.sequenceNo===2).paidCents,10000);assert.equal(changed.installments.find(x=>x.id===r.id).paidCents,0);
 assert.equal((await shift(changed,changed.installments.find(x=>x.sequenceNo===2))).status,409);
 // Partial rate not shiftable.
 await api.PUT(request({id:p.id,action:'receipt',receiptId:crypto.randomUUID(),paymentDate:today,amountCents:5000,reference:'Bank 2'},'PUT'));
 changed=(await get()).find(x=>x.id===p.id);assert.equal((await shift(changed,changed.installments.find(x=>x.sequenceNo===3))).status,409);
 // Repeat deferral preserves original date; paused plan remains paused.
 await api.PUT(request({id:p.id,action:'pause'},'PUT'));changed=(await get()).find(x=>x.id===p.id);assert.equal((await shift(changed,changed.installments.find(x=>x.id===r.id))).status,200);
 changed=(await get()).find(x=>x.id===p.id);assert.equal(changed.status,'pausiert');assert.equal(changed.installments.find(x=>x.id===r.id).originalDueDate,first);assert.equal(changed.deferrals.length,2);
 // Stale payment, in-flight dispatch and batch failure cannot leave half a change.
 const q=await create(),qRate=q.installments[0];
 beforeBatch=()=>sql.prepare("INSERT INTO installment_receipts(id,agreement_id,payment_date,amount_cents,reference,created_at) VALUES('race',?,?,100,'race',?)").run(q.id,today,today);
 assert.equal((await shift(q,qRate)).status,409);assert.equal((await get()).find(x=>x.id===q.id).deferrals.length,0);
 const z=await create(),zRate=z.installments[0];
 sql.prepare("INSERT INTO app_settings(key,value,updated_at) VALUES(?, '{\"status\":\"sending\"}',?)").run('rate-reminder:'+zRate.id+':email',today);
 assert.equal((await shift(z,zRate)).status,409);sql.prepare('DELETE FROM app_settings WHERE key=?').run('rate-reminder:'+zRate.id+':email');
 failBatch=true;assert.equal((await shift(z,zRate)).status,409);failBatch=false;assert.equal((await get()).find(x=>x.id===z.id).deferrals.length,0);assert.equal((await get()).find(x=>x.id===z.id).installments[0].dueDate,first);
 // Existing-invoice plan: opening balance and invoice amount are untouched.
 sql.prepare("INSERT INTO invoices(id,invoice_no,student_id,recipient,gross_amount_cents,status,issue_date,due_date) VALUES('bill','RE-TEST','s','Anna',50000,'teilbezahlt',?,?)").run(today,today);
 sql.prepare("INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents,created_at) VALUES('old','b','bill',20000,?)").run(today);
 const bill=await create({basis:'rechnung',invoiceIds:['bill'],rateCents:10000});assert.equal(bill.totalCents,30000);assert.equal((await shift(bill,bill.installments[0])).status,200);assert.equal(sql.prepare("SELECT gross_amount_cents FROM invoices WHERE id='bill'").get().gross_amount_cents,50000);
 // New reminder windows, old claims preserved, no send before five days after new date.
 const single=await create({totalCents:10000});const sr=single.installments[0];assert.equal((await shift(single,sr)).status,200);
 const later=month(first,3),at=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000);
 await api.PUT(request({id:single.id,action:'reminders',enabled:true,signedOn:today,reminderEmail:'a@example.test',reminderPhone:'01701234567'},'PUT'));
 let sent=0;global.fetch=async()=>{sent++;return Response.json({messageId:'fake-'+sent})};
 assert.equal((await runInstallmentReminders(true,at(first,5),single.id)).due,0);assert.equal((await runInstallmentReminders(true,at(later,4),single.id)).due,0);
 sql.prepare('UPDATE installment_agreements SET payment_checked_through=? WHERE id=?').run(at(later,5).toISOString().slice(0,10),single.id);
 sql.prepare("INSERT INTO app_settings(key,value,updated_at) VALUES(?, '{\"status\":\"versendet\"}',?)").run('rate-reminder:'+sr.id+':email',today);
 assert.equal((await runInstallmentReminders(false,at(later,5),single.id)).accepted,2);assert.equal(sent,2);await runInstallmentReminders(false,at(later,5),single.id);assert.equal(sent,2);
 console.log('PASS deferral: validation, dates, unchanged amounts/other dates, chronological payments, paid/partial protection, immutable history, stale revision/payment, in-flight send guard, atomic rollback, pause, invoice balance, revised reminder windows and duplicate prevention');
})().catch(e=>{console.error(e);process.exitCode=1});
