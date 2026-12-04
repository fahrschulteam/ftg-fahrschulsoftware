const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db,FTG_ADMIN_EMAILS:"office@example.test",STUDENT_PORTAL_ENABLED:"true",BREVO_API_KEY:"mock-key",STUDENT_PORTAL_ORIGIN:"https://portal.test"}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});


const attendance=load('app/api/appointments/[id]/attendance/route.ts');const {calendarConflict}=load('lib/calendar-conflict.ts');
function person(id){sql.prepare("INSERT INTO students(id,student_no,first_name,last_name,status) VALUES(?,?,?,'Test','aktiv')").run(id,id,id)}
function appointment(id,start='08:00',end='09:30',student=null,instructor='',vehicle=''){sql.prepare("INSERT INTO appointments(id,type,title,appointment_date,start_time,end_time,student_id,instructor,vehicle,status) VALUES(?,'theorie','Thema 1','2026-09-23',?,?,?,?,?,'geplant')").run(id,start,end,student,instructor,vehicle)}


(async()=>{
 const access=load('lib/student-app-access.ts');person('s');person('t');sql.exec("UPDATE students SET phone='01711234567' WHERE id='s'");
 let sends=0,mode='ok',content='';global.fetch=async(url,init)=>{assert.equal(url,'https://api.brevo.com/v3/transactionalSMS/send');const body=JSON.parse(init.body);assert.equal(body.recipient,'491721234567');assert.ok(body.content.includes('https://portal.test/zugang#'));content=body.content;sends++;if(mode==='timeout')throw Error('timeout');if(mode==='reject')return new Response('{}',{status:400});return new Response(JSON.stringify({messageId:'mock-'+sends}),{status:201});};
 const body={channel:'sms',phone:'01721234567',expectedPhone:'01711234567',requestId:crypto.randomUUID()};
 let result=await access.sendStudentAccess('s',body,'Test Fahrlehrer');assert.equal(result.status,'accepted');assert.equal(sends,1);assert.equal(sql.prepare("SELECT phone FROM students WHERE id='s'").get().phone,'01721234567');
 const audit=sql.prepare("SELECT * FROM audit_logs WHERE action='phone_changed'").get();assert.equal(audit.actor,'Test Fahrlehrer');assert.match(audit.details,/01711234567/);
 const invitation=sql.prepare('SELECT * FROM portal_invitations').get();assert.equal(invitation.channel,'sms');assert.equal(invitation.status,'sent');assert.ok(!content.includes(invitation.token_hash));
 await assert.rejects(()=>access.sendStudentAccess('s',body,'Teacher'),/Minute/);assert.equal(sends,1);
 sql.exec("UPDATE app_settings SET updated_at='2000-01-01' WHERE key='student-access:s'");await assert.rejects(()=>access.sendStudentAccess('s',body,'Teacher'),/Minute/);assert.equal(sends,1);
 sql.exec("DELETE FROM app_settings WHERE key='student-access:s'");await assert.rejects(()=>access.sendStudentAccess('s',{...body,requestId:crypto.randomUUID()},'Teacher'),/inzwischen/);assert.equal(sends,1);
 const qr=await access.sendStudentAccess('t',{channel:'qr',phone:'',expectedPhone:'',requestId:crypto.randomUUID()},'Teacher');assert.ok(qr.qr.startsWith('data:image/png'));assert.equal(sends,1);
 sql.exec("DELETE FROM app_settings WHERE key='student-access:s'");mode='timeout';result=await access.sendStudentAccess('s',{...body,expectedPhone:'01721234567',requestId:crypto.randomUUID()},'Teacher');assert.equal(result.status,'unknown');assert.equal(sql.prepare("SELECT status FROM portal_invitations WHERE student_id='s' ORDER BY created_at DESC LIMIT 1").get().status,'sent');
 sql.exec("DELETE FROM app_settings WHERE key='student-access:s'");mode='reject';result=await access.sendStudentAccess('s',{...body,expectedPhone:'01721234567',requestId:crypto.randomUUID()},'Teacher');assert.equal(result.status,'failed');
 sql.exec("UPDATE students SET status='archiviert' WHERE id='t'");await assert.rejects(()=>access.readStudentAccess('t'),/archiviert/);
 console.log('PASS: SMS mock, corrected phone shared and audited, duplicate and replay protection, stale phone rejection, QR without phone, unknown timeout preserves link, explicit rejection, archived student exclusion.');
})().catch(e=>{console.error(e);process.exitCode=1});
