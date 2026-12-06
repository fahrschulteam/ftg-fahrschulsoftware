const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
// Exercise the upgrade with an existing practical plan, including its formerly zero quota.
const upgrade=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')&&n<'0074').sort())upgrade.exec(fs.readFileSync('drizzle/'+name,'utf8'));
upgrade.exec("INSERT INTO exam_plans(id,exam_type,exam_date,start_time) VALUES('old','praktisch','2026-12-22','08:00');INSERT INTO exam_plan_candidates(id,plan_id,student_id,start_time,duration_minutes) VALUES('old-c','old','old-student','08:00',55)");
upgrade.exec(fs.readFileSync('drizzle/0074_exam_quotas.sql','utf8'));upgrade.exec(fs.readFileSync('drizzle/0075_exam_slots.sql','utf8'));
assert.equal(upgrade.prepare("SELECT capacity_minutes n FROM exam_plans WHERE id='old'").get().n,55);assert.equal(JSON.parse(upgrade.prepare("SELECT slots FROM exam_plans WHERE id='old'").get().slots)[0].id,'old-c');upgrade.close();
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/\bRETURNING\b/i.test(q)){const results=sql.prepare(q).all(...p);return {results,meta:{changes:Number(sql.prepare('SELECT changes() n').get().n)}}}const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base,base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile())||file;}if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}


