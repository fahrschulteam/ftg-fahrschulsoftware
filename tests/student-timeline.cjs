const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false,beforeBatch=null;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/\bRETURNING\b/i.test(q)){const results=sql.prepare(q).all(...p);return{results,meta:{changes:Number(sql.prepare('SELECT changes() n').get().n)}}}const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(beforeBatch){const f=beforeBatch;beforeBatch=null;f()}if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const runtimeEnv={DB:db,BREVO_API_KEY:'test-only',BREVO_SENDER_EMAIL:'office@example.test'};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:runtimeEnv}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),/\.[mc]?js$/.test(id)?id:id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});


const route=load('app/api/students/[id]/timeline/route.ts');
(async()=>{
 const x=(q)=>sql.exec(q);
 x(`INSERT INTO students(id,student_no,first_name,last_name,license_class,status,data,created_at) VALUES('s','ALT-1','Anna','Test','B','aktiv','{"contractSignedAt":"2026-01-05","licenseClasses":["B"],"classTraining":{"B":{"applicationSubmittedAt":"2026-01-10"}}}','2026-01-04 09:15:00')`);
 x(`INSERT INTO student_events(id,student_id,kind,event_date,duration_minutes,instructor,result) VALUES('e1','s','uebungsfahrt','2026-02-01',45,'Hermes',''),('e2','s','pruefung_theorie','2026-03-01',0,'','bestanden')`);
 x(`INSERT INTO service_entries(id,student_id,kind,description,service_date,quantity,unit_price_cents,tax_rate,status) VALUES('l1','s','grundbetrag','Grundbetrag Klasse B','2026-01-05',1,30000,19,'offen')`);
 x(`INSERT INTO invoices(id,invoice_no,student_id,recipient,issue_date,due_date,gross_amount_cents,status) VALUES('r1','RE-2026-1','s','Anna Test','2026-02-10','2026-02-24',35700,'teilbezahlt')`);
 x(`INSERT INTO bank_entries(id,booking_date,amount_cents,counterparty,purpose,fingerprint) VALUES('b1','2026-02-20',20000,'Anna Test','RE-2026-1','fp1')`);
 x(`INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents) VALUES('a1','b1','r1',20000)`);
 x(`INSERT INTO communication_messages(id,student_id,channel,direction,recipient,subject,body,status,provider_message_id,related_contract_id,sent_at,created_at) VALUES('m1','s','email','ausgehend','anna@example.org','Zahlungserinnerung zu Ihrer Ratenvereinbarung · Rate 1','Guten Tag Anna Test, ...','versendet','<abc@brevo>','rate:p1','2026-04-15T08:30:00.000Z','2026-04-15T08:30:00.000Z')`);
 x(`INSERT INTO installment_agreements(id,student_id,invoice_id,total_cents,rate_cents,rate_count,monthly_day,first_due_date,status,recipient_name,signed_on,created_at) VALUES('p1','s','r1',15700,5000,4,10,'2026-03-10','aktiv','Anna Test','2026-03-01','2026-02-28 10:00:00')`);
 x(`INSERT INTO installment_schedule(id,agreement_id,sequence_no,original_due_date,due_date,amount_cents) VALUES('rate1','p1',1,'2026-03-10','2026-03-10',5000)`);
 const office={events:[{at:'2026-04-20T09:00:00.000Z',actor:'Büro Lingen',action:'reminder',note:'Brief erstellt (Druck / PDF)',channel:'Brief',sentOn:'2026-04-20',deadline:'2026-04-27',letter:{kind:'reminder',subject:'Zahlungserinnerung zu Ihrer Ratenvereinbarung · Rate 1',text:'Guten Tag Anna Test, bei unserem Zahlungsabgleich ...',recipient:'Anna Test',amountCents:5000,deadline:'2026-04-27',dueDate:'2026-03-10',preparedOn:'2026-04-20'}},{at:'2026-05-02T10:00:00.000Z',actor:'Büro Lingen',action:'sent',note:'Brief per Post versendet',channel:'Brief',sentOn:'2026-05-02',deadline:'2026-05-16',letter:{kind:'dunning',subject:'Mahnung zu Ihrer Ratenvereinbarung · Rate 1',text:'Guten Tag Anna Test, für die folgende Rate ...',recipient:'Anna Test',amountCents:5000}}]};
 sql.prepare('INSERT INTO app_settings(key,value) VALUES(?,?)').run('rate-office:rate1:0',JSON.stringify(office));
 sql.prepare('INSERT INTO app_settings(key,value) VALUES(?,?)').run('rate-office:fremd:0',JSON.stringify(office));
 const res=await route.GET(new Request('https://test/api'),params('s'));assert.equal(res.status,200);
 const {timeline}=await res.json();
 const titles=timeline.map(e=>e.title);
 for(const t of ['Schülerakte angelegt','Ausbildungsvertrag unterschrieben','Antrag abgegeben · Klasse B','Übungsfahrt','Theorieprüfung','Grundbetrag Klasse B','Rechnung RE-2026-1','Zahlungseingang per Bank','Ratenvereinbarung angelegt','Ratenvereinbarung unterschrieben / bestätigt'])assert.ok(titles.some(x=>x.startsWith(t)),'fehlt: '+t);
 const mail=timeline.find(e=>e.id==='nachricht:m1');assert.equal(mail.category,'raten');assert.equal(mail.proof.recipient,'anna@example.org');assert.equal(mail.proof.providerMessageId,'<abc@brevo>');assert.match(mail.proof.content,/Guten Tag/);
 const letters=timeline.filter(e=>e.id.startsWith('raten:buero:'));assert.equal(letters.length,2,'Briefe nur zu eigenen Raten');
 assert.match(letters.find(e=>e.title.startsWith('Zahlungserinnerung')).title,/als Brief · Rate 1/);
 const dunning=letters.find(e=>e.title.startsWith('Mahnung versendet'));assert.equal(dunning.proof.actor,'Büro Lingen');assert.equal(dunning.proof.note,'Brief per Post versendet');assert.match(dunning.proof.content,/für die folgende Rate/);assert.match(dunning.proof.documentHref,/\/ratenmahnung\/rate1/);
 const pay=timeline.find(e=>e.category==='zahlung');assert.equal(pay.amountCents,20000);assert.match(pay.detail,/RE-2026-1/);
 for(let i=1;i<timeline.length;i++)assert.ok(timeline[i-1].at>=timeline[i].at,'neueste zuerst');
 assert.equal(timeline[0].title.startsWith('Mahnung versendet'),true);
 assert.equal((await route.GET(new Request('https://test/api'),params('gibtsnicht'))).status,404);
 console.log('PASS Chronologie: Akte, Vertrag, Antrag, Ausbildung, Leistung, Rechnung, Zahlung, E-Mail mit Nachweis, Briefe/Mahnung zur Rate mit Wortlaut und Bearbeiter, Sortierung');
})().catch(e=>{console.error(e);process.exitCode=1});
