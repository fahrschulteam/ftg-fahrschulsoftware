const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});



const policy=load('lib/logbook-policy.ts'), book=load('lib/logbook-server.ts'), check=load('lib/logbook-check.ts');
const completion=load('lib/calendar-completion.ts').completeCalendarAppointment;
const preferences=load('app/api/mobile/preferences/route.ts'),attendance=load('app/api/mobile/attendance/route.ts');
sql.exec("INSERT INTO staff_members(id,employee_no,first_name,last_name) VALUES('teacher','T1','Test','Teacher'),('other','T2','Other','Teacher');INSERT INTO vehicles(id,plate,brand,model,odometer) VALUES('car','EL TEST','Test','Car',1000);INSERT INTO students(id,student_no,first_name,last_name,data) VALUES('student','S1','Test','Student','{\"contractSignedAt\":\"2026-01-01\"}')");
const driver={id:'teacher',name:'Test Teacher'},other={id:'other',name:'Other Teacher'};
const date='2026-10-02', vehicle='EL TEST';
let i=0;const post=(action,values={})=>book.writeLogbook({id:'request_'+(++i),action,tripDate:date,vehicle,...values},driver);
const day=()=>book.readLogbook('2026-10',driver);
(async()=>{
 assert.equal((await policy.logbookPreferences('teacher')).enabled,false);
 let r=await post('start',{odometer:1000,location:'Darme'});assert.equal(r.status,409);assert.equal(sql.prepare('SELECT count(*) n FROM logbook_days').get().n,0);
 // Disabled completion ignores supplied kilometers and creates no vehicle entry.
 sql.exec("INSERT INTO appointments(id,type,student_id,appointment_date,start_time,end_time,instructor,vehicle,start_odometer,end_odometer,status) VALUES('off','fahrstunde','student','2026-10-01','08:00','08:45','Test Teacher','EL TEST',1000,1010,'geplant')");
 const schema=load('db/schema.ts'),database=load('db/index.ts').getDb();
 const a=(await database.select().from(schema.appointments))[0];const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=';r=await attendance.POST(request({appointmentId:a.id,studentId:'student',action:'sign',studentSignature:png,startOdometer:1000,endOdometer:1010}));assert.equal(r.status,200,await r.clone().text());assert.equal(JSON.parse(sql.prepare("SELECT snapshot FROM mobile_attendance WHERE appointment_id='off'").get().snapshot).appointment.endOdometer,0);r=await attendance.POST(request({appointmentId:a.id,studentId:'student',action:'sign',studentSignature:png}));assert.equal(r.status,409);
 assert.equal(sql.prepare('SELECT count(*) n FROM vehicle_trips').get().n,0);assert.equal(sql.prepare("SELECT odometer FROM vehicles WHERE id='car'").get().odometer,1000);assert.equal(sql.prepare("SELECT end_odometer FROM student_events WHERE appointment_id='off'").get().end_odometer,0);
 r=await preferences.PUT(request({staffId:'teacher',logbookEnabled:true,logbookPauseMinutes:60},'PUT'));assert.equal(r.status,200);assert.equal((await policy.logbookPreferences('teacher')).enabled,true);assert.equal(sql.prepare("SELECT count(*) n FROM audit_logs WHERE entity_type='Fahrtenbuch'").get().n,1);
 // Enabled lessons require a day start, cannot bypass pause or overlap protection.
 sql.exec("INSERT INTO appointments(id,type,student_id,appointment_date,start_time,end_time,instructor,vehicle,start_odometer,end_odometer,status) VALUES('on','fahrstunde','student','2026-10-02','08:00','08:45','Test Teacher','EL TEST',1000,1010,'geplant')");
 const on=(await database.select().from(schema.appointments)).find(r=>r.id==='on');await assert.rejects(()=>completion(on,on.updatedAt),/Tagesbeginn/);
 r=await post('start',{id:'start-request',odometer:1000,location:'Darme'});assert.equal(r.status,200);r=await post('start',{id:'start-request',odometer:1000,location:'Darme'});assert.equal(r.status,200);assert.equal((await day()).days.length,1);
 r=await attendance.POST(request({appointmentId:on.id,studentId:'student',action:'sign',studentSignature:png,startOdometer:1000,endOdometer:1010,startTime:'08:05',endTime:'08:50'}));assert.equal(r.status,200,await r.clone().text());assert.equal(sql.prepare("SELECT start_time FROM appointments WHERE id='on'").get().start_time,'08:05');let d=await day();assert.equal(d.trips.length,1);assert.equal(d.trips[0].staffId,'teacher');assert.equal(check.checkDay(d.days[0],d.effectiveTrips,d.checkpoints).issues.length,0);
 r=await post('pause_start',{odometer:1010,location:'Darme'});assert.equal(r.status,200);
 r=await post('close',{odometer:1010,location:'Darme'});assert.equal(r.status,409);assert.match((await r.json()).error,/Pause/);
 r=await post('pause_end',{odometer:1010,location:'Darme'});assert.equal(r.status,200);
 r=await post('pause_start',{odometer:1010,location:'Darme'});assert.equal(r.status,200);
 r=await post('pause_end',{odometer:1030,location:'Darme'});assert.equal(r.status,200);
 r=await post('close',{odometer:1030,location:'Darme'});assert.equal(r.status,409);
 const trip={id:'private-trip',startOdometer:1010,endOdometer:1030,startTime:'09:00',endTime:'09:20',category:'privat'};r=await post('trip',trip);assert.equal(r.status,200);r=await post('trip',trip);assert.equal(r.status,200);assert.equal((await day()).trips.length,2);
 r=await post('close',{id:'close-request',odometer:1030,location:'Darme'});assert.equal(r.status,200);r=await post('close',{id:'close-request',odometer:1030,location:'Darme'});assert.equal(r.status,200);
 d=await day();assert.ok(d.days[0].closedAt);assert.equal(check.checkDay(d.days[0],d.effectiveTrips,d.checkpoints).issues.length,0);
 // Append-only correction, ownership, stale revision detection and history.
 r=await post('correct',{...trip,id:'correction-1',tripId:'private-trip',revisionCount:0,category:'betrieblich',purpose:'Werkstatt',startLocation:'Darme',destination:'Lingen',reason:'Fahrtzweck versehentlich falsch gewählt'});assert.equal(r.status,200);d=await day();assert.equal(d.trips.find(t=>t.id==='private-trip').category,'privat');assert.equal(d.effectiveTrips.find(t=>t.id==='private-trip').category,'betrieblich');assert.equal(d.corrections.length,1);assert.equal(JSON.parse(d.corrections[0].before).category,'privat');
 await assert.rejects(()=>post('correct',{...trip,id:'correction-stale',tripId:'private-trip',revisionCount:0,reason:'Veralteter Stand'}),/inzwischen korrigiert/);
 sql.exec("INSERT INTO app_settings(key,value) VALUES('mobile:other','{\"logbookEnabled\":true}')");
 await assert.rejects(()=>book.writeLogbook({...trip,id:'other-correction',action:'correct',tripId:'private-trip',tripDate:date,vehicle,revisionCount:1,reason:'Fremder Eintrag'},other),/nicht gefunden/);assert.equal((await book.readLogbook('2026-10',other)).trips.length,0);
 r=await preferences.PUT(request({staffId:'teacher',logbookEnabled:false},'PUT'));assert.equal(r.status,200);r=await post('trip',trip);assert.equal(r.status,409);assert.equal((await day()).trips.length,2);
 // 900 daily records do not exceed D1's 100-bind limit on monthly reads.
 for(let n=0;n<900;n++)sql.prepare('INSERT INTO logbook_days(id,staff_id,driver,vehicle,trip_date,start_odometer,start_location,opened_at) VALUES(?,?,?,?,?,?,?,?)').run('large'+n,'staff'+n,'Driver '+n,'CAR '+n,'2026-09-30',0,'Ort','2026-09-30T06:00:00Z');
 assert.ok((await book.readLogbook('2026-10')).days.length>=900);
 console.log('PASS: opt-in, disabled completion without km, enabled day requirement, automatic lesson, pause/no movement, missing movement blocks close, retry safety, original-preserving corrections, ownership, disable retention and 900-day reads');
})().catch(e=>{console.error(e);process.exitCode=1});
