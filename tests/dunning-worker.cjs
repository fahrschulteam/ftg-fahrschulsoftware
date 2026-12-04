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
for(const id of ['alice','bob'])await db.prepare("INSERT INTO students(id,student_no,first_name,last_name,email,data) VALUES(?,?,?,?,?,?)").bind(id,id,id,'Test','student@example.test',JSON.stringify({examLanguage:'Englisch',internalNote:'PRIVATE-NOTE'})).run();
await db.prepare("INSERT INTO appointments(id,type,student_id,appointment_date,start_time,end_time,title) VALUES('b-secret','fahrstunde','bob','2026-09-20','08:00','08:45','BOB-SECRET')").run();
const office={'oai-authenticated-user-id':'office-id','oai-authenticated-user-email':'office@example.test'};
async function req(url,method='GET',body,headers={}){return mf.dispatchFetch('https://portal.test'+url,{method,redirect:'manual',headers:{...(method==='GET'?{}:{origin:'https://portal.test','Content-Type':'application/json'}),...headers},...(body?{body:JSON.stringify(body)}:{})});}
const {PDFDocument}=require('pdf-lib');const pdf=await PDFDocument.create();pdf.addPage();const bytes=await pdf.save();const bucket=await mf.getR2Bucket('DOCUMENTS');
for(const [id,status] of [['pdf1','offen'],['pdf2','entwurf'],['pdf3','offen'],['pdf4','offen']]){await db.prepare("INSERT INTO invoices(id,invoice_no,student_id,issue_date,status,gross_amount_cents) VALUES(?,?,'alice','2026-10-21',?,11900)").bind(id,'RE-2026-'+id,status).run();if(id!=='pdf3')await bucket.put(`invoices/${id}-layout-v6.pdf`,bytes);}
await db.prepare("INSERT INTO app_settings(key,value,updated_at) VALUES('invoice_issuer_details',?,'2026-10-22')").bind(JSON.stringify({name:'FTG Test',street:'Testweg 1',city:'49809 Lingen',taxId:'123/456/78901',iban:'DE89370400440532013000'})).run();
for(const id of ['pdf1','pdf2','pdf3','pdf4'])await db.prepare("UPDATE invoices SET recipient='Testperson',recipient_address='Testweg 2\n49809 Lingen',service_date='2026-10-20',due_date='2026-11-04',items=?,net_amount_cents=10000,tax_amount_cents=1900 WHERE id=?").bind(JSON.stringify([{description:'Testleistung',quantity:1,unitPriceCents:10000,taxRate:19}]),id).run();
const decimals=[7226.890756302521,6386.55462184874,12184.873949579833].map((p,i)=>({description:'Brutto-Leistung '+(i+1),quantity:1,unitPriceCents:p,taxRate:19}));
await db.prepare("UPDATE invoices SET items=?,net_amount_cents=25799,tax_amount_cents=4901,gross_amount_cents=30700 WHERE id='pdf1'").bind(JSON.stringify(decimals)).run();
const invoiceSnapshot=await db.prepare("SELECT * FROM invoices WHERE id='pdf1'").first();
const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}),day=n=>new Date(Date.parse(today+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
await db.prepare("UPDATE invoices SET due_date=?,issue_date=? WHERE id='pdf1'").bind(day(-15),day(-30)).run();
const snapshot=await db.prepare("SELECT * FROM invoices WHERE id='pdf1'").first(),endpoint='/api/dunning';
assert.equal((await req(endpoint)).status,401);assert.equal((await req(endpoint,'POST',{action:'check',invoiceId:'pdf1'},{...office,origin:'https://other.test'})).status,403);
let r=await req(endpoint,'GET',undefined,office),j=await r.json();assert.equal(r.status,200);assert(j.rows.find(i=>i.id==='pdf1').attention);
const prepare={action:'prepare',id:crypto.randomUUID(),invoiceId:'pdf1',stage:'reminder',deadline:day(7)};
assert.equal((await req(endpoint,'POST',prepare,office)).status,409);assert.equal((await req(endpoint,'POST',{action:'check',invoiceId:'pdf1'},office)).status,200);
r=await req(endpoint,'POST',prepare,office);assert.equal(r.status,201,await r.clone().text());
j=await (await req(endpoint+'?id='+prepare.id,'GET',undefined,office)).json();assert.equal(j.printAllowed,true);assert.equal(j.letter.snapshot.openCents,30700);assert(j.letter.snapshot.text.includes('307,00'));
assert.equal((await req(endpoint+'?id='+prepare.id)).status,401);assert.equal((await req(endpoint,'POST',{...prepare,id:crypto.randomUUID()},office)).status,409);
const dashboard=await (await req('/api/dashboard','GET',undefined,office)).json();assert(dashboard.owner.attention.some(i=>i.href.includes('ansicht=dunning&invoice=pdf1')));
assert.deepEqual(await db.prepare("SELECT * FROM invoices WHERE id='pdf1'").first(),snapshot);assert.equal(mails,0);
await db.prepare("INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents) VALUES('new-payment','bank','pdf1',100)").run();j=await (await req(endpoint+'?id='+prepare.id,'GET',undefined,office)).json();assert.equal(j.printAllowed,false);
console.log('PASS real Worker dunning: office-only APIs and private letters, same-origin writes, unpaid workflow, immutable invoice, no automatic mail, stale-print block, dashboard deep link, pending duplicate guard.');
}finally{await mf.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1});
