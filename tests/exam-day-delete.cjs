// Prüft das Löschen eines ganzen Prüfungstags inkl. übernommener Kalendertermine.
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const e of JSON.parse(fs.readFileSync('drizzle/meta/_journal.json','utf8')).entries)for(const s of fs.readFileSync(`drizzle/${e.tag}.sql`,'utf8').split('--> statement-breakpoint'))if(s.trim())sql.exec(s);
function stmt(q,p=[]){return{_all(){const s=sql.prepare(q);return /^\s*(select|with|pragma)/i.test(q)?s.all(...p):(s.run(...p),[])},bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);if(!/^\s*(select|with|pragma)/i.test(q)&&!/returning/i.test(q)){s.run(...p);return[]}s.setReturnArrays(true);return s.all(...p)},async run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){sql.exec('BEGIN');try{const r=list.map(s=>({results:s._all()}));sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/,'');if(fs.existsSync(base)&&fs.statSync(base).isFile()){file=base}else{file=[base+'.tsx',path.join(base,'index.ts')].find(p=>fs.existsSync(p))||file}}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const route=load('app/api/exam-plans/[id]/route.ts');
const now='2026-12-01T00:00:00Z';
sql.exec(`INSERT INTO students(id,student_no,first_name,last_name,birth_date,email,phone,branch,license_class,status,source,data,created_at,updated_at) VALUES ('s1','T-1','A','B','2000-01-01','','','Darme','B','aktiv','Büro','{}','${now}','${now}')`);
const planCols=sql.prepare("pragma table_info(exam_plans)").all().map(c=>c.name);
sql.prepare(`INSERT INTO exam_plans(id,exam_type,title,exam_date,start_time,location,capacity,capacity_minutes,status,slots,created_at,updated_at) VALUES ('p1','praktisch','Praktische Prüfung','2026-12-22','08:00','TÜV',0,55,'geplant','[]',?,?)`).run(now,now);
sql.prepare(`INSERT INTO exam_plan_candidates(id,plan_id,student_id,license_class,position,start_time,duration_minutes,instructor,vehicle,exam_result,appointment_id,created_at,updated_at) VALUES ('c1','p1','s1','B',0,'08:00',55,'X','Q3','ausstehend','exam-c1',?,?)`).run(now,now);
const apCols=sql.prepare("pragma table_info(appointments)").all().filter(c=>c.notnull&&c.dflt_value===null).map(c=>c.name);
const vals={id:'exam-c1',type:'pruefung',title:'P',student_id:'s1',appointment_date:'2026-12-22',start_time:'08:00',end_time:'08:55',status:'geplant',created_at:now,updated_at:now};
for(const c of apCols)if(!(c in vals))vals[c]='';
sql.prepare(`INSERT INTO appointments(${Object.keys(vals).join(',')}) VALUES (${Object.keys(vals).map(()=>'?').join(',')})`).run(...Object.values(vals));
const req=q=>new Request('https://t/api/exam-plans/p1'+q,{method:'DELETE'});const params={params:Promise.resolve({id:'p1'})};
(async()=>{
 let r=await route.DELETE(req(''),params);assert.equal(r.status,409);assert.equal((await r.json()).needsAppointments,true);
 sql.exec("UPDATE exam_plan_candidates SET exam_result='bestanden'");r=await route.DELETE(req('?mitTerminen=1'),params);assert.equal(r.status,409);
 sql.exec("UPDATE exam_plan_candidates SET exam_result='ausstehend'");r=await route.DELETE(req('?mitTerminen=1'),params);assert.equal(r.status,200,JSON.stringify(await r.clone().json()));
 assert.equal(sql.prepare("select count(*) n from appointments").get().n,0);assert.equal(sql.prepare("select count(*) n from exam_plans").get().n,0);assert.equal(sql.prepare("select count(*) n from exam_plan_candidates").get().n,0);
 console.log('exam-day-delete ok');
})().catch(e=>{console.error(e);process.exit(1)});
