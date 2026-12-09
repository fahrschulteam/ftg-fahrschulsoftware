const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false,beforeBatch=null;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/\bRETURNING\b/i.test(q)){const results=sql.prepare(q).all(...p);return{results,meta:{changes:Number(sql.prepare('SELECT changes() n').get().n)}}}const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(beforeBatch){const f=beforeBatch;beforeBatch=null;f()}if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const runtimeEnv={DB:db,BREVO_API_KEY:'test-only',BREVO_SENDER_EMAIL:'office@example.test'};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:runtimeEnv}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),/\.[mc]?js$/.test(id)?id:id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});


const {deadlineFromSubmission,submissionFromDeadline,classDeadlines,headlineDeadline,applicationComplete,applicationSummary}=load('lib/application-deadline.ts');
const route=load('app/api/admin/application-deadlines/route.ts'),classRoute=load('app/api/students/[id]/class-training/route.ts');
(async()=>{
 // Rechenregel: Fristablauf = Antragsabgabe + 1 Jahr (gleicher Kalendertag)
 assert.equal(deadlineFromSubmission('2026-03-06'),'2027-03-06');assert.equal(deadlineFromSubmission('2024-02-29'),'2025-02-28');assert.equal(submissionFromDeadline('2026-03-06'),'2025-03-06');assert.equal(deadlineFromSubmission(''),'');
 const st={licenseClass:'B',data:{licenseClasses:['A','B','BE'],classTraining:{A:{applicationSubmittedAt:'2026-05-07'},B:{applicationSubmittedAt:'2025-12-20'},BE:{applicationSubmittedAt:'2024-01-01',completed:'yes'}}}};
 const list=classDeadlines(st,'2026-12-09');assert.deepEqual(list.map(x=>[x.licenseClass,x.deadline,x.state]),[['A','2027-05-07','running'],['B','2026-12-20','soon'],['BE','2025-01-01','expired']]);
 assert.equal(headlineDeadline(list).licenseClass,'B','nächste laufende Frist einer offenen Ausbildung');
 assert.equal(headlineDeadline(classDeadlines({licenseClass:'B',data:{classTraining:{B:{applicationSubmittedAt:'2024-03-01'}}}},'2026-12-09')).state,'expired');
 assert.equal(classDeadlines({licenseClass:'B',data:{applicationApprovedAt:'2026-01-10'}},'2026-12-09')[0].deadline,'2027-01-10','bisheriges Einzeldatum gilt weiter');
 // Abgeschlossen nur bei gültigem Fristablauf (auch kurz vor Ablauf); abgelaufen oder ohne Antrag = nicht abgeschlossen
 assert.equal(applicationComplete(headlineDeadline(list)),true);
 assert.equal(applicationComplete(headlineDeadline(classDeadlines({licenseClass:'B',data:{classTraining:{B:{applicationSubmittedAt:'2024-03-01'}}}},'2026-12-09'))),false);
 assert.equal(applicationComplete(headlineDeadline(classDeadlines({licenseClass:'B',data:{}},'2026-12-09'))),false);
 // Praxis bestanden: grün „Prüfung bestanden“ – auch wenn die Frist abgelaufen ist; Doppelklasse: Hinweis auf die verbleibende Klasse
 const one={licenseClass:'B',data:{classTraining:{B:{applicationSubmittedAt:'2024-01-01'}}}};
 let sum=applicationSummary(classDeadlines(one,'2026-12-09',[{id:'p',kind:'pruefung_praxis',eventDate:'2025-06-01',result:'bestanden'}]));assert.equal(sum.complete,true);assert.equal(sum.text,'Prüfung bestanden');
 const two={licenseClass:'B',data:{licenseClasses:['B','BE'],classTraining:{B:{applicationSubmittedAt:'2026-03-01'},BE:{applicationSubmittedAt:'2026-03-01'}}}};
 sum=applicationSummary(classDeadlines(two,'2026-12-09',[{id:'p',licenseClass:'B',kind:'pruefung_praxis',eventDate:'2026-11-01',result:'bestanden'}]));assert.equal(sum.complete,true);assert.equal(sum.text,'B bestanden · Fristablauf 01.03.2027 · Klasse BE');assert.deepEqual(sum.remaining,['BE']);
 sum=applicationSummary(classDeadlines(two,'2027-04-01',[{id:'p',licenseClass:'B',kind:'pruefung_praxis',eventDate:'2026-11-01',result:'bestanden'}]));assert.equal(sum.complete,false);assert.match(sum.text,/^B bestanden · Nicht abgeschlossen · Frist abgelaufen 01\.03\.2027 · Klasse BE$/);
 sum=applicationSummary(classDeadlines({licenseClass:'B',data:{licenseClasses:['B','BE']}},'2026-12-09',[{id:'p',licenseClass:'B',kind:'pruefung_praxis',eventDate:'2026-11-01',result:'bestanden'}]));assert.equal(sum.text,'B bestanden · Nicht abgeschlossen · Klasse BE: kein Antrag');
 sum=applicationSummary(classDeadlines(two,'2026-12-09',[{id:'p1',licenseClass:'B',kind:'pruefung_praxis',eventDate:'2026-11-01',result:'bestanden'},{id:'p2',licenseClass:'BE',kind:'pruefung_praxis',eventDate:'2026-11-20',result:'bestanden'}]));assert.equal(sum.text,'Prüfung bestanden · Klassen B, BE');
 assert.equal(applicationSummary(classDeadlines(two,'2026-12-09',[{id:'p',licenseClass:'B',kind:'pruefung_praxis',eventDate:'2026-11-01',result:'nicht_bestanden'}])).text,'Fristablauf 01.03.2027','nicht bestanden zählt nicht');
 // Theorie bestanden: Frist ein Jahr ab bestandener Theorieprüfung (je Klasse, nicht bestandene zählen nicht)
 const th={licenseClass:'B',data:{licenseClasses:['B','A'],classTraining:{B:{applicationSubmittedAt:'2025-03-18'},A:{applicationSubmittedAt:'2026-04-09'}}}};
 const ev=[{id:'t1',licenseClass:'B',kind:'pruefung_theorie',eventDate:'2025-02-20',result:'nicht_bestanden'},{id:'t2',licenseClass:'B',kind:'pruefung_theorie',eventDate:'2025-03-06',result:'bestanden'},{id:'t3',licenseClass:'A',kind:'pruefung_theorie',eventDate:'2026-06-01',result:'nicht bestanden'}];
 const tl=classDeadlines(th,'2026-01-10',ev);
 assert.deepEqual(tl.map(x=>[x.licenseClass,x.basis,x.deadline]),[['B','theorie','2026-03-06'],['A','antrag','2027-04-09']]);
 assert.equal(classDeadlines({licenseClass:'B',data:{}},'2026-01-10',[{id:'x',kind:'pruefung_theorie',eventDate:'2025-11-12',result:'Bestanden'}])[0].deadline,'2026-11-12','auch ohne Antragsdatum und aus der Fahrschuloffice-Übernahme');
 // Import aus Fahrschuloffice: Nr → ALT-Nummer/legacySourceId, Antragsabgabe = Fristablauf − 1 Jahr, nichts überschreiben
 sql.exec(`INSERT INTO students(id,student_no,first_name,last_name,license_class,status,data) VALUES('a','ALT-4957','Nora','Abou Dahr','B','aktiv','{"legacySourceId":"4957","licenseClasses":["B"],"classTraining":{"B":{"trainingStart":"2024-03-18"}}}'),('b','ALT-2882','Colin','Adam','B','aktiv','{"legacySourceId":"2882","licenseClasses":["A","B","BGQ-PV"],"classTraining":{"B":{"applicationSubmittedAt":"2026-01-01"}}}')`);
 const rows=[{nr:'0004957',klasse:'B',fristablauf:'06.03.2026'},{nr:'0002882',klasse:'A',fristablauf:'07.05.2027'},{nr:'0002882',klasse:'B',fristablauf:'23.06.2027'},{nr:'0002882',klasse:'BGQ-PV',fristablauf:'01.02.2027'},{nr:'0002882',klasse:'CE',fristablauf:'01.01.2027'},{nr:'0009999',klasse:'B',fristablauf:'01.01.2027'}];
 let r=await(await route.POST(request({rows}))).json();
 assert.equal(r.updated,3);assert.equal(r.alreadySet,1);assert.equal(r.notFound.length,1);assert.equal(r.classMissing.length,1);assert.equal(r.applied,false);
 assert.equal(JSON.parse(sql.prepare("SELECT data FROM students WHERE id='a'").get().data).classTraining.B.applicationSubmittedAt,undefined,'Prüfen ändert nichts');
 r=await(await route.POST(request({rows,apply:true}))).json();assert.equal(r.applied,true);
 const a=JSON.parse(sql.prepare("SELECT data FROM students WHERE id='a'").get().data),b=JSON.parse(sql.prepare("SELECT data FROM students WHERE id='b'").get().data);
 assert.equal(a.classTraining.B.applicationSubmittedAt,'2025-03-06');assert.equal(a.classTraining.B.deadline,'2026-03-06');assert.equal(a.classTraining.B.trainingStart,'2024-03-18','vorhandene Felder bleiben');
 assert.equal(b.classTraining.A.applicationSubmittedAt,'2026-05-07');assert.equal(b.classTraining['BGQ-PV'].deadline,'2027-02-01');assert.equal(b.classTraining.B.applicationSubmittedAt,'2026-01-01','Büro-Eintrag nicht überschrieben');
 r=await(await route.POST(request({rows,apply:true}))).json();assert.equal(r.updated,0,'zweiter Lauf übernimmt nichts doppelt');
 // Büro trägt die Antragsabgabe ein → Fristablauf wird automatisch berechnet
 const put=(fields)=>classRoute.PUT(new Request('https://test/api',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({licenseClass:'B',fields})}),params('a'));
 assert.equal((await put({applicationSubmittedAt:'2026-11-30'})).status,200);
 assert.equal(JSON.parse(sql.prepare("SELECT data FROM students WHERE id='a'").get().data).classTraining.B.deadline,'2027-11-30');
 assert.equal((await put({applicationSubmittedAt:'2099-01-01'})).status,400,'keine Antragsabgabe in der Zukunft');
 console.log('PASS Antragsabgabe/Fristablauf: Berechnung, Kopfzeile, Büro-Eingabe und Übernahme aus Fahrschuloffice');
})().catch(e=>{console.error(e);process.exitCode=1});
