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
for(const p of ['/api/students','/api/invoices','/api/appointments','/api/documents'])assert.equal((await req(p)).status,401,p);
assert.equal((await req('/anmeldung')).status,200);
for (const p of ['/','/auswertungen','/preisliste','/einstellungen/testdaten']) assert.ok([302,307].includes((await req(p)).status),p);
for (const p of ['/api/registrations','/api/public-registration']) assert.equal((await req(p)).status,401,p);
assert.equal((await req('/api/registrations','POST',{})).status,401);
assert.equal((await req('/api/public-registration','POST',{}, {origin:'https://evil.test'})).status,403);
const application={firstName:'alice',lastName:'Test',birthDate:'1990-01-01',email:'student@example.test',branch:'Darme · Hauptstelle',data:{licenseClasses:['B78'],bindingConsent:true,privacyConsent:true,street:'Testweg',houseNo:'1',postalCode:'49809',city:'Lingen',birthPlace:'Lingen',nationality:'deutsch',examLanguage:'Deutsch',trainingType:'ersterwerb',trainingStart:'2026-11-01',transmission:'Automatik',existingLicense:'keine',learningAppScope:'Klasse B',payerType:'selbstzahler',paymentModel:'Rechnung',invoiceDelivery:'E-Mail',billingEmail:'student@example.test',internalNote:'MUST-NOT-STORE',startCharges:[{grossAmountCents:1}]}};
const submitted=await req('/api/public-registration','POST',application);assert.equal(submitted.status,201,await submitted.clone().text());const receipt=await submitted.json();assert.deepEqual(Object.keys(receipt).sort(),['ok','referenceNo']);assert.ok(receipt.referenceNo.startsWith('WEB-'));
const registration=await db.prepare('SELECT data,status FROM registrations WHERE reference_no=?').bind(receipt.referenceNo).first();assert.equal(registration.status,'neu');assert.equal(JSON.parse(registration.data).internalNote,undefined);assert.equal(JSON.parse(registration.data).startCharges,undefined);
assert.equal((await req('/api/students','GET',undefined,{'oai-authenticated-user-id':'stranger','oai-authenticated-user-email':'stranger@example.test'})).status,401);
assert.equal((await req('/api/students','GET',undefined,office)).status,200);
assert.equal((await req('/api/portal/me')).status,401);
assert.equal((await req('/api/portal/redeem','POST',{token:'x'},{origin:'https://evil.test'})).status,403);
const shareResponse=await req('/api/students/alice/invitations','POST',{channel:'whatsapp'},office);assert.equal(shareResponse.status,200,await shareResponse.clone().text());const share=await shareResponse.json();assert.ok(share.qr.startsWith('data:image/png;base64,'));
const token=new URL(share.url).hash.slice(1);
const redeemed=await req('/api/portal/redeem','POST',{token});assert.equal(redeemed.status,200,await redeemed.clone().text());const cookie=redeemed.headers.get('set-cookie');assert.ok(cookie.includes('HttpOnly'));assert.ok(cookie.includes('Secure'));assert.ok(cookie.includes('SameSite=Lax'));
const auth={cookie:cookie.split(';')[0]};
assert.equal((await req('/api/portal/redeem','POST',{token})).status,410);
const me=await req('/api/portal/me?preview=bob','GET',undefined,auth);assert.equal(me.status,200);const data=await me.json();assert.equal(data.student.id,'alice');assert.equal(data.student.data.internalNote,undefined);assert.equal(data.appointments.length,0);
assert.equal((await req('/api/students/bob','GET',undefined,auth)).status,401);
const stored=await db.prepare('SELECT token_hash FROM portal_invitations WHERE student_id=?').bind('alice').first();assert.notEqual(stored.token_hash,token);
assert.equal((await req('/api/students/alice/invitations','DELETE',undefined,office)).status,200);
assert.equal((await req('/api/portal/me','GET',undefined,auth)).status,401);
const mailed=await req('/api/students/bob/invitations','POST',{channel:'email'},office);assert.equal(mailed.status,200,await mailed.clone().text());assert.equal(mails,1);
assert.equal((await req('/api/students/bob/invitations','POST',{channel:'email'},office)).status,429);
await db.prepare("UPDATE students SET status='archiviert' WHERE id='bob'").run();
assert.equal((await req('/api/students/bob/invitations','POST',{channel:'whatsapp'},office)).status,400);
console.log('Integration passed: office gate, CSRF, QR, one-time invitation, private data projection, student isolation, revocation, Brevo request, resend throttle, archived students.');
}finally{await mf.dispose();}
})().catch(error=>{console.error(error);process.exitCode=1});

