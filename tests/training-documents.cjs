const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});
const charge={key:'grundbetrag',description:'Grundbetrag B',grossAmountCents:49900,taxRate:19,selected:true};
function registration(id,data={},status='neu'){sql.prepare('INSERT INTO registrations(id,reference_no,first_name,last_name,data,status) VALUES(?,?,?,?,?,?)').run(id,id,'Test','Aufnahme',JSON.stringify(data),status)}
(async()=>{
 const lib=load('lib/training-documents.ts'),api=load('app/api/students/[id]/training-documents/route.ts');
 const data={licenseClasses:['B','B197'],untouched:'keep',trainingDocuments:{'fahrschulwechsel':{previousSchool:'Other'}}};
 sql.prepare('INSERT INTO students(id,student_no,first_name,last_name,license_class,data) VALUES(?,?,?,?,?,?)').run('s','TEST','Anna','Test','B',JSON.stringify(data));
 const call=(type,values,final=false)=>api.PUT(request({type,values,final},'PUT'),params('s'));
 assert(lib.documentApplies('b197-nachweis',{licenseClass:'B',data}));assert(!lib.documentApplies('b196-bescheinigung',{licenseClass:'B',data}));assert(lib.documentApplies('b196-bescheinigung',{licenseClass:'B',data:{trainingType:'B196'}}));
 assert.equal((await call('b196-bescheinigung',{})).status,400);assert.equal((await call('__proto__',{})).status,400);
 assert.equal((await call('b197-nachweis',{units:'4'})).status,200);assert.equal((await call('b197-nachweis',{units:'4'},true)).status,400);
 const complete={firstName:'Anna',lastName:'Test',birthDate:'1990-01-01',birthPlace:'Lingen',from:'2026-08-01',until:'2026-09-01',units:'10',testDate:'2026-09-01',testMinutes:'15',completed:'yes'};
 assert.equal((await call('b197-nachweis',complete,true)).status,200);
 const saved=JSON.parse(sql.prepare('SELECT data FROM students WHERE id=?').get('s').data);assert.equal(saved.untouched,'keep');assert.equal(saved.trainingDocuments['fahrschulwechsel'].previousSchool,'Other');assert.deepEqual(saved.trainingDocuments['b197-nachweis'],complete);
 assert.equal((await call('b197-nachweis',{...complete,completed:''},true)).status,400);assert.equal((await call('b197-nachweis',{...complete,until:'2026-99-99'},true)).status,400);
 assert.equal((await call('b197-nachweis',{...complete,testDate:'2026-07-01'},true)).status,400);
 const initial=lib.initialDocumentValues('b197-nachweis',{id:'s',firstName:'Anna',lastName:'Test',birthDate:'1990-01-01',licenseClass:'B197',data:{}},[{kind:'b197_schaltung',eventDate:'2026-08-01',durationMinutes:450,quantity:10}]);assert.equal(initial.units,'10');assert.equal(initial.completed,undefined);
 const badRecord=lib.documentErrors('b196-dokumentation',{...complete,licenseIssued:'2010-01-01',vehicle:'Test',instructor:'Test'},true);assert(badRecord.some(x=>x.includes('Theorie')));assert(badRecord.some(x=>x.includes('Praxis')));
 console.log('PASS: class scope, input validation, partial drafts, completion gate, B197 limits, persistence preserving other data, no automatic attestation');
})().catch(e=>{console.error(e);process.exit(1)});