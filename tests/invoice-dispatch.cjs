// Sammelversand nach dem Rechnungslauf: freigeben, E-Mail (E-Rechnung), App-Hinweis, SMS.
// Nur lokale Testdaten und simulierte Brevo-Antworten – kein echter Versand.
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
function stmt(q,p=[]){return{bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){sql.exec('BEGIN');try{const r=list.map(s=>s.run());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const env={DB:db,FTG_ADMIN_EMAILS:'office@test.invalid',BREVO_API_KEY:'mock',BREVO_SENDER_EMAIL:'lingen@fahrschulteam.info'};
const cache=new Map();cache.set(path.resolve('lib/invoice-document.ts'),{invoiceDocument:async()=>new Uint8Array(Buffer.from('%PDF-1.7 synthetic'))});
function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/,'');file=[base,base+'.tsx',path.join(base,'index.ts')].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile())||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const office={'oai-authenticated-user-email':'office@test.invalid'};
const req=(method,body)=>new Request('https://test/api/invoice-dispatch',{method,headers:{'content-type':'application/json',...office},body:body?JSON.stringify(body):undefined});

(async()=>{
const L=load('lib/invoice-dispatch.ts');
// Einstellungen: ab Werk alles an, einzeln abschaltbar
assert.deepEqual(L.parseInvoiceDispatchSettings(null),{email:true,portal:true,sms:true});
assert.deepEqual(L.parseInvoiceDispatchSettings('{"sms":false}'),{email:true,portal:true,sms:false});
// Texte: erster Versand ohne „erneut“, Guthaben-Fall ohne Überweisungsbitte
const bill={invoiceNo:'RE-2026-AB12CD',issueDate:'2026-12-14',dueDate:'2026-12-28',grossAmountCents:12345,status:'offen',recipient:'Max Muster'};
const first=L.firstInvoiceMail(bill,true);assert.equal(first.text.includes('erneut'),false);assert.match(first.text,/28\.12\.2026/);assert.match(first.text,/ZUGFeRD/);
assert.match(L.firstInvoiceMail({...bill,status:'bezahlt'},false).text,/nichts überweisen/);assert.equal(L.firstInvoiceMail(bill,false).text.includes('ZUGFeRD'),false);
assert.match(L.repeatInvoiceMail('RE1').text,/erneut/);
assert.match(L.invoiceSms('Max',bill,true),/E-Mail-Postfach/);assert.equal(L.invoiceSms('Max',bill,false).includes('E-Mail'),false);

sql.exec(`INSERT INTO students(id,student_no,first_name,last_name,email,phone,data) VALUES
 ('s1','1001','Max','Muster','max@example.org','0172 1234567','{"billingEmail":"eltern@example.org"}'),
 ('s2','1002','Ina','Ohne','','',  '{}');
 INSERT INTO invoices(id,invoice_no,student_id,recipient,issue_date,due_date,status,gross_amount_cents,net_amount_cents,items) VALUES
 ('i1','RE-1','s1','Max Muster','2026-12-14','2026-12-28','entwurf',11900,10000,'[]'),
 ('i2','RE-2','s2','Ina Ohne','2026-12-14','2026-12-28','entwurf',5000,5000,'[]'),
 ('i3','RE-3','s1','Max Muster','2026-12-14','2026-12-28','offen',5000,5000,'[]');`);
const calls=[];global.fetch=async(url,init)=>{const body=JSON.parse(init.body);calls.push({url:String(url),body});return new Response(JSON.stringify(String(url).includes('SMS')?{messageId:77}:{messageId:'<m1>'}),{status:201,headers:{'content-type':'application/json'}})};
const R=load('app/api/invoice-dispatch/route.ts');
// Ohne Büro-Anmeldung: nichts
assert.equal((await R.GET(new Request('https://test/api/invoice-dispatch'))).status,403);
const list=await (await R.GET(req('GET'))).json();
assert.equal(list.drafts.length,2);assert.equal(list.drafts.find(d=>d.id==='i1').email,'eltern@example.org');assert.equal(list.drafts.find(d=>d.id==='i2').smsReady,false);

// Rechnung 1: freigeben + E-Mail an Rechnungs-E-Mail + App + SMS
const one=await (await R.POST(req('POST',{invoiceId:'i1'}))).json();
assert.equal(one.released,true);assert.equal(one.email,'versendet');assert.equal(one.portal,'versendet');assert.equal(one.sms,'versendet');
assert.equal(sql.prepare("SELECT status FROM invoices WHERE id='i1'").get().status,'offen');
const mail=calls.find(c=>c.url.includes('smtp'));assert.equal(mail.body.to[0].email,'eltern@example.org');assert.equal(mail.body.attachment[0].name,'Rechnung-RE-1.pdf');assert.equal(mail.body.textContent.includes('erneut'),false);
assert.ok(calls.some(c=>c.url.includes('SMS')&&c.body.content.includes('RE-1')));
assert.equal(sql.prepare("SELECT count(*) n FROM communication_messages WHERE related_invoice_id='i1' AND status='versendet'").get().n,3);

// Erneuter Aufruf: nichts doppelt verschicken
const before=calls.length;const again=await (await R.POST(req('POST',{invoiceId:'i1'}))).json();
assert.equal(again.released,false);assert.equal(calls.length,before);assert.equal(sql.prepare("SELECT count(*) n FROM communication_messages WHERE related_invoice_id='i1'").get().n,3);

// Rechnung 2: ohne Kontaktdaten → freigegeben, aber „keine Adresse“
const two=await (await R.POST(req('POST',{invoiceId:'i2'}))).json();
assert.equal(two.released,true);assert.equal(two.email,'fehlt');assert.equal(two.sms,'fehlt');assert.equal(two.portal,'versendet');

// Schalter: SMS aus → keine SMS
assert.equal((await R.PUT(req('PUT',{sms:false}))).status,200);
const n=calls.length;const three=await (await R.POST(req('POST',{invoiceId:'i3'}))).json();
assert.equal(three.sms,'aus');assert.equal(calls.filter((c,i)=>i>=n&&c.url.includes('SMS')).length,0);
assert.equal((await R.PUT(req('PUT',{foo:true}))).status,400);

// Fahrschüler-App bekommt den Hinweis
const portal=await (await load('app/api/portal/me/route.ts').GET(new Request('https://test/api/portal/me?preview=s1',{headers:office}))).json();
assert.ok(portal.invoices.find(b=>b.id==='i1').appNoticeAt);
console.log('invoice-dispatch: ok');
})().catch(e=>{console.error(e);process.exit(1)});
