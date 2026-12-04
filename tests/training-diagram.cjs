const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}

const book=load('lib/diagram-server.ts'),catalog=load('lib/diagram-catalog.ts');
const assertReject=(action,message)=>assert.rejects(action,message);
const driver={name:'Test Teacher',staffId:'teacher'},other={name:'Other Teacher',staffId:'other'};
sql.exec("INSERT INTO students(id,student_no,first_name,last_name,license_class,data) VALUES('student','S1','Test','Student','B','{\"licenseClasses\":[\"B\",\"CE\",\"D\"]}'),('moto','S2','Moto','Student','A','{}');INSERT INTO staff_members(id,employee_no,first_name,last_name,role,status) VALUES('teacher','T1','Test','Teacher','Fahrlehrer','aktiv'),('other','T2','Other','Teacher','Fahrlehrer','aktiv')");
let serial=0;const command=(changes={})=>({id:'request_'+(++serial),action:'count',profile:'b',itemKey:'erste.0',delta:1,...changes});
const save=(body,actor=driver)=>book.writeDiagram('student',body,actor);
(async()=>{
 assert.equal(catalog.diagramSections.b.length,21);assert.equal(catalog.diagramSections.b.reduce((n,s)=>n+s.items.length,0),178);
 assert.deepEqual(catalog.profilesForClasses(['B197','BE','CE','D','A','B196']),['b','c','d']);
 assert.deepEqual(catalog.profilesForClasses(['A','B196','T']),[]);
 for(const profile of ['b','c','d'])assert.equal(new Set(catalog.diagramKeys(profile)).size,catalog.diagramKeys(profile).length);
 assert.deepEqual((await book.readDiagram('student')).profiles,['b','c','d']);
 await assertReject(()=>book.writeDiagram('moto',command(),driver),/keine passende/);
 await assertReject(()=>save(command({itemKey:'invalid'})),/gültigen Ausbildungsinhalt/);
 await assertReject(()=>save(command({delta:1.5})),/gültigen Ausbildungsinhalt/);
 await assertReject(()=>save(command({delta:-1})),/zwischen 0/);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM training_diagram_events').get().n,0);
 const once=command();await save(once);await save(once);assert.equal((await book.readDiagram('student')).counts.b['erste.0'],1);
 await assertReject(()=>save({...once,delta:-1}),/bereits verwendet/);
 // Two callers incrementing the same key must preserve both increments.
 await Promise.all([save(command()),save(command(),other)]);
 assert.equal((await book.readDiagram('student')).counts.b['erste.0'],3);
 // Independent left and right counters and separate profile records.
 const lr=catalog.diagramKeys('b').find(k=>k.endsWith('.L'));assert.ok(lr);
 await save(command({itemKey:lr}));await save(command({itemKey:lr.slice(0,-1)+'R'}));await save(command({profile:'c',itemKey:catalog.diagramKeys('c')[0]}));
 let data=await book.readDiagram('student');assert.equal(data.counts.b[lr],1);assert.equal(data.counts.b[lr.slice(0,-1)+'R'],1);assert.equal(data.counts.c[catalog.diagramKeys('c')[0]],1);
 await save(command({delta:-1}));assert.equal((await book.readDiagram('student')).counts.b['erste.0'],2);
 failBatch=true;const retry=command();await assertReject(()=>save(retry),/nicht bestätigt/);failBatch=false;
 assert.equal((await book.readDiagram('student')).counts.b['erste.0'],2);await save(retry);await save(retry);assert.equal((await book.readDiagram('student')).counts.b['erste.0'],3);
 const note=command({action:'note',note:'Nächste Stunde: Einparken',revision:0});await save(note);await save(note);
 await assertReject(()=>save(command({action:'note',note:'Veralteter Stand',revision:0}),other),/inzwischen geändert/);
 data=await book.readDiagram('student');assert.equal(data.notes.b.note,note.note);assert.equal(data.notes.b.revision,1);
 await save(command({action:'note',note:'Gemeinsamer neuer Stand',revision:1}),other);assert.equal((await book.readDiagram('student')).notes.b.revision,2);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM student_events').get().n,0);assert.equal(sql.prepare('SELECT count(*) AS n FROM service_entries').get().n,0);
 for(let i=0;i<60;i++)await save(command());
 data=await book.readDiagram('student');assert.equal(data.events.length,50);assert.ok(data.historyCursor);
 const older=await book.readDiagram('student',data.historyCursor);assert.ok(older.events.length>0);assert.ok(older.events.every(e=>!data.events.some(x=>x.id===e.id)));assert.equal(data.counts.b['erste.0'],63);
 assert.ok(data.events.every(e=>e.actor));
 // Actual mobile proxy: missing and revoked devices, unassigned pupil, forged actor.
 const auth=load('lib/mobile-device-auth.ts'),proxy=load('app/api/mobile/driver/route.ts');
 const token='diagram-test-token',hash=await auth.hashSecret(token);
 sql.prepare("INSERT INTO mobile_devices(id,token_hash,staff_id,created_at) VALUES('device',?,'teacher','2026-10-03')").run(hash);
 sql.exec("INSERT INTO student_instructors(id,student_id,staff_id,created_at) VALUES('assignment','student','teacher','2026-10-03')");
 const req=(studentId,body,withToken=true)=>new Request('https://test/api/mobile/driver?path='+encodeURIComponent('/api/students/'+studentId+'/diagram'),{method:body?'POST':'GET',headers:{...(withToken?{authorization:'Bearer '+token}:{}),'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 assert.equal((await proxy.GET(req('student',null,false))).status,401);
 assert.equal((await proxy.GET(req('moto'))).status,403);
 assert.equal((await proxy.GET(req('student'))).status,200);
 const forged=command({actor:'Office owner',staffId:'other'});assert.equal((await proxy.POST(req('student',forged))).status,200);
 const event=sql.prepare('SELECT actor,staff_id FROM training_diagram_events WHERE id=?').get(forged.id);assert.equal(event.actor,'Test Teacher');assert.equal(event.staff_id,'teacher');
 sql.exec("DELETE FROM mobile_devices WHERE id='device'");assert.equal((await proxy.GET(req('student'))).status,401);
 console.log('ADK passed: source catalog, class profiles, atomic counters, repeat requests, left/right, notes conflicts, history pagination, financial separation and device/assignment authorization.');
})().catch(e=>{console.error(e);process.exitCode=1});
