const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db,FTG_ADMIN_EMAILS:"office@example.test"}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});


const attendance=load('app/api/appointments/[id]/attendance/route.ts');const {calendarConflict}=load('lib/calendar-conflict.ts');
function person(id){sql.prepare("INSERT INTO students(id,student_no,first_name,last_name,status) VALUES(?,?,?,'Test','aktiv')").run(id,id,id)}
function appointment(id,start='08:00',end='09:30',student=null,instructor='',vehicle=''){sql.prepare("INSERT INTO appointments(id,type,title,appointment_date,start_time,end_time,student_id,instructor,vehicle,status) VALUES(?,'theorie','Thema 1','2026-09-23',?,?,?,?,?,'geplant')").run(id,start,end,student,instructor,vehicle)}

(async()=>{
 const checkin=load('app/api/portal/theory-checkin/route.ts');const qr=load('lib/theory-qr.ts');const {hashSecret}=load('lib/mobile-device-auth.ts');
 person('s');person('t');appointment('qr');sql.prepare('UPDATE appointments SET appointment_date=? WHERE id=?').run(new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}),'qr');
 const cookie='a'.repeat(64);const expiry=new Date(Date.now()+86400000).toISOString();
 sql.prepare("INSERT INTO portal_invitations(id,student_id,token_hash,email,channel,status,expires_at,created_at) VALUES('invite','s','invitehash','s@test','qr','used',?,?)").run(expiry,new Date().toISOString());
 sql.prepare("INSERT INTO portal_sessions(token_hash,student_id,invitation_id,expires_at,created_at) VALUES(?,'s','invite',?,?)").run(await hashSecret(cookie),expiry,new Date().toISOString());
 const call=(token,auth=true)=>checkin.POST(new Request('https://test/api/portal/theory-checkin',{method:'POST',headers:{'content-type':'application/json',...(auth?{cookie:'ftg_student_session='+cookie}:{})},body:JSON.stringify({token,studentId:'t'})}));
 const code=await qr.theoryQr('qr','print');assert.ok(code.qr.startsWith('data:image/png'));
 assert.equal(sql.prepare('SELECT expires_at FROM lesson_qr_sessions').get().expires_at,'');
 assert.equal((await call(code.token,false)).status,401);
 assert.equal((await call('b'.repeat(64))).status,409);
 let r=await call(code.token);assert.equal(r.status,200,await r.clone().text());
 let session=sql.prepare('SELECT * FROM lesson_qr_sessions').get();const deadline=session.expires_at;assert.equal(new Date(deadline)-new Date(session.first_scanned_at),15*60000);
 assert.equal(sql.prepare("SELECT status FROM appointments WHERE id='qr'").get().status,'durchgeführt');
 assert.equal(sql.prepare('SELECT student_id FROM student_events').get().student_id,'s');
 assert.equal(sql.prepare('SELECT student_signature FROM mobile_attendance').get().student_signature,'');
 r=await call(code.token);assert.equal(r.status,200);assert.equal(sql.prepare('SELECT COUNT(*) n FROM student_events').get().n,1);assert.equal(sql.prepare('SELECT expires_at FROM lesson_qr_sessions').get().expires_at,deadline);
 await qr.theoryQr('qr','rotate');assert.equal(sql.prepare('SELECT expires_at FROM lesson_qr_sessions').get().expires_at,deadline);
 sql.prepare("UPDATE lesson_qr_sessions SET expires_at=?").run(new Date(Date.now()-1).toISOString());assert.equal((await call(code.token)).status,409);
 await qr.theoryQr('qr','stop');assert.equal((await call(code.token)).status,409);assert.equal(sql.prepare('SELECT COUNT(*) n FROM lesson_qr_tokens').get().n,0);
 await qr.theoryQr('qr','withdraw','s');assert.equal(sql.prepare('SELECT COUNT(*) n FROM student_events').get().n,0);assert.equal(sql.prepare('SELECT status FROM mobile_attendance').get().status,'versäumt');
 appointment('future');sql.prepare('UPDATE appointments SET appointment_date=? WHERE id=?').run('2030-10-04','future');
 const prepared=await qr.theoryQr('future','start');assert.ok(prepared.qr.startsWith('data:image/png'));assert.equal(prepared.lesson.date,'2030-10-04');
 const printed=await qr.theoryQr('future','print');assert.ok(new Date(printed.expiresAt)>new Date('2030-10-04T23:59:59Z'));assert.equal((await call(printed.token)).status,409);
 assert.equal(sql.prepare("SELECT first_scanned_at FROM lesson_qr_sessions WHERE appointment_id='future'").get().first_scanned_at,'');
 console.log('PASS: future QR display and advance printing, check-in limited to lesson day;  authenticated QR check-in, server identity, print PNG, first successful scan +15 minutes, duplicate protection, rotation preserves deadline, expiration, stop revokes print and screen, attendance correction.');
})().catch(e=>{console.error(e);process.exitCode=1});
