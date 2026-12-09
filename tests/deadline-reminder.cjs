// Fristablauf-Erinnerung: 3 Monate vor Ablauf der TÜV-Frist eine E-Mail an den Fahrschüler.
// Nur lokale Testdaten und simulierte Brevo-Antworten – kein echter Versand.
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
function stmt(q,p=[]){return{bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){sql.exec('BEGIN');try{const r=[];for(const s of list)r.push(await s.all());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const env={DB:db,BREVO_API_KEY:'mock',BREVO_SENDER_EMAIL:'lingen@fahrschulteam.info'};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/,'');file=[base,base+'.tsx',path.join(base,'index.ts')].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile())||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}

(async()=>{
const L=load('lib/auto-messages.ts'),R=load('lib/auto-messages-run.ts');
assert.equal(L.deadlineReminderOn('2027-03-06'),'2026-12-06');assert.equal(L.deadlineReminderOn('2027-05-31'),'2027-02-28');assert.equal(L.deadlineReminderOn('2027-02-15'),'2026-11-15');
const today='2026-12-09';
const st=(id,data,extra={})=>({id,studentNo:'N'+id,firstName:'Vor'+id,lastName:'Nach'+id,email:id+'@example.org',phone:'',branch:'Darme',licenseClass:'B',status:'aktiv',data:JSON.stringify({licenseClasses:['B'],...data}),...extra});
const students=[
 st('a',{classTraining:{B:{applicationSubmittedAt:'2026-03-01'}}}),                 // Frist 01.03.2027 → in 82 Tagen: fällig
 st('b',{classTraining:{B:{applicationSubmittedAt:'2026-06-01'}}}),                 // Frist 01.06.2027: noch nicht fällig
 st('c',{classTraining:{B:{applicationSubmittedAt:'2025-11-01'}}}),                 // abgelaufen: keine Mail
 st('d',{classTraining:{B:{applicationSubmittedAt:'2026-02-01'}}}),                 // praktisch bestanden: keine Mail
 st('e',{licenseClasses:['C','CE'],classTraining:{C:{applicationSubmittedAt:'2026-02-20'},CE:{applicationSubmittedAt:'2026-02-20'}}},{licenseClass:'C'}), // eine Mail für beide Klassen
 st('f',{classTraining:{B:{applicationSubmittedAt:'2025-06-01'}}}),                 // Theorie 01.02.2026 bestanden → Frist 01.02.2027: fällig (Theorie-Text)
 st('g',{classTraining:{B:{applicationSubmittedAt:'2026-01-15'}}},{status:'archiviert'}),
 st('h',{classTraining:{B:{applicationSubmittedAt:'2026-01-20'}}},{email:''}),     // keine E-Mail-Adresse
];
const events=[{id:'p1',studentId:'d',kind:'pruefung_praxis',eventDate:'2026-11-01',result:'bestanden',instructor:'',licenseClass:'B'},{id:'t1',studentId:'f',kind:'pruefung_theorie',eventDate:'2026-02-01',result:'bestanden',instructor:'',licenseClass:'B'}];
const cases=L.deadlineReminderCases(students,events,today);
assert.deepEqual(cases.map(c=>[c.student.id,c.deadline,c.classes.join('+'),c.theoryPassed]),[['h','2027-01-20','B',false],['f','2027-02-01','B',true],['e','2027-02-20','C+CE',false],['a','2027-03-01','B',false]]);
let mail=L.deadlineReminderMail(cases.find(c=>c.student.id==='f'));assert.match(mail.subject,/01\.02\.2027/);assert.match(mail.text,/bestandene Theorieprüfung/);
mail=L.deadlineReminderMail(cases.find(c=>c.student.id==='e'));assert.match(mail.text,/die Klassen C und CE/);assert.match(mail.text,/0591 51403/);
// Ablauf: ab Werk aus, eingeschaltet genau einmal je Fahrschüler und Frist, ohne E-Mail übersprungen
const ins=(q,...p)=>sql.prepare(q).run(...p);
for(const s of students)ins("INSERT INTO students(id,student_no,first_name,last_name,email,phone,branch,license_class,status,data) VALUES(?,?,?,?,?,?,?,?,?,?)",s.id,s.studentNo,s.firstName,s.lastName,s.email,s.phone,s.branch,s.licenseClass,s.status,s.data);
ins("INSERT INTO student_events(id,student_id,kind,event_date,result) VALUES('p1','d','pruefung_praxis','2026-11-01','bestanden'),('t1','f','pruefung_theorie','2026-02-01','bestanden')");
let sent=[];global.fetch=async(url,init)=>{const b=JSON.parse(init.body);sent.push({to:b.to?.[0]?.email,subject:b.subject});return new Response(JSON.stringify({messageId:'m'+sent.length}),{status:201});};
const now=new Date('2026-12-09T08:00:00Z');
let report=await R.runAutoMessages({now});assert.equal(sent.length,0,'ab Werk ausgeschaltet');
ins("INSERT INTO app_settings(key,value) VALUES('auto_messages','{\"deadlineReminder\":true}')");
report=await R.runAutoMessages({now});
assert.deepEqual(sent.map(s=>s.to).sort(),['a@example.org','e@example.org','f@example.org']);assert.equal(report.deadlineRemindersSent,3);assert.equal(report.deadlineRemindersSkipped,1);
assert.equal(sql.prepare("SELECT count(*) n FROM communication_messages WHERE related_contract_id='auto:fristablauf' AND status='versendet'").get().n,3,'im Kommunikationsverlauf');
sent=[];report=await R.runAutoMessages({now});assert.equal(sent.length,0,'nur einmal je Frist');
const preview=await R.previewAutoMessages(now);assert.deepEqual(preview.deadlineReminders.map(d=>d.studentNo),['Nh'],'Vorschau zeigt nur noch offene Fälle (ohne E-Mail)');
console.log('PASS Fristablauf-Erinnerung: 3 Monate vorher, je Frist einmal, mehrere Klassen in einer Mail, Theorie-Text, nicht bei Ablauf/bestanden/archiviert, ab Werk aus.');
})().catch(e=>{console.error(e);process.exitCode=1});
