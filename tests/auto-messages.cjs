// Automatische Nachrichten: Wochenhinweis Fahrlehrer, Doppelklassen-Liste und -Nachricht.
// Nur lokale Testdaten und simulierte Brevo-Antworten – kein echter Versand.
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
function stmt(q,p=[]){return{bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){sql.exec('BEGIN');try{const r=[];for(const s of list)r.push(await s.all());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const env={DB:db,BREVO_API_KEY:'mock',BREVO_SENDER_EMAIL:'lingen@fahrschulteam.info'};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/,'');file=[base,base+'.tsx',path.join(base,'index.ts')].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile())||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}

(async()=>{
const L=load('lib/auto-messages.ts');
const today='2026-12-07';
const st=(id,classes,extra={})=>({id,studentNo:'N'+id,firstName:'Vor'+id,lastName:'Nach'+id,email:id+'@example.org',phone:'0172 1234567',branch:'Darme · Hauptstelle',licenseClass:classes[0],status:'aktiv',data:JSON.stringify({licenseClasses:classes,...extra.data}),...extra.row});
const ev=(studentId,id,kind,eventDate,result='',instructor='Thorsten Hermes')=>({id,studentId,kind,eventDate,result,instructor,appointmentId:null});

// ── Doppelklassen ──
const students=[st('a',['B','A']),st('b',['B','A']),st('c',['B']),st('d',['B','BE'],{data:{eventClasses:{'d-be':'BE'}}}),st('e',['C','CE'],{row:{status:'archiviert'}})];
const events=[
 ev('a','a1','uebungsfahrt','2026-09-01'),ev('a','a-p','pruefung_praxis','2026-10-20','bestanden'),            // a: B bestanden, A nicht begonnen
 ev('b','b1','uebungsfahrt','2026-09-01'),ev('b','b-p','pruefung_praxis','2026-10-01','bestanden'),ev('b','b2','uebungsfahrt','2026-10-15'), // b: nach Prüfung weiter gefahren → begonnen
 ev('c','c-p','pruefung_praxis','2026-10-01','bestanden'),                                                        // c: nur eine Klasse
 ev('d','d-p','pruefung_praxis','2026-11-01','bestanden'),ev('d','d-be','uebungsfahrt','2026-10-10'),            // d: BE (zugeordnet) schon vor Prüfung begonnen
 ev('e','e-p','pruefung_praxis','2026-08-01','bestanden'),
];
const cases=L.doubleClassCases(students,events,today);
assert.deepEqual(cases.map(c=>c.student.id),['a'],'nur a ist offener Doppelklassen-Fall');
assert.equal(cases[0].passedClass,'B');assert.deepEqual(cases[0].openClasses,['A']);assert.equal(cases[0].days,48);
assert.equal(L.followUpDue(cases[0]),true);
assert.equal(L.followUpDue({...cases[0],days:29}),false,'vor 30 Tagen keine Nachricht');
assert.equal(L.followUpDue({...cases[0],days:121}),false,'alte Fälle nicht anschreiben');
assert.equal(L.followUpDue({...cases[0],student:st('x',['B','A'],{data:{autoMessagesOptOut:true}})}),false,'Abmeldung wird beachtet');
const t=L.followUpTexts(cases[0]);assert.match(t.email,/Klasse A angemeldet/);assert.match(t.email,/Rückmeldung|Bescheid/);assert.ok(t.sms.length<=160*2,'SMS bleibt kurz');

// ── Wochenhinweis ──
const staff=[{id:'s1',firstName:'Thorsten',lastName:'Hermes',email:'th@example.org',status:'aktiv'},{id:'s2',firstName:'Birgit',lastName:'Doleski',email:'bd@example.org',status:'aktiv'}];
const pupils=[st('p1',['B']),st('p2',['B']),st('p3',['B']),st('p4',['B']),st('p5',['B']),st('p6',['B','A'])];
const evs=[
 ev('p1','x1','uebungsfahrt','2026-11-01'),                                   // 36 Tage → melden (über Fahrername)
 ev('p2','x2','uebungsfahrt','2026-12-01'),                                   // 6 Tage → nicht melden
 ev('p3','x3','uebungsfahrt','2026-10-01'),ev('p3','x3p','pruefung_praxis','2026-10-20','bestanden'), // bestanden → nicht melden
 ev('p4','x4','autobahn','2026-11-01'),                                       // geplante Fahrstunde → nicht melden
 ev('p5','x5','uebungsfahrt','2026-11-10','','Unbekannt'),                    // Zuordnung s2 hat Vorrang
 ev('p6','x6','uebungsfahrt','2026-09-01'),ev('p6','x6p','pruefung_praxis','2026-10-01','bestanden'), // Doppelklasse, A nicht begonnen → Büro-Liste statt Fahrlehrer
];
const appts=[{studentId:'p4',type:'fahrstunde',appointmentDate:'2026-12-09',status:'geplant',instructor:'Thorsten Hermes'}];
const digests=L.inactiveByInstructor(pupils,evs,appts,staff,[{studentId:'p5',staffId:'s2',isPrimary:true}],today);
const by=Object.fromEntries(digests.map(d=>[d.staff.id,d.students.map(x=>x.student.id)]));
assert.deepEqual(by,{s1:['p1'],s2:['p5']});
const mail=L.digestMail(digests.find(d=>d.staff.id==='s1'),today);assert.match(mail.text,/0172 1234567/);assert.match(mail.text,/vor 36 Tagen/);

// ── Liste in den Auswertungen ──
const {studentList}=load('lib/student-lists.ts');
const list=studentList(students.map(({email,phone,...s})=>({...s,birthDate:'',email,phone,createdAt:''})),events.map(e=>({...e,quantity:1,durationMinutes:45})),{kind:'doubleclass',branch:'',licenseClass:'',scope:'active',from:'',to:''},{a:'2026-11-20'});
assert.equal(list.rows.length,1);assert.equal(list.rows[0].cells[2],'A');assert.equal(list.rows[0].cells[5],'20.11.2026');

// ── Lauf mit Datenbank und simuliertem Versand ──
const ins=(q,...p)=>sql.prepare(q).run(...p);
for(const s of [...students,...pupils])ins('INSERT INTO students(id,student_no,first_name,last_name,email,phone,license_class,status,data) VALUES(?,?,?,?,?,?,?,?,?)',s.id,s.studentNo,s.firstName,s.lastName,s.email,s.phone,s.licenseClass,s.status,s.data);
for(const e of [...events,...evs])ins('INSERT INTO student_events(id,student_id,kind,event_date,result,instructor) VALUES(?,?,?,?,?,?)',e.id,e.studentId,e.kind,e.eventDate,e.result,e.instructor);
for(const m of staff)ins('INSERT INTO staff_members(id,employee_no,first_name,last_name,email,status) VALUES(?,?,?,?,?,?)',m.id,m.id,m.firstName,m.lastName,m.email,m.status);
ins("INSERT INTO appointments(id,type,student_id,appointment_date,start_time,end_time,status,instructor) VALUES('ap','fahrstunde','p4','2026-12-09','10:00','10:45','geplant','Thorsten Hermes')");
ins("INSERT INTO student_instructors(id,student_id,staff_id,is_primary) VALUES('si','p5','s2',1)");
const R=load('lib/auto-messages-run.ts');
const monday=new Date('2026-12-07T08:00:00+01:00'),tuesday=new Date('2026-12-08T08:00:00+01:00');
let sent=[];global.fetch=async(url,init)=>{const b=JSON.parse(init.body);sent.push({url:String(url),to:b.to?.[0]?.email||b.recipient});return new Response(JSON.stringify({messageId:'m'+sent.length}),{status:201});};

// Ab Werk aus: nichts wird versendet
let report=await R.runAutoMessages({now:monday});assert.equal(sent.length,0);assert.equal(report.settings.instructorDigest,false);
// Vorschau funktioniert auch ausgeschaltet
const preview=await R.previewAutoMessages(monday);assert.deepEqual(preview.followUps.map(f=>f.studentNo).sort(),['Na','Np6'],'a und p6 (Doppelklasse aus dem Wochenhinweis-Teil)');assert.equal(preview.digests.length,2);

ins("INSERT INTO app_settings(key,value) VALUES('auto_messages','{\"instructorDigest\":true,\"doubleClassFollowUp\":true}')");
ins("INSERT INTO app_settings(key,value) VALUES('mobile:s2','{\"weeklyInactiveDigest\":false}')");
report=await R.runAutoMessages({now:tuesday});
assert.equal(report.digestsSent,0,'Wochenhinweis nur montags');assert.equal(report.followUpsSent,2);
assert.deepEqual(sent.map(x=>x.to).sort(),['491721234567','491721234567','a@example.org','p6@example.org'],'E-Mail und SMS an a und p6');
const log=sql.prepare("SELECT channel,status FROM communication_messages WHERE student_id='a' ORDER BY channel").all().map(r=>r.channel+':'+r.status);
assert.deepEqual(log,['email:versendet','sms:versendet']);
sent=[];report=await R.runAutoMessages({now:monday});
assert.equal(report.followUpsSent,0);assert.equal(report.alreadyProcessed,2,'Doppelklassen-Nachricht nur einmal');
assert.equal(report.digestsSent,1);assert.equal(report.digestsSkipped,1,'Fahrlehrer s2 hat abgeschaltet');assert.deepEqual(sent.map(x=>x.to),['th@example.org']);
sent=[];report=await R.runAutoMessages({now:monday});assert.equal(sent.length,0,'gleicher Montag: kein zweiter Wochenhinweis');

// Unklarer Versand wird nicht wiederholt
ins("INSERT INTO students(id,student_no,first_name,last_name,email,phone,license_class,status,data) VALUES('f','Nf','Vf','Nachf','f@example.org','','B','aktiv','{\"licenseClasses\":[\"B\",\"A\"]}')");
ins("INSERT INTO student_events(id,student_id,kind,event_date,result) VALUES('f-p','f','pruefung_praxis','2026-11-01','bestanden')");
global.fetch=async()=>{throw Error('timeout')};await R.runAutoMessages({now:tuesday});
assert.equal(sql.prepare("SELECT status FROM communication_messages WHERE student_id='f'").get().status,'unklar');
sent=[];global.fetch=async(url,init)=>{sent.push(1);return new Response('{"messageId":"x"}',{status:201})};await R.runAutoMessages({now:tuesday});assert.equal(sent.length,0);

// Hintergrund-Zugang: ohne passenden Schlüssel gesperrt
const api=load('app/api/automation/daily/route.ts');
const call=token=>api.POST(new Request('https://test/api/automation/daily',{method:'POST',headers:token?{'x-ftg-automation-token':token}:{}}));
assert.equal((await call('')).status,401,'ohne Schlüssel');
const token='t'.repeat(48);assert.equal((await call(token)).status,401,'Schlüssel nicht hinterlegt');
ins("INSERT INTO app_settings(key,value) VALUES('automation_token',?)",token);
assert.equal((await call('x'.repeat(48))).status,401,'falscher Schlüssel');
assert.equal((await call(token)).status,200,'richtiger Schlüssel');
const policy=load('lib/access-policy.ts');assert.equal(policy.isPublicPortalPath('/api/automation/daily','POST'),true);assert.equal(policy.isPublicPortalPath('/api/automation/daily','GET'),false);

console.log('PASS: Doppelklassen-Fälle, Wochenhinweis, Liste, Ab-Werk-aus, nur montags, Abschalten je Fahrlehrer, einmaliger Versand, kein Wiederholen bei unklarem Versand, Zugangsschlüssel.');
})().catch(e=>{console.error(e);process.exitCode=1});