cache.set(path.resolve('lib/pricing.ts'),{resolvePrice:async()=>({unitPriceCents:14500,taxRate:19,note:''})});
const {bookExam,driverExamPlans,scheduleExam,validateExamList}=load('lib/exam-booking.ts'),{serveDriverRequest}=load('app/api/mobile/driver/route.ts'),auth=load('lib/mobile-device-auth.ts');
const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}),teacher={id:'teacher',name:'Test Teacher'};
const insertPlan=(id,type,capacity,minutes,published=1)=>sql.prepare("INSERT INTO exam_plans(id,exam_type,title,exam_date,start_time,capacity,capacity_minutes,published) VALUES(?,?,?,?,'08:00',?,?,?)").run(id,type,id,today,capacity,minutes,published);
(async()=>{
 sql.exec("INSERT INTO staff_members(id,employee_no,first_name,last_name,role,status) VALUES('teacher','T1','Test','Teacher','Fahrlehrer','aktiv')");
 for(const id of ['a','b','c','other']){sql.prepare("INSERT INTO students(id,student_no,first_name,last_name,license_class,status,data) VALUES(?,?,?,'Muster','B','aktiv','{}')").run(id,id,id);if(id!=='other')sql.prepare("INSERT INTO student_instructors(id,student_id,staff_id,created_at) VALUES(?,?,'teacher',?)").run(id,id,today);}
 insertPlan('theory','theoretisch',1,0);assert.equal((await bookExam('theory',['a'])).assigned,1);await assert.rejects(()=>bookExam('theory',['b']),/Plätze/);
 insertPlan('race','praktisch',1,55);
 const result=await Promise.allSettled([bookExam('race',['a']),bookExam('race',['b'])]);assert.equal(result.filter(r=>r.status==='fulfilled').length,1);
 const booked=sql.prepare("SELECT student_id id FROM exam_plan_candidates WHERE plan_id='race'").get().id;assert.equal((await bookExam('race',[booked])).assigned,0);assert.equal(sql.prepare("SELECT COUNT(*) n FROM service_entries WHERE kind='praxispruefung'").get().n,1,'one immediate fee, replay does not duplicate');
 insertPlan('batch','praktisch',1,55);await assert.rejects(()=>bookExam('batch',['a','b']));assert.equal(sql.prepare("SELECT COUNT(*) n FROM exam_plan_candidates WHERE plan_id='batch'").get().n,0);
 insertPlan('hidden','praktisch',5,110,0);
 insertPlan('practice','praktisch',1,110);await bookExam('practice',['a','b']);assert.equal(sql.prepare("SELECT COUNT(*) n FROM exam_plan_candidates WHERE plan_id='practice'").get().n,2);await assert.rejects(()=>bookExam('practice',['c']));
 const rows=sql.prepare("SELECT id,start_time startTime FROM exam_plan_candidates WHERE plan_id='practice' ORDER BY position").all();assert.deepEqual(rows.map(r=>r.startTime),['08:00','08:55']);await scheduleExam('practice',rows.map(r=>r.id).reverse());assert.equal(sql.prepare('SELECT start_time t FROM exam_plan_candidates WHERE id=?').get(rows[1].id).t,'08:00');
 assert.throws(()=>sql.prepare("UPDATE exam_plans SET capacity_minutes=55 WHERE id='practice'").run());
 const view=await driverExamPlans(teacher);assert.ok(view.plans.some(p=>p.id==='practice'));assert.ok(!view.plans.some(p=>p.id==='hidden'));assert.ok(view.plans.some(p=>p.id==='theory'),'Theorieprüfungen sind für Fahrlehrer sichtbar');assert.equal(view.plans.find(p=>p.id==='practice').usedMinutes,110);
 // Office preview is read-only and uses the selected teacher's normal data scope.
 const previewRoute=load('app/api/app-preview/driver/route.ts');
 assert.equal((await previewRoute.GET(new Request('https://test/api/app-preview/driver?staffId=teacher&path=session'))).status,403);
 for(const method of ['GET','POST','PUT','DELETE'])assert.equal((await serveDriverRequest(new Request('https://test/api/mobile/driver?path=/api/students',{method}),undefined,undefined,'teacher')).status,403);
 cache.set(path.resolve('lib/portal-auth.ts'),{...load('lib/portal-auth.ts'),officeRequest:()=>true});
 cache.delete(path.resolve('app/api/mobile/driver/route.ts'));
 const officeDriver=load('app/api/mobile/driver/route.ts').serveDriverRequest;
 for(const method of ['POST','PUT','DELETE'])assert.equal((await officeDriver(new Request('https://test/api/app-preview/driver?path=/api/students',{method}),undefined,undefined,'teacher')).status,403);
 const officeRead=await officeDriver(new Request('https://test/api/app-preview/driver?path='+encodeURIComponent('/api/students?instructorId=teacher&limit=250')),undefined,undefined,'teacher');
 assert.equal(officeRead.status,200);assert.deepEqual((await officeRead.json()).students.map(s=>s.id).sort(),['a','b','c']);
 const token='exam-test-token';sql.prepare("INSERT INTO mobile_devices(id,token_hash,staff_id,created_at) VALUES('device',?,'teacher',?)").run(await auth.hashSecret(token),today);
 const mobile=async(path,method,body)=>serveDriverRequest(new Request('https://test/api/mobile/driver?path='+encodeURIComponent(path),{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
 for(const method of ['PUT','DELETE'])assert.equal((await mobile('/api/exam-plans/practice',method,{capacityMinutes:900})).status,403);
 assert.equal((await mobile('/api/exam-plans/practice/candidates/'+rows[0].id,'PUT',{instructor:'Other'})).status,403);
 sql.prepare("INSERT INTO appointments(id,type,student_id,appointment_date,start_time,end_time,instructor,exam_kind) VALUES('exam-appointment','pruefung','a',?,'08:00','08:55','Test Teacher','praktisch')").run(today);
 assert.equal((await mobile('/api/appointments/exam-appointment','PUT',{status:'abgesagt'})).status,403);assert.equal((await mobile('/api/appointments/exam-appointment','DELETE')).status,403);
 assert.equal((await mobile('/api/mobile/attendance','POST',{appointmentId:'exam-appointment',studentId:'a',action:'sign'})).status,403);
 assert.throws(()=>validateExamList({startTime:'08:00',capacityMinutes:110},[{startTime:'08:00',durationMinutes:55,instructor:'A',vehicle:'1'},{startTime:'08:30',durationMinutes:55,instructor:'B',vehicle:'2'}]));
 cache.set(path.resolve('lib/pricing.ts'),{resolvePrice:async()=>({unitPriceCents:10000,taxRate:19,note:''})});
 cache.set(path.resolve('lib/training-completion.ts'),{syncTrainingCompletion:async()=>{}});
 const finalize=load('app/api/exam-plans/[id]/finalize/route.ts').POST;
 insertPlan('finalize','praktisch',1,110);sql.exec("UPDATE exam_plans SET exam_date='2099-12-01' WHERE id='finalize'");await bookExam('finalize',['a','b']);sql.exec("UPDATE exam_plan_candidates SET instructor='Test Teacher',vehicle='' WHERE plan_id='finalize'");
 const invoke=()=>finalize(new Request('https://test',{method:'POST'}),{params:Promise.resolve({id:'finalize'})});
 failBatch=true;assert.notEqual((await invoke()).status,200);failBatch=false;assert.equal(sql.prepare("SELECT COUNT(*) n FROM appointments WHERE appointment_date='2099-12-01'").get().n,0,'failed finalize rolls back');
 assert.equal((await invoke()).status,200);assert.equal(sql.prepare("SELECT COUNT(*) n FROM appointments WHERE appointment_date='2099-12-01'").get().n,2);assert.equal((await invoke()).status,409,'repeat finalize cannot duplicate fees');assert.equal(sql.prepare("SELECT COUNT(*) n FROM service_entries WHERE appointment_id IN (SELECT id FROM appointments WHERE appointment_date='2099-12-01')").get().n,2,'finalization reuses planning fees');
 const candidateApi=load('app/api/exam-plans/[id]/candidates/[candidateId]/route.ts');
 const candidate=sql.prepare("SELECT id,student_id studentId,start_time startTime,duration_minutes durationMinutes,instructor,vehicle,license_class licenseClass FROM exam_plan_candidates WHERE plan_id='finalize' LIMIT 1").get();
 const params={params:Promise.resolve({id:'finalize',candidateId:candidate.id})};assert.equal((await candidateApi.PUT(new Request('https://test',{method:'PUT',body:JSON.stringify({...candidate,examResult:'bestanden'})}),params)).status,200);assert.equal(sql.prepare("SELECT result FROM student_events WHERE id=?").get('exam-result-'+candidate.id).result,'bestanden');
 const race=sql.prepare("SELECT id FROM exam_plan_candidates WHERE plan_id='race'").get();assert.equal((await candidateApi.DELETE(new Request('https://test',{method:'DELETE'}),{params:Promise.resolve({id:'race',candidateId:race.id})})).status,200);assert.equal(sql.prepare("SELECT COUNT(*) n FROM service_entries WHERE id=?").get('exam-fee-'+race.id).n,0,'removal removes unbilled fee');
 const {arrangeSlots,validateSlots,slotCapacity,slotDuration}=load('lib/exam-slots.ts');
 assert.equal(slotDuration('C1'),85);assert.equal(slotDuration('DE'),80);assert.equal(slotDuration('D1E'),80);assert.equal(slotDuration('T'),70);assert.equal(slotDuration('A_aufstieg'),60);
 const baseSlots=['B','A_aufstieg','C1'].map((licenseClass,i)=>({id:'slot-'+i,licenseClass,durationMinutes:55,startTime:'',manualStart:false}));
 const sequence=validateSlots(baseSlots,'08:00');assert.deepEqual(sequence.map(s=>s.startTime),['08:00','08:55','09:55']);
 const manual=validateSlots(sequence.map((s,i)=>i===1?{...s,startTime:'10:00',manualStart:true}:s),'08:00');assert.deepEqual(manual.map(s=>s.startTime),['08:00','10:00','11:00']);
 assert.throws(()=>validateSlots(sequence.map((s,i)=>i===1?{...s,startTime:'08:30',manualStart:true}:s),'08:00'));
 const plansApi=load('app/api/exam-plans/route.ts'),planApi=load('app/api/exam-plans/[id]/route.ts');
 const initialFees=sql.prepare('SELECT COUNT(*) n FROM service_entries').get().n;
 const newBody={examType:'praktisch',examDate:'2099-12-12',startTime:'08:00',title:'Slot test',location:'Lingen',licenseClass:'alle',slots:validateSlots(baseSlots.map(s=>({...s,licenseClass:'B'})),'08:00')};
 const created=await plansApi.POST(new Request('https://test',{method:'POST',body:JSON.stringify(newBody)}));assert.equal(created.status,201);const newId=(await created.json()).id;assert.equal(sql.prepare('SELECT COUNT(*) n FROM service_entries').get().n,initialFees,'empty slots create no fees');
 assert.equal((await bookExam(newId,['a'],'slot-1')).assigned,1);const assignedRow=sql.prepare('SELECT * FROM exam_plan_candidates WHERE plan_id=?').get(newId);assert.equal(assignedRow.start_time,'08:55');assert.equal(assignedRow.slot_id,'slot-1');await assert.rejects(()=>bookExam(newId,['b'],'slot-1'));
 const slotsEdit=newBody.slots.map((s,i)=>i===0?{...s,licenseClass:'A1'}:s);let put=await planApi.PUT(new Request('https://test',{method:'PUT',body:JSON.stringify({...newBody,slots:slotsEdit})}),{params:Promise.resolve({id:newId})});assert.equal(put.status,200,await put.text());assert.equal(sql.prepare('SELECT start_time t FROM exam_plan_candidates WHERE plan_id=?').get(newId).t,'09:10','occupied time follows preceding class change');
 put=await planApi.PUT(new Request('https://test',{method:'PUT',body:JSON.stringify({...newBody,slots:[slotsEdit[0],slotsEdit[2]]})}),{params:Promise.resolve({id:newId})});assert.equal(put.status,409,'occupied slot cannot be removed');
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM service_entries').get().n,initialFees+1,'slot edits do not duplicate fees');
 console.log('PASS exam quotas: last-seat race, atomic bulk booking, replay, hidden plans, assigned pupils, practical minute budget, reordering, quota reductions, driver visibility and read-only enforcement through planning/calendar/attendance.');
})().catch(e=>{console.error(e);process.exitCode=1});
