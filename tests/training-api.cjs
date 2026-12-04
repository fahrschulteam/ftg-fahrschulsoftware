const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let fail=false;
function stmt(q,p=[]){return{bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/^select/i.test(q.trim()))return{results:sql.prepare(q).all(...p)};const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(fail)throw Error('test unavailable');sql.exec('BEGIN');try{const r=list.map(s=>s.run());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, '');file=[base+'.tsx',path.join(base,'index.ts')].find(p=>fs.existsSync(p))||file}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);cache.set(file,m.exports);return m.exports}

(async()=>{
 sql.prepare("INSERT INTO students(id,student_no,first_name,last_name,birth_date,license_class,data) VALUES(?,?,?,?,?,?,?)").run('s','S1','Anna','Test','2008-02-29','C',JSON.stringify({licenseClasses:['C','CE'],existingLicense:'B',payerType:'Arbeitgeber',invoiceDelivery:'Post'}));
 const api=load('app/api/reports/lists/route.ts');
 for(const kind of ['birthdays','debtors','addresses','training','payers','delivery','balances','minimum','services']){const res=await api.GET(new Request('https://test/api/reports/lists?kind='+kind+'&from=2026-01-01&to=2026-12-31'));assert.equal(res.status,200,kind);const j=await res.json();assert(j.generatedAt);if(j.kind==='list')assert.equal(j.rows.length,1,kind);}
 assert.equal((await api.GET(new Request('https://test/api/reports/lists?kind=birthdays&from=invalid'))).status,400);
 assert.equal((await api.GET(new Request('https://test/api/reports/lists?kind=minimum&minimumCents=-1'))).status,400);
 fail=true;assert.equal((await api.GET(new Request('https://test/api/reports/lists?kind=debtors'))).status,500);fail=false;
 const training=load('app/api/students/[id]/training/route.ts');let res=await training.PUT(new Request('https://test/api',{method:'PUT',body:JSON.stringify({existingLicense:'B',priorLicenseDuration:'over_2',jointTraining:'separate',trainingException:''})}),{params:Promise.resolve({id:'s'})});assert.equal(res.status,200);let data=JSON.parse(sql.prepare("SELECT data FROM students WHERE id='s'").get().data);assert.equal(data.jointTraining,'separate');assert.equal(data.invoiceDelivery,'Post');assert.deepEqual(data.licenseClasses,['C','CE']);
 console.log('PASS: all nine report endpoints on migrated database; invalid filters; read failure; training settings persist without losing existing pupil data.');
})().catch(e=>{console.error(e);process.exit(1)});
