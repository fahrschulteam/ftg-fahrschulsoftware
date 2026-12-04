const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db,FTG_ADMIN_EMAILS:"office@example.test"}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});


const attendance=load('app/api/appointments/[id]/attendance/route.ts');const {calendarConflict}=load('lib/calendar-conflict.ts');
function person(id){sql.prepare("INSERT INTO students(id,student_no,first_name,last_name,status) VALUES(?,?,?,'Test','aktiv')").run(id,id,id)}
function appointment(id,start='08:00',end='09:30',student=null,instructor='',vehicle=''){sql.prepare("INSERT INTO appointments(id,type,title,appointment_date,start_time,end_time,student_id,instructor,vehicle,status) VALUES(?,'theorie','Thema 1','2026-09-23',?,?,?,?,?,'geplant')").run(id,start,end,student,instructor,vehicle)}
(async()=>{
 person('s');person('t');appointment('group');
 let r=await attendance.POST(request({studentIds:['s','t']}),params('group'));assert.equal(r.status,200);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM student_events').get().n,2);
 r=await attendance.POST(request({studentIds:['s','t']}),params('group'));assert.equal(r.status,200);assert.equal(sql.prepare('SELECT COUNT(*) n FROM student_events').get().n,2);
 assert.throws(()=>appointment('overlap','09:00','10:00','s'),/calendar_collision/);
 appointment('adjacent','09:30','10:15','s');
 appointment('teacher','10:30','11:30',null,'Teacher','CAR');
 assert.throws(()=>appointment('same-teacher','11:00','12:00',null,'Teacher','OTHER'),/calendar_collision/);
 assert.throws(()=>appointment('same-car','11:00','12:00',null,'Other','CAR'),/calendar_collision/);
 const msg=await calendarConflict({appointmentDate:'2026-09-23',startTime:'08:30',endTime:'09:00',studentId:'s'});assert.match(msg,/Kollision/);
 appointment('other-group','08:30','09:00');r=await attendance.POST(request({studentIds:['s']}),params('other-group'));assert.equal(r.status,409);assert.equal(sql.prepare("SELECT status FROM appointments WHERE id='other-group'").get().status,'geplant');
 appointment('rollback','12:00','13:30');failBatch=true;r=await attendance.POST(request({studentIds:['s','t']}),params('rollback'));failBatch=false;assert.equal(r.status,409);assert.equal(sql.prepare("SELECT status FROM appointments WHERE id='rollback'").get().status,'geplant');
 assert.equal(sql.prepare("SELECT pickup_type FROM appointments WHERE id='group'").get().pickup_type,'zuhause');
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM service_entries').get().n,0);
 const listRequest=email=>new Request('https://test/api',{headers:email?{'oai-authenticated-user-email':email}:{}});
 assert.equal((await attendance.GET(listRequest(),params('group'))).status,401);
 assert.equal((await attendance.GET(listRequest('student@example.test'),params('group'))).status,401);
 sql.exec("UPDATE students SET status='archiviert' WHERE id='s'");
 let list=await attendance.GET(listRequest('office@example.test'),params('group'));assert.equal(list.status,200);assert.match(list.headers.get('cache-control'),/no-store/);
 let people=(await list.json()).participants;assert.equal(people.length,2);assert.ok(people.every(p=>p.booked===1&&p.lastName==='Test'));assert.ok(people.some(p=>p.studentId==='s'));assert.ok(people.every(p=>!('studentSignature' in p)));
 sql.exec("INSERT INTO mobile_attendance(id,appointment_id,student_id,status) VALUES('pending','group','unconfirmed','geplant'),('absent','group','absent','versäumt')");
 list=await attendance.GET(listRequest('office@example.test'),params('group'));assert.equal((await list.json()).participants.length,2);
 list=await attendance.GET(listRequest('office@example.test'),params('other-group'));assert.equal((await list.json()).participants.length,0);
 console.log('PASS: protected participant list, archived names, pending/absent exclusion, appointment isolation;  group completion, duplicate protection, student/teacher/vehicle collisions, adjacent slots, group conflicts, rollback, pickup default');
})().catch(e=>{console.error(e);process.exitCode=1});
