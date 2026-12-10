const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false,changeSecond=false,edgeReads=0;
function stmt(q,p=[]){return{_all(){return sql.prepare(q).all(...p)},bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){if(changeSecond&&q.includes('FROM "backup_edge"')&&q.includes('LIMIT')&&++edgeReads===2)sql.exec("UPDATE backup_edge SET txt='changed'");return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return {results:s._all()}});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db,DOCUMENTS:testBucket,FTG_ADMIN_EMAILS:"office@test.invalid",BREVO_API_KEY:"synthetic",BREVO_SENDER_EMAIL:"office@test.invalid"}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});




const os=require('node:os'),cp=require('node:child_process');let testBucket;
// In-memory R2 mit list(prefix/delimiter/cursor), get, head, put, delete.
function memoryBucket(){const store=new Map();const meta=(key,v)=>({key,size:v.bytes.length,etag:'e-'+v.n,version:'v'+v.n,uploaded:new Date('2026-12-01T10:00:00Z'),httpMetadata:{contentType:'application/octet-stream'},customMetadata:v.custom||{}});let n=0;
 return {store,async put(key,value){const bytes=typeof value==='string'?new TextEncoder().encode(value):new Uint8Array(value);store.set(key,{bytes,n:++n});},async get(key){const v=store.get(key);if(!v)return null;return {...meta(key,v),body:new Blob([v.bytes]).stream(),async arrayBuffer(){return v.bytes.slice().buffer},async text(){return new TextDecoder().decode(v.bytes)}}},async head(key){const v=store.get(key);return v?meta(key,v):null},async delete(keys){for(const k of [].concat(keys))store.delete(k)},
 async list({prefix='',cursor,limit=1000,delimiter}={}){const keys=[...store.keys()].filter(k=>k.startsWith(prefix)).sort();if(delimiter){const pre=new Set(),objs=[];for(const k of keys){const rest=k.slice(prefix.length),i=rest.indexOf(delimiter);if(i>=0)pre.add(prefix+rest.slice(0,i+1));else objs.push(k)}return {objects:objs.map(k=>meta(k,store.get(k))),delimitedPrefixes:[...pre],truncated:false}}const off=Number(cursor||0),page=keys.slice(off,off+limit);return {objects:page.map(k=>meta(k,store.get(k))),truncated:off+limit<keys.length,cursor:String(off+limit),delimitedPrefixes:[]}}};}
(async()=>{
 sql.exec("CREATE TABLE backup_heavy(id INTEGER PRIMARY KEY, data TEXT)");const heavy=sql.prepare('INSERT INTO backup_heavy VALUES(?,?)');for(let i=0;i<1200;i++)heavy.run(i,'Ä漢字🙂'.repeat(300));
 const bucket=memoryBucket();testBucket=bucket;await bucket.put('photos/Übung.png',new Uint8Array([0,255,4,7]));await bucket.put('belege/a.pdf','%PDF synthetic');
 const {nightlyBackupStep,listNightlyBackups,nightlyBackupZip,berlinClock,KEEP_BACKUPS}=load('lib/nightly-backup.ts');
 assert.deepEqual(berlinClock(new Date('2026-12-10T23:30:00Z')),{date:'2026-12-11',hour:0});
 assert.deepEqual(berlinClock(new Date('2026-07-10T23:30:00Z')),{date:'2026-07-11',hour:1});
 // Vor 01:00 Uhr Berlin passiert nichts.
 let r=await nightlyBackupStep(db,bucket,{now:new Date('2026-12-10T23:30:00Z')});assert.equal(r.status,'waiting');
 async function runDay(iso){let steps=0;do{r=await nightlyBackupStep(db,bucket,{now:new Date(iso),budgetMs:30});steps++;}while(r.status==='running'&&steps<5000);return steps;}
 const steps=await runDay('2026-12-11T00:05:00Z');assert.equal(r.status,'done',JSON.stringify(r));assert(steps>3,'mehrere Schritte');
 // Gleicher Tag: keine zweite Sicherung.
 r=await nightlyBackupStep(db,bucket,{now:new Date('2026-12-11T02:00:00Z')});assert.equal(r.status,'done');
 let list=await listNightlyBackups(bucket);assert.equal(list.complete.length,1);assert.equal(list.complete[0].files,2);
 // ZIP prüfen: Wiederherstellungswerkzeug muss sie akzeptieren.
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ftg-nightly-')),zip=path.join(temp,'n.zip'),dest=path.join(temp,'restored');
 fs.writeFileSync(zip,Buffer.from(await new Response(await nightlyBackupZip(bucket,'2026-12-11')).arrayBuffer()));
 const run=cp.spawnSync(process.env.PYTHON||'python3',['public/tools/ftg_restore_backup.py',zip,dest],{encoding:'utf8'});assert.equal(run.status,0,run.stderr+run.stdout);
 const report=JSON.parse(fs.readFileSync(path.join(dest,'Wiederherstellung-Pruefergebnis.json'),'utf8'));assert.equal(report.filesVerified,2);assert.equal(report.productionModified,false);
 // Nachtsicherungen selbst landen nie in der nächsten Sicherung.
 const {backupInventory}=load('lib/backup-server.ts');assert.equal((await backupInventory(db,bucket)).fileCount,2);
 // Zwölf weitere Tage: höchstens zehn bleiben, die ältesten werden gelöscht.
 for(let d=12;d<=23;d++)await runDay(`2026-12-${d}T00:10:00Z`);
 list=await listNightlyBackups(bucket);assert.equal(list.complete.length,KEEP_BACKUPS);assert.equal(list.complete[0].id,'2026-12-23');assert.equal(list.complete.at(-1).id,'2026-12-14');assert.equal(list.ids.length,KEEP_BACKUPS);
 // Änderung während der Sicherung: Lauf bricht ab statt eine falsche Sicherung zu speichern.
 r=await nightlyBackupStep(db,bucket,{now:new Date('2026-12-24T00:10:00Z'),budgetMs:30});sql.exec("UPDATE backup_heavy SET data='geändert' WHERE id=5");
 await runDay('2026-12-24T00:10:00Z');assert.equal(r.status,'failed');assert.equal((await listNightlyBackups(bucket)).complete.length,KEEP_BACKUPS);
 console.log('nightly backup ok',steps,'Schritte');
})().catch(e=>{console.error(e);process.exit(1)});
