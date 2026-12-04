const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false,changeSecond=false,edgeReads=0;
function stmt(q,p=[]){return{_all(){return sql.prepare(q).all(...p)},bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){if(changeSecond&&q.includes('FROM "backup_edge"')&&q.includes('LIMIT')&&++edgeReads===2)sql.exec("UPDATE backup_edge SET txt='changed'");return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return {results:s._all()}});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db,FTG_ADMIN_EMAILS:"office@test.invalid",BREVO_API_KEY:"synthetic",BREVO_SENDER_EMAIL:"office@test.invalid"}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});



const os=require('node:os'),cp=require('node:child_process');

(async()=>{
 const {createBackup}=load('lib/backup-server.ts');
 sql.exec(`CREATE TABLE backup_scale(id INTEGER PRIMARY KEY, data TEXT); WITH RECURSIVE seq(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM seq WHERE x<364812) INSERT INTO backup_scale SELECT x,json_object('row',x,'unknown','Unicode Ä漢字🙂 and app-specific fields stay complete') FROM seq;`);
 const empty={async list(){return {objects:[],truncated:false}},async get(){throw Error('no objects')}};
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ftg-backup-scale-')),file=path.join(temp,'scale.zip'),fd=fs.openSync(file,'wx');let bytes=0;
 try{for await(const chunk of await createBackup(db,empty,'synthetic-scale-only')){fs.writeSync(fd,chunk);bytes+=chunk.length;}}finally{fs.closeSync(fd)}
 const python='C:/Users/Thorsten Dell/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';const r=cp.spawnSync(python,['public/tools/ftg_restore_backup.py',file,path.join(temp,'restored')],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);const report=JSON.parse(fs.readFileSync(path.join(temp,'restored','Wiederherstellung-Pruefergebnis.json'),'utf8'));assert.equal(report.tables.find(t=>t.name==='backup_scale').rows,364812);assert(report.rowCount>=364812);assert.equal(report.complete,true);console.log('PASS streaming scale: 364812 synthetic rows, all values restored and compared, ZIP bytes '+bytes+'.');
})().catch(e=>{console.error(e);process.exit(1)});
