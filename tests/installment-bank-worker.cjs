const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {Miniflare}=require(require.resolve('miniflare',{paths:[require.resolve('wrangler')]}));
(async()=>{
let mails=0;
const mf=new Miniflare({modulesRoot:path.resolve('dist/server'),modules:['index.js',...fs.readdirSync('dist/server',{recursive:true}).filter(f=>f.endsWith('.js')&&f!=='index.js')].map(f=>({type:'ESModule',path:path.resolve('dist/server',f)})),compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],cf:false,d1Databases:['DB'],r2Buckets:['DOCUMENTS'],bindings:{FTG_ADMIN_EMAILS:'office@example.test',STUDENT_PORTAL_ENABLED:'true',STUDENT_PORTAL_ORIGIN:'https://portal.test',BREVO_API_KEY:'test-only',BREVO_SENDER_EMAIL:'office@example.test'},outboundService:async request=>{assert.equal(new URL(request.url).hostname,'api.brevo.com');const body=await request.json();assert.equal(body.to[0].email,'student@example.test');assert.ok(body.attachment[0].content.length>100);assert.ok(body.textContent.includes('/zugang#'));mails++;return new Response(JSON.stringify({messageId:'test-message'}),{status:201,headers:{'Content-Type':'application/json'}});}});
try{
const db=await mf.getD1Database('DB');
for(const file of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()){
  const sql=fs.readFileSync('drizzle/'+file,'utf8');
  for(const raw of sql.split('--> statement-breakpoint')) { const block=raw.replace(/^\s*--.*$/gm,''); for(const statement of (/CREATE TRIGGER/i.test(block)?[block]:block.split(';')).map(s=>s.trim()).filter(Boolean)) await db.prepare(statement).run(); }
}

const office={'oai-authenticated-user-id':'office-id','oai-authenticated-user-email':'office@example.test'};
async function req(url,method='GET',body,headers=office){return mf.dispatchFetch('https://portal.test'+url,{method,redirect:'manual',headers:{...(method==='GET'?{}:{origin:'https://portal.test','Content-Type':'application/json'}),...headers},...(body?{body:JSON.stringify(body)}:{})});}
await db.prepare("INSERT INTO students(id,student_no,first_name,last_name,data) VALUES('s','MUSTER-1','Max','Muster','{}')").run();
assert.equal((await req('/api/installments','GET',null,{})).status,401);
const now=new Date(),today=now.toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}),date=new Date(today+'T12:00:00Z');date.setUTCMonth(date.getUTCMonth()+1,10);const first=date.toISOString().slice(0,10),id=crypto.randomUUID();
let r=await req('/api/installments','POST',{id,studentId:'s',basis:'vorauszahlung',phase:'waehrend',reference:'Musterleistungen',totalCents:100000,rateCents:25000,firstDueDate:first});assert.equal(r.status,201,await r.clone().text());
let p=(await(await req('/api/installments')).json()).agreements.find(p=>p.id===id);assert(/^Ratenzahlung Max Muster [0-9]{4}$/.test(p.paymentReference));
r=await req('/api/bankbook/import','POST',{rows:[{bookingDate:today,amountCents:25000,purpose:p.paymentReference,counterparty:'Arbeitgeber Muster',sourceRowKey:'worker-test'}],autoAssign:true});assert.equal(r.status,201,await r.clone().text());assert.equal((await r.json()).matchedCount,1);
p=(await(await req('/api/installments')).json()).agreements.find(p=>p.id===id);assert.equal(p.paidCents,25000);assert.equal(p.receipts.length,1);assert(p.receipts[0].bankEntryId);
let bank=(await(await req('/api/bankbook')).json());assert.equal(bank.receipts.length,1);assert.equal(bank.entries[0].status,'zugeordnet');
// Concurrent retries cannot double allocate the same incoming transfer.
r=await req('/api/bankbook','POST',{bookingDate:today,amountCents:25000,purpose:p.paymentReference});const entryId=(await r.json()).entry.id;
const attempts=await Promise.all([req('/api/bankbook','PUT',{id:entryId,agreementId:id}),req('/api/bankbook','PUT',{id:entryId,agreementId:id})]);assert.equal(attempts.filter(r=>r.status===200).length,1);assert.equal(attempts.filter(r=>r.status===409).length,1);
p=(await(await req('/api/installments')).json()).agreements.find(p=>p.id===id);assert.equal(p.paidCents,50000);assert.equal(p.receipts.length,2);
r=await req('/api/installments','PUT',{id,action:'reverse-receipt',receiptId:p.receipts[0].id});assert.equal(r.status,200);p=(await(await req('/api/installments')).json()).agreements.find(p=>p.id===id);assert.equal(p.paidCents,25000);assert.equal(mails,0);assert.equal((await db.prepare('SELECT count(*) n FROM invoices').first()).n,0);

// Real D1 deferral: amounts and other dates preserved; imported payments follow revised due order.
const rate=p.installments.find(r=>r.sequenceNo===2),newDate=new Date(first+'T12:00:00Z');newDate.setUTCMonth(newDate.getUTCMonth()+5,10);
const change={id,action:'defer-rate',rateId:rate.id,revision:rate.revision,newDueDate:newDate.toISOString().slice(0,10),reason:'Im lokalen Test vereinbart',agreedOn:today,confirm:true};
r=await req('/api/installments','PUT',change);assert.equal(r.status,200,await r.clone().text());
p=(await(await req('/api/installments')).json()).agreements.find(p=>p.id===id);assert.equal(p.totalCents,100000);assert.equal(p.paidCents,25000);assert.equal(p.deferrals.length,1);assert.equal(p.installments.find(r=>r.id===rate.id).originalDueDate,rate.dueDate);assert.equal(p.paymentCheckedThrough,'');
assert.equal((await req('/api/installments','PUT',change)).status,409);
r=await req('/api/bankbook/import','POST',{rows:[{bookingDate:today,amountCents:25000,purpose:p.paymentReference,counterparty:'Test',sourceRowKey:'after-deferral'}],autoAssign:true});assert.equal(r.status,201,await r.clone().text());
p=(await(await req('/api/installments')).json()).agreements.find(p=>p.id===id);assert.equal(p.installments.find(r=>r.sequenceNo===3).paidCents,25000);assert.equal(p.installments.find(r=>r.id===rate.id).paidCents,0);assert.equal(mails,0);
console.log('PASS real Worker/D1: additive migrations and triggers; office-only API; exact bank import reference; standalone receipt/date/status; concurrent retry protection; traceable correction; atomic deferral/history and revised bank allocation; no invoice generated and no messages sent.');
}finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1});
