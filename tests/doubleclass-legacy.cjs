// Doppelklassen-Liste: übernommene Prüfungen und Fahrstunden aus Fahrschuloffice müssen zählen.
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
function stmt(q,p=[]){return{bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){const r=[];for(const s of list)r.push(await s.all());return r}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/,'');file=[base,base+'.tsx',path.join(base,'index.ts')].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile())||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);cache.set(file,m.exports);return m.exports}
(async()=>{
const student=(id,classes,status='aktiv')=>sql.prepare("INSERT INTO students(id,student_no,first_name,last_name,branch,license_class,status,data) VALUES(?,?,'V',?,'Darme(Lingen)',?,?,?)").run(id,'N'+id,id,classes[0],status,JSON.stringify({licenseClasses:classes}));
const training=(sid,c,drives,exams)=>sql.prepare('INSERT INTO legacy_trainings(id,student_id,source_student_id,license_class,training_progress) VALUES(?,?,?,?,?)').run(sid+c,sid,sid,c,JSON.stringify({Fahrstunden:drives.map(d=>({Datum:d,Art:'Übungsfahrt',DauerInMinuten:45})),Praxispruefungen:exams.map(([d,e])=>({Datum:d,Ergebnis:e,Art:'Praxis'}))}));
student('offen',['B','BE']);training('offen','B',['01.05.2026 08:00'],[['02.06.2026 08:00','NichtBestanden'],['30.06.2026 08:00','Bestanden']]);training('offen','BE',[],[]);
student('begonnen',['B','BE']);training('begonnen','B',[],[['30.06.2026 08:00','Bestanden']]);training('begonnen','BE',['01.05.2026 08:00'],[]);
student('ohne',['B','BE']);training('ohne','B',['01.05.2026 08:00'],[['30.06.2026 08:00','NichtBestanden']]);
student('eine',['B']);training('eine','B',[],[['30.06.2026 08:00','Bestanden']]);
student('alt',['B','A'],'archiviert');training('alt','B',[],[['30.06.2026 08:00','Bestanden']]);
const {GET}=load('app/api/reports/lists/route.ts');
const ids=async q=>{const r=await GET(new Request('https://test/api/reports/lists?kind=doubleclass&'+q));assert.equal(r.status,200);return (await r.json()).rows};
const active=await ids('scope=active');assert.deepEqual(active.map(r=>r.id),['offen']);assert.equal(active[0].cells[1],'B · 30.06.2026');assert.equal(active[0].cells[2],'BE');assert.equal(active[0].cells[5],'–');
assert.deepEqual((await ids('scope=all')).map(r=>r.id).sort(),['alt','offen']);
assert.deepEqual((await ids('scope=archived')).map(r=>r.id),['alt']);
console.log('PASS Doppelklassen: Altbestand aus Fahrschuloffice wird berücksichtigt');
})().catch(e=>{console.error(e);process.exit(1)});
