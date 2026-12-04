const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let conflict=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(conflict)sql.exec("UPDATE vehicles SET updated_at='changed' WHERE id='car'");sql.exec('BEGIN');try{const result=list.map(s=>s.run());sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db,FTG_ADMIN_EMAILS:"office@test.invalid",BREVO_API_KEY:"synthetic",BREVO_SENDER_EMAIL:"office@test.invalid"}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}

(async()=>{
  const {POST}=load('app/api/vehicles/complete-stock/route.ts');
  sql.exec("INSERT INTO vehicles(id,plate,brand,model,fleet_since) VALUES('car','FTG-AB 1','Audi','Q3','2024-01-01')");
  const rows=[
    {plate:'FTG-ZY 2',brand:'MAN',model:'Test',vehicleType:'Lkw',licenseClasses:['C'],status:'inaktiv',fleetSince:'2025-01-02',plannedFleetEnd:''},
    {plate:'FTG AB 1',brand:'Audi',model:'Q3',vehicleType:'Pkw',licenseClasses:['B'],status:'aktiv',fleetSince:'2026-01-01',plannedFleetEnd:'2028-01-01'}
  ];
  const call=(body,headers={})=>POST(new Request('https://test.invalid/api/vehicles/complete-stock',{method:'POST',headers:{origin:'https://test.invalid','oai-authenticated-user-email':'office@test.invalid',...headers},body:JSON.stringify(body)}));
  assert.equal((await call({rows},{origin:'https://wrong.invalid'})).status,403);
  assert.equal((await call({rows},{'oai-authenticated-user-email':'other@test.invalid'})).status,403);
  assert.equal((await call({rows:[rows[0],{...rows[0],plate:'FTG ZY 2'}]})).status,400);
  let preview=await (await call({rows})).json();
  assert.deepEqual(preview.preview.map(r=>r.kind),['add','dates']);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM vehicles').get().n,1);
  conflict=true;
  assert.equal((await call({rows,revision:preview.revision})).status,409);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM vehicles').get().n,1);
  conflict=false;
  preview=await (await call({rows})).json();
  assert.deepEqual(await (await call({rows,revision:preview.revision})).json(),{added:1,completed:1});
  const old=sql.prepare("SELECT * FROM vehicles WHERE id='car'").get();
  assert.equal(old.fleet_since,'2024-01-01');assert.equal(old.planned_fleet_end,'2028-01-01');
  const fresh=sql.prepare("SELECT * FROM vehicles WHERE plate='FTG-ZY 2'").get();
  assert.equal(fresh.status,'inaktiv');assert.equal(fresh.transmission,'Nicht hinterlegt');assert.equal(fresh.branch,'Nicht hinterlegt');assert.equal(fresh.fleet_since,'2025-01-02');
  assert.equal(sql.prepare("SELECT count(*) AS n FROM audit_logs WHERE action='complete_stock'").get().n,1);
  assert.equal((await call({rows,revision:preview.revision})).status,409);
  console.log('PASS vehicle stock: office and origin restrictions, duplicate rejection, safe dates, atomic rollback, audit and replay protection');
})().catch(e=>{console.error(e);process.exitCode=1});
