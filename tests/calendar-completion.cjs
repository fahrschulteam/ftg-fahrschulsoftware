const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});



const create=load('app/api/appointments/route.ts'),update=load('app/api/appointments/[id]/route.ts');
const complete=load('lib/calendar-completion.ts').completeCalendarAppointment;
sql.exec("INSERT INTO students(id,student_no,first_name,last_name,license_class,status) VALUES('s','s','Test','Test','B','aktiv'); INSERT INTO vehicles(id,plate,brand,model,odometer) VALUES('car','EL TEST','Test','Car',1000)");
const draft={type:'fahrstunde',studentId:'s',licenseClass:'BE',appointmentDate:'2026-09-24',startTime:'08:00',endTime:'09:30',instructor:'Test',vehicle:'EL TEST',startOdometer:'1000',endOdometer:'1030',status:'geplant',lessonKind:'uebungsfahrt',pickupType:'zuhause'};
(async()=>{
 let r=await create.POST(request(draft));assert.equal(r.status,201,await r.clone().text());const {id}=await r.json();
 r=await update.PUT(request({...draft,status:'durchgeführt'},'PUT'),params(id));assert.equal(r.status,200,await r.clone().text());
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM service_entries WHERE appointment_id=?').get(id).n,1);
 const service=sql.prepare('SELECT * FROM service_entries WHERE appointment_id=?').get(id);assert.equal(service.quantity,2);assert.equal(service.unit_price_cents,6723); // BE 80 EUR gross per unit, not B 76 EUR.
 const event=sql.prepare('SELECT * FROM student_events WHERE appointment_id=?').get(id);assert.equal(event.duration_minutes,90);assert.equal(JSON.parse(sql.prepare("SELECT data FROM students WHERE id='s'").get().data).eventClasses[event.id],'BE');
 r=await update.PUT(request({status:'durchgeführt'},'PUT'),params(id));assert.equal(r.status,200);assert.equal(sql.prepare('SELECT COUNT(*) n FROM service_entries WHERE appointment_id=?').get(id).n,1);
 assert.equal(sql.prepare("SELECT odometer FROM vehicles WHERE id='car'").get().odometer,1030);
 const misc={...draft,type:'sonstiges',studentId:'',title:'Werkstatt / Wartung',startTime:'10:00',endTime:'10:30',startOdometer:'1030',endOdometer:'1040'};
 r=await create.POST(request(misc));assert.equal(r.status,201,await r.clone().text());const mid=(await r.json()).id;
 r=await update.PUT(request({...misc,status:'durchgeführt'},'PUT'),params(mid));assert.equal(r.status,200,await r.clone().text());assert.equal(sql.prepare('SELECT COUNT(*) n FROM service_entries WHERE appointment_id=?').get(mid).n,0);assert.equal(sql.prepare('SELECT category FROM vehicle_trips WHERE appointment_id=?').get(mid).category,'dienstfahrt');
 const rollback={...draft,startTime:'11:00',endTime:'11:45',startOdometer:'1040',endOdometer:'1050'};
 r=await create.POST(request(rollback));assert.equal(r.status,201);const rid=(await r.json()).id;failBatch=true;r=await update.PUT(request({...rollback,status:'durchgeführt'},'PUT'),params(rid));failBatch=false;assert.equal(r.status,500);assert.equal(sql.prepare('SELECT status FROM appointments WHERE id=?').get(rid).status,'geplant');assert.equal(sql.prepare('SELECT COUNT(*) n FROM student_events WHERE appointment_id=?').get(rid).n,0);assert.equal(sql.prepare('SELECT COUNT(*) n FROM service_entries WHERE appointment_id=?').get(rid).n,0);
 r=await update.PUT(request({...rollback,status:'durchgeführt'},'PUT'),params(rid));assert.equal(r.status,200);
 console.log('PASS: driving completion, selected-class price, duration, class allocation, retry protection, miscellaneous trip without charge, atomic rollback and retry');
})().catch(e=>{console.error(e);process.exitCode=1});
