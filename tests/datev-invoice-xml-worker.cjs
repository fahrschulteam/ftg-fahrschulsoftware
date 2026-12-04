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
const endpoint='/api/datev/invoice-pdfs',body={id:crypto.randomUUID(),from:'2026-10-01',to:'2026-10-31',invoiceIds:['pdf1'],format:'xml'};
assert.equal((await req(endpoint)).status,401);
let r=await req(endpoint+'?from=2026-10-01&to=2026-10-31','GET',undefined,office),list=await r.json();assert.equal(list.invoices.length,3);assert.ok(list.invoices.every(i=>i.status!=='entwurf'));
assert.equal((await req(endpoint,'POST',{...body,invoiceIds:['pdf2']},office)).status,409);
assert.equal((await req(endpoint,'POST',{...body,invoiceIds:['pdf3']},office)).status,409);assert.equal((await db.prepare('SELECT COUNT(*) n FROM datev_pdf_items').first()).n,0);
r=await req(endpoint,'POST',body,office);assert.equal(r.status,201,await r.clone().text());
assert.equal((await req(endpoint,'POST',body,office)).status,200);
assert.equal((await req(endpoint,'POST',{...body,id:crypto.randomUUID()},office)).status,409);
assert.equal((await req(endpoint,'POST',{...body,invoiceIds:['pdf4']},office)).status,409);
r=await req(endpoint+'?id='+body.id,'GET',undefined,office);assert.equal(r.status,200);const zip=Buffer.from(await r.arrayBuffer());assert.ok(zip.includes(Buffer.from('%PDF')));assert.ok(!zip.includes(Buffer.from('Kontrollliste.csv')));assert.equal((await req(endpoint+'?id='+body.id+'&file=control','GET',undefined,office)).status,200);assert.ok(!zip.includes(Buffer.from('EXTF_')));assert.ok(zip.includes(Buffer.from('document.xml')));assert.ok(zip.includes(Buffer.from('net_total_amount')));fs.mkdirSync('.sites-runtime/xml-validation',{recursive:true});fs.writeFileSync('.sites-runtime/xml-validation/worker-package.zip',zip);
assert.deepEqual(await db.prepare("SELECT * FROM invoices WHERE id='pdf1'").first(),invoiceSnapshot);
const before=await db.prepare("SELECT status,datev_status FROM invoices WHERE id='pdf1'").first();assert.equal(before.status,'offen');assert.equal(before.datev_status,'nicht_bereit');
let invoices=await (await req('/api/invoices','GET',undefined,office)).json();assert.equal(invoices.invoices.find(i=>i.id==='pdf1').pdfExport.status,'exported');
assert.equal((await req(endpoint,'PATCH',{id:body.id,confirmed:false,confirmation:'Noch nicht geprüft'},office)).status,400);
assert.equal((await req(endpoint,'PATCH',{id:body.id,confirmed:true,confirmation:'TEST DATEV geprüft 21.10.2026'},office)).status,200);
invoices=await (await req('/api/invoices','GET',undefined,office)).json();assert.equal(invoices.invoices.find(i=>i.id==='pdf1').pdfExport.status,'confirmed');
const again=Buffer.from(await (await req(endpoint+'?id='+body.id,'GET',undefined,office)).arrayBuffer());assert.deepEqual(zip,again);
const races=await Promise.all([req(endpoint,'POST',{...body,id:crypto.randomUUID(),invoiceIds:['pdf4']},office),req(endpoint,'POST',{...body,id:crypto.randomUUID(),invoiceIds:['pdf4']},office)]);assert.deepEqual(races.map(r=>r.status).sort(),[201,409]);
assert.equal((await db.prepare('SELECT COUNT(*) n FROM datev_pdf_packages').first()).n,2);assert.equal((await db.prepare('SELECT COUNT(*) n FROM datev_pdf_items').first()).n,2);assert.equal((await req('/api/accounting-transfers','POST',{bookingDate:'2026-10-22',amountCents:1000,fromAccount:'1000',toAccount:'1200'},office)).status,403);
assert.equal((await req('/api/datev/export','POST',{},office)).status,403);
console.log('PASS XML+PDF-Belegexport: Migrationen, Bürozugriff, Entwürfe ausgeschlossen, PDF-Fehler ohne Markierung, ZIP mit Original-PDF/Kontrollliste ohne EXTF, Wiederholung, Doppel-/Parallelschutz, Exportmarkierung, explizite Bestätigung, unveränderter Zahlungs-/Buchungsstatus, identischer erneuter Download.');
}finally{await mf.dispose();}
})().catch(error=>{console.error(error);process.exitCode=1});