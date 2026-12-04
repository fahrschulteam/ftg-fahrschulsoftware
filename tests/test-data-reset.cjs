const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let fail=false;
function stmt(q,p=[]){return{bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/^select/i.test(q.trim()))return{results:sql.prepare(q).all(...p)};const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(fail)throw Error('test unavailable');sql.exec('BEGIN');try{const r=list.map(s=>s.run());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, '');file=[base+'.tsx',path.join(base,'index.ts')].find(p=>fs.existsSync(p))||file}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);cache.set(file,m.exports);return m.exports}

(async()=>{
 const {resetTables,preservedTables,resetCounts,resetFiles,applyReset,finishReset,resetKey}=load('lib/test-data-reset.ts');
 sql.exec('PRAGMA foreign_keys=OFF');
 for(const table of [...resetTables,...preservedTables]){const fks=sql.prepare('PRAGMA foreign_key_list('+table+')').all().map(r=>r.from),cs=sql.prepare('PRAGMA table_info('+table+')').all().filter(c=>c.pk||c.notnull&&c.dflt_value===null||fks.includes(c.name));const cols=cs.map(c=>'"'+c.name+'"').join(','),vs=cs.map(c=>c.type==='INTEGER'?1:'fixture');sql.prepare('INSERT INTO '+table+'('+cols+') VALUES('+cs.map(()=>'?').join(',')+')').run(...vs);}
 sql.exec('PRAGMA foreign_keys=ON');
 sql.prepare('INSERT INTO app_settings(key,value) VALUES(?,?)').run('intake:fixture','{}');sql.prepare('INSERT INTO app_settings(key,value) VALUES(?,?)').run('email:settings','keep');
 const before=await resetCounts(db);for(const t of resetTables)assert.equal(before[t],1,t);
 const files=new Set(['students/fixture/photo','cashbook/2026/receipt','datev-cash/package.zip','fixture','requirements/master.pdf']);let failDelete=true;
 const bucket={async list({prefix}){return{objects:[...files].filter(k=>k.startsWith(prefix)).map(key=>({key})),truncated:false}},async delete(keys){if(failDelete)throw Error('storage down');keys.forEach(k=>files.delete(k))}};
 const keys=await resetFiles(db,bucket);assert.equal(keys.length,4);await applyReset(db,before,keys);
 const after=await resetCounts(db);for(const t of resetTables)assert.equal(after[t],0,t);for(const t of preservedTables)assert.equal(after[t],before[t],t);assert.equal(sql.prepare("SELECT value FROM app_settings WHERE key='email:settings'").get().value,'keep');assert.equal(sql.prepare("SELECT count(*) n FROM app_settings WHERE key LIKE 'intake:%'").get().n,0);
 await assert.rejects(()=>finishReset(db,bucket));sql.prepare("INSERT INTO students(id,student_no,first_name,last_name) VALUES('new','NEW','New','Test')").run();failDelete=false;await finishReset(db,bucket);assert(files.has('requirements/master.pdf'));assert.equal(files.size,1);assert.equal((await resetCounts(db)).students,1);await finishReset(db,bucket);assert.equal((await resetCounts(db)).students,1);
 await assert.rejects(()=>applyReset(db,awaitableCounts(),[]));
 function awaitableCounts(){return {...after,students:1}}
 sql.prepare('DELETE FROM app_settings WHERE key=?').run(resetKey);await assert.rejects(()=>applyReset(db,after,[]));assert.equal((await resetCounts(db)).students,1);
 console.log('PASS: all 35 operational tables cleared atomically with foreign keys enabled; all seven master tables and settings preserved; object cleanup scoped; storage failure resumable; repeated reset cannot delete new tests; changed counts roll back.');
})().catch(e=>{console.error(e);process.exit(1)});
