// Prüfungsentgelt: sofort bei Planung, bleibt beim Verschieben, verschwindet beim Entfernen.
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const e of JSON.parse(fs.readFileSync('drizzle/meta/_journal.json','utf8')).entries)for(const s of fs.readFileSync(`drizzle/${e.tag}.sql`,'utf8').split('--> statement-breakpoint'))if(s.trim())sql.exec(s);
function stmt(q,p=[]){return{_all(){const s=sql.prepare(q);return /^\s*(select|with|pragma)/i.test(q)?s.all(...p):(globalThis.__ch=Number(s.run(...p).changes),[])},bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);if(!/^\s*(select|with|pragma)/i.test(q)&&!/returning/i.test(q)){s.run(...p);return[]}s.setReturnArrays(true);return s.all(...p)},async run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){sql.exec('BEGIN');try{const r=list.map(s=>{globalThis.__ch=0;const results=s._all();return {results,meta:{changes:globalThis.__ch}}});sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/,'');if(fs.existsSync(base)&&fs.statSync(base).isFile()){file=base}else{file=[base+'.tsx',path.join(base,'index.ts')].find(p=>fs.existsSync(p))||file}}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}

const booking=load('lib/exam-booking.ts'),moveRoute=load('app/api/exam-plans/[id]/candidates/[candidateId]/move/route.ts'),candRoute=load('app/api/exam-plans/[id]/candidates/[candidateId]/route.ts');
const now='2026-12-01T00:00:00Z';
sql.prepare(`INSERT INTO students(id,student_no,first_name,last_name,birth_date,email,phone,branch,license_class,status,source,data,created_at,updated_at) VALUES ('s1','1','A','B','2000-01-01','','','Darme','B','aktiv','Büro','{}',?,?)`).run(now,now);
const slots=d=>JSON.stringify([{id:'x'+d,licenseClass:'B',startTime:'08:00',durationMinutes:55,manualStart:false}]);
for(const [id,d] of [['p1','2099-01-10'],['p2','2099-01-17']])sql.prepare(`INSERT INTO exam_plans(id,exam_type,title,exam_date,start_time,location,capacity,capacity_minutes,status,slots,published,created_at,updated_at) VALUES (?,'praktisch','P',?,'08:00','L',0,55,'entwurf',?,1,?,?)`).run(id,d,slots(d),now,now);
const fees=()=>sql.prepare("select count(*) n from service_entries where kind='praxispruefung'").get().n;
(async()=>{
 const r1=await booking.bookExam('p1',['s1']);assert.equal(r1.assigned,1);assert.equal(fees(),1,'Entgelt sofort bei Planung');
 const c=sql.prepare("select id from exam_plan_candidates").get().id;
 let r=await moveRoute.POST(new Request('https://t',{method:'POST',body:JSON.stringify({targetPlanId:'p2'})}),{params:Promise.resolve({id:'p1',candidateId:c})});
 assert.equal(r.status,200,JSON.stringify(await r.clone().json()));
 assert.equal(sql.prepare("select plan_id from exam_plan_candidates where id=?").get(c).plan_id,'p2');assert.equal(fees(),1,'Entgelt bleibt beim Verschieben');
 r=await candRoute.DELETE(new Request('https://t'),{params:Promise.resolve({id:'p2',candidateId:c})});assert.equal(r.status,200);assert.equal(fees(),0,'Entgelt weg beim Entfernen');
 // Fahrlehrer zuordnen => sofort zeitgenau im Kalender
 await booking.bookExam('p1',['s1']);const c2=sql.prepare("select * from exam_plan_candidates").get();
 const put=(b)=>candRoute.PUT(new Request('https://t',{method:'PUT',body:JSON.stringify(b)}),{params:Promise.resolve({id:'p1',candidateId:c2.id})});
 r=await put({...{licenseClass:c2.license_class,startTime:c2.start_time,durationMinutes:c2.duration_minutes,instructor:'Thorsten Gels',vehicle:'EL-JQ 22',examResult:'ausstehend'}});
 assert.equal(r.status,200,JSON.stringify(await r.clone().json()));
 const ap=sql.prepare("select appointment_date,start_time,end_time,instructor from appointments").get();
 assert.deepEqual({...ap},{appointment_date:'2099-01-10',start_time:'08:00',end_time:'08:55',instructor:'Thorsten Gels'});
 assert.equal(fees(),1,'kein doppeltes Entgelt durch Kalendertermin');
 r=await candRoute.DELETE(new Request('https://t'),{params:Promise.resolve({id:'p1',candidateId:c2.id})});assert.equal(r.status,200,JSON.stringify(await r.clone().json()));
 assert.equal(sql.prepare("select count(*) n from appointments").get().n,0);assert.equal(fees(),0);
 console.log('exam-fee-move ok');
})().catch(e=>{console.error(e);process.exit(1)});
