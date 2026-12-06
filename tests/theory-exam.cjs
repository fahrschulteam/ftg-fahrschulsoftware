// Prüft Theorieprüfungen: Anlegen mit Platzzahl, Buchen nur mit Prüfauftrag, Platzgrenze.
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const e of JSON.parse(fs.readFileSync('drizzle/meta/_journal.json','utf8')).entries)for(const s of fs.readFileSync(`drizzle/${e.tag}.sql`,'utf8').split('--> statement-breakpoint'))if(s.trim())sql.exec(s);
function stmt(q,p=[]){return{_all(){const s=sql.prepare(q);return /^\s*(select|with|pragma)/i.test(q)?s.all(...p):(s.run(...p),[])},bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);if(!/^\s*(select|with|pragma)/i.test(q)&&!/returning/i.test(q)){s.run(...p);return[]}s.setReturnArrays(true);return s.all(...p)},async run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){sql.exec('BEGIN');try{const r=list.map(s=>({results:s._all()}));sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/,'');if(fs.existsSync(base)&&fs.statSync(base).isFile()){file=base}else{file=[base+'.tsx',path.join(base,'index.ts')].find(p=>fs.existsSync(p))||file}}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}

const plans=load('app/api/exam-plans/route.ts'),planRoute=load('app/api/exam-plans/[id]/route.ts'),booking=load('lib/exam-booking.ts');
const now='2026-12-01T00:00:00Z',future='2099-01-15';
const add=(id,applicationNo)=>sql.prepare(`INSERT INTO students(id,student_no,first_name,last_name,birth_date,email,phone,branch,license_class,status,source,data,created_at,updated_at) VALUES (?,?,?,?,'2000-01-01','','','Darme','B','aktiv','Büro',?,?,?)`).run(id,id,'Vor'+id,'Nach'+id,JSON.stringify(applicationNo?{applicationNo}:{}),now,now);
for(let i=1;i<=4;i++)add('s'+i,i===4?'':'PA-'+i);
const post=body=>plans.POST(new Request('https://t/api/exam-plans',{method:'POST',body:JSON.stringify(body)}));
(async()=>{
 let r=await post({examType:'theoretisch',examDate:future,startTime:'09:00',location:'Lingen',capacity:2});assert.equal(r.status,201);const {id}=await r.json();
 let plan=sql.prepare('select * from exam_plans where id=?').get(id);assert.equal(plan.capacity,2);assert.equal(plan.published,1);
 r=await post({examType:'theoretisch',examDate:future});const def=sql.prepare('select capacity from exam_plans where id=?').get((await r.json()).id);assert.equal(def.capacity,12);
 // Fahrlehrer: ohne Prüfauftrag gesperrt
 await assert.rejects(booking.bookTheory(plan,['s4'],{requireExamOrder:true,bookedBy:'F L'}),/Prüfauftrag fehlt/);
 let res=await booking.bookTheory(plan,['s1'],{requireExamOrder:true,bookedBy:'F L'});assert.equal(res.assigned,1);
 assert.equal(sql.prepare("select count(*) n from service_entries where kind='theoriepruefung'").get().n,1);
 res=await booking.bookTheory(plan,['s2'],{requireExamOrder:true,bookedBy:'F L'});assert.equal(res.assigned,1);
 await assert.rejects(booking.bookTheory(plan,['s3'],{requireExamOrder:true}),/freie Plätze|belegt/);
 // Büro erhöht Plätze, darf aber nicht unter Belegung gehen
 const put=b=>planRoute.PUT(new Request('https://t/x',{method:'PUT',body:JSON.stringify(b)}),{params:Promise.resolve({id})});
 r=await put({...plan,examDate:future,startTime:'09:00',location:'Lingen',capacity:1,published:true});assert.equal(r.status,409);
 r=await put({...plan,examDate:future,startTime:'09:00',location:'Lingen',capacity:3,published:true});assert.equal(r.status,200,JSON.stringify(await r.clone().json()));
 plan=sql.prepare('select * from exam_plans where id=?').get(id);
 res=await booking.bookTheory(plan,['s3'],{});assert.equal(res.assigned,1);
 const dp=await booking.driverExamPlans({id:'x',name:'F L'});const p=dp.plans.find(x=>x.id===id);assert.equal(p.occupied,3);assert.equal(dp.candidates.filter(c=>c.planId===id).length,2);
 console.log('theory-exam ok');
})().catch(e=>{console.error(e);process.exit(1)});
