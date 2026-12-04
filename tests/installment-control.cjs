const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/\bRETURNING\b/i.test(q)){const results=sql.prepare(q).all(...p);return{results,meta:{changes:Number(sql.prepare('SELECT changes() n').get().n)}}}const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const runtimeEnv={DB:db,BREVO_API_KEY:'test-only',BREVO_SENDER_EMAIL:'office@example.test'};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:runtimeEnv}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});



const api=load('app/api/installments/route.ts'),{runInstallmentReminders}=load('lib/installment-reminders.ts');
const {berlinToday,nextTenth,rateSchedule}=load('lib/installment-dates.ts');
const {refreshInstallmentAgreementState}=load('lib/payments.ts');
const today=berlinToday(),first=nextTenth(today),fifteenth=first.slice(0,8)+'15',fourteenth=first.slice(0,8)+'14';
let sends=[];global.fetch=async(url,init)=>{assert(String(url).startsWith('https://api.brevo.com/'));sends.push({url,body:JSON.parse(init.body)});return Response.json({messageId:'test-'+sends.length})};
const create=(extra={})=>({id:crypto.randomUUID(),studentId:'s',basis:'vorauszahlung',phase:'vor',totalCents:150000,depositCents:0,rateCents:50000,firstDueDate:first,reference:'Vorauszahlungen Fahrausbildung',...extra});
const get=async(asOf=today)=>(await(await api.GET(new Request('https://test/api/installments?asOf='+asOf))).json()).agreements;
(async()=>{
 sql.prepare("INSERT INTO students(id,student_no,first_name,last_name,status,data) VALUES('s','TEST-1','Anna','Test','aktiv','{}')").run();
 assert.equal((await api.POST(request(create({reference:''})))).status,400);
 const body=create();let r=await api.POST(request(body));assert.equal(r.status,201);assert.equal((await r.json()).rateCount,3);
 r=await api.POST(request(body));assert.equal(r.status,200);assert.equal(sql.prepare('SELECT count(*) n FROM installment_agreements').get().n,1);
 let p=(await get()).find(p=>p.id===body.id);assert(p.installments.every(r=>r.dueDate.endsWith('-10')));assert.equal(p.phaseLabel,'Vor Ausbildungsbeginn');assert.equal(p.dueCents,0);
 assert.deepEqual(rateSchedule(110000,10000,30000,first).map(r=>r.amountCents),[10000,30000,30000,30000,10000]);
 for(const bad of [{firstDueDate:first.slice(0,8)+'11'},{rateCents:0},{totalCents:1234567,rateCents:1},{firstDueDate:'2026-02-30'}])assert.equal((await api.POST(request(create(bad)))).status,400);
 const receiptId=crypto.randomUUID();r=await api.PUT(request({id:body.id,action:'receipt',receiptId,paymentDate:today,amountCents:10000,reference:'Bank Test-1'},'PUT'));assert.equal(r.status,200);
 await api.PUT(request({id:body.id,action:'receipt',receiptId,paymentDate:today,amountCents:10000,reference:'Bank Test-1'},'PUT'));p=(await get()).find(p=>p.id===body.id);assert.equal(p.paidCents,10000);assert.equal(p.installments[0].paidCents,10000);
 p=(await get(fifteenth)).find(p=>p.id===body.id);assert.equal(p.arrearsCents,40000);
 await api.PUT(request({id:body.id,action:'reminders',enabled:true,signedOn:today,reminderEmail:'payer@example.test',reminderPhone:'+491701234567'},'PUT'));
 assert.equal((await runInstallmentReminders(false,new Date(fourteenth+'T10:00:00Z'))).due,0);
 let result=await runInstallmentReminders(false,new Date(fifteenth+'T10:00:00Z'));assert.equal(result.blocked,1);assert.equal(sends.length,0);
 sql.prepare('UPDATE installment_agreements SET payment_checked_through=? WHERE id=?').run(fifteenth,body.id);
 result=await runInstallmentReminders(true,new Date(fifteenth+'T10:00:00Z'));assert.equal(sends.length,0);assert.equal(result.due,1);
 result=await runInstallmentReminders(false,new Date(fifteenth+'T10:00:00Z'));assert.equal(result.accepted,2);assert.equal(sends.length,2);assert(sends[0].body.textContent.includes('400,00'));
 result=await runInstallmentReminders(false,new Date(fifteenth+'T10:00:00Z'));assert.equal(result.alreadyProcessed,2);assert.equal(sends.length,2);
 // Receipt reversal is visible and revokes the confirmed payment check.
 await api.PUT(request({id:body.id,action:'reverse-receipt',receiptId},'PUT'));p=(await get()).find(p=>p.id===body.id);assert.equal(p.paidCents,0);assert.equal(p.paymentCheckedThrough,'');assert(p.receipts[0].reversedAt);
 await api.PUT(request({id:body.id,action:'pause'},'PUT'));assert.equal((await runInstallmentReminders(false,new Date(fifteenth+'T10:00:00Z'))).due,0);
 // A network timeout is recorded as unclear and never replayed automatically.
 const second=create({phase:'ende'});assert.equal((await api.POST(request(second))).status,201);
 await api.PUT(request({id:second.id,action:'reminders',enabled:true,signedOn:today,reminderEmail:'payer@example.test',reminderPhone:'+491701234567'},'PUT'));sql.prepare('UPDATE installment_agreements SET payment_checked_through=? WHERE id=?').run(fifteenth,second.id);
 global.fetch=async()=>{sends.push('timeout');throw Error('timeout')};await runInstallmentReminders(false,new Date(fifteenth+'T10:00:00Z'));const calls=sends.length;await runInstallmentReminders(false,new Date(fifteenth+'T10:00:00Z'));assert.equal(sends.length,calls);assert.equal(sql.prepare("SELECT COUNT(*) n FROM communication_messages WHERE status='unklar'").get().n,2);
 // Existing invoice installment plan considers only payments after its opening balance.
 sql.prepare("INSERT INTO invoices(id,invoice_no,student_id,recipient,gross_amount_cents,status,issue_date,due_date) VALUES('bill','RE-TEST','s','Anna Test',100000,'teilbezahlt',?,?)").run(today,today);
 sql.prepare("INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents,created_at) VALUES('before','bank-before','bill',20000,?)").run(today);
 const billPlan=create({basis:'rechnung',phase:'waehrend',invoiceIds:['bill'],rateCents:30000});r=await api.POST(request(billPlan));assert.equal(r.status,201);assert.equal((await r.json()).totalCents,80000);
 sql.prepare("INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents,created_at) VALUES('after','bank-after','bill',15000,?)").run(today);
 await refreshInstallmentAgreementState(billPlan.id);p=(await get()).find(p=>p.id===billPlan.id);assert.equal(p.paidCents,15000);assert.equal(p.installments[0].paidCents,15000);assert.equal(p.phaseLabel,'Während der Ausbildung');
 assert.equal((await api.POST(request(create({basis:'rechnung',invoiceIds:['bill']})))).status,409);
 assert.equal((await api.PUT(request({id:billPlan.id,action:'receipt',receiptId:crypto.randomUUID(),paymentDate:today,amountCents:100,reference:'wrong'},'PUT'))).status,400);
 const many=Array.from({length:15},(_,i)=>'many-'+i);for(const id of many)sql.prepare("INSERT INTO invoices(id,invoice_no,student_id,recipient,gross_amount_cents,status,issue_date,due_date) VALUES(?,?, 's','Anna Test',1000,'offen',?,?)").run(id,id,today,today);
 assert.equal((await api.POST(request(create({basis:'rechnung',invoiceIds:many,rateCents:1000})))).status,201);
 const before=(await get()).find(p=>p.id===billPlan.id);
 assert.equal((await api.PUT(request({id:billPlan.id,action:'payer',recipientRole:'eltern',recipientName:'Test Eltern',recipientAddress:'Teststraße 1\n12345 Testort'},'PUT'))).status,200);
 const after=(await get()).find(p=>p.id===billPlan.id);assert.equal(after.recipientRole,'eltern');assert.equal(after.recipient,'Test Eltern');assert.equal(after.totalCents,before.totalCents);assert.equal(after.paidCents,before.paidCents);assert.deepEqual(after.installments,before.installments);assert.equal(after.remindersEnabled,false);assert.equal(after.signedOn,'');assert.equal(after.reminderEmail,'');assert.equal(sql.prepare("SELECT recipient FROM invoices WHERE id='bill'").get().recipient,'Anna Test');
 assert.equal((await api.POST(request(create({recipientRole:'eltern',recipientName:'',recipientAddress:''})))).status,400);
 console.log('PASS installment control: three phases, fixed 10th, final rate, validation, replay protection, partial receipts/reversal, date cutoff, 15th reminders, stale-payment gate, email+SMS, no duplicate or ambiguous retry, pause, invoice opening balance and duplicate-plan guard');
})().catch(e=>{console.error(e);process.exitCode=1});
