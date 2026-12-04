const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const objects=new Map();let db; const bindings={DOCUMENTS:{async put(k,b){objects.set(k,new Uint8Array(b))},async get(k){const b=objects.get(k);return b?{body:b,httpMetadata:{},async arrayBuffer(){return b.buffer}}:null},async delete(keys){for(const k of Array.isArray(keys)?keys:[keys])objects.delete(k)}}};
const cache=new Map();function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:bindings}:id==='@/db'?{rawDb:()=>db}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);cache.set(file,m.exports);return m.exports;}
const {cashCsv,cashColumns,isStudentCash,period}=load('lib/datev-cash.ts');const {claimCashPackage}=load('lib/datev-cash-store.ts');const {exportZip}=load('lib/export-zip.ts');
const base={id:'cash-1',entry_no:1,entry_date:'2026-09-20',kind:'einnahme',amount_cents:12345,receipt_no:'Q-2026-00001',description:'Barzahlung Müller; Test\nZeile',note:JSON.stringify({customerId:'student-1'}),datev_status:'nicht_exportiert',account:'1000',contra_account:'',status:'offen'};
const csv=cashCsv([base],'2026-09-01','2026-09-30','FTG-TEST');assert.equal(cashColumns.length,13);assert.equal(csv.split('\r\n')[1].split(';').length,13);assert.match(csv,/"\+123,45"/);assert.match(csv,/"2009"/);assert(!csv.includes('EXTF'));assert(!csv.includes('Müller;'));assert(!isStudentCash({...base,kind:'ausgabe'}));assert(!isStudentCash({...base,note:'{}'}));assert.throws(()=>period('2026-02-30','2026-02-30'));assert.throws(()=>period('2026-09-30','2026-10-01'));assert.throws(()=>cashCsv([base,base],'2026-09-01','2026-09-30','P'));assert.throws(()=>cashCsv([{...base,receipt_no:'bad;number'}],'2026-09-01','2026-09-30','P'));
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
function statement(query,params=[]){return {bind(...p){return statement(query,p)},async first(){return sql.prepare(query).get(...params)||null},async all(){return{results:sql.prepare(query).all(...params)}},run(){return{meta:{changes:Number(sql.prepare(query).run(...params).changes)}}}}}
db={prepare:statement,async batch(list){sql.exec('BEGIN');try{const result=list.map(s=>s.run());sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
function insert(row){const keys=Object.keys(row);sql.prepare(`INSERT INTO cash_entries(${keys.join(',')}) VALUES(${keys.map(()=>'?').join(',')})`).run(...Object.values(row));}
function pkg(id){return{id,packageNo:id,from:'2026-09-01',to:'2026-09-30',cashName:'Testkasse',objectKey:id,sha256:'test',actor:'test',snapshot:'{}'}}
(async()=>{
 insert(base);await claimCashPackage(db,pkg('p1'),[base]);assert.equal(sql.prepare('SELECT datev_status FROM cash_entries').get().datev_status,'vorbereitet');assert.equal(sql.prepare('SELECT verified FROM datev_cash_packages').get().verified,1);
 await assert.rejects(()=>claimCashPackage(db,pkg('p2'),[base]));assert.equal(sql.prepare('SELECT COUNT(*) n FROM datev_cash_packages').get().n,1);
 const second={...base,id:'cash-2',entry_no:2,receipt_no:'Q-2026-00002'};insert(second);sql.prepare('UPDATE cash_entries SET amount_cents=999 WHERE id=?').run(second.id);
 await assert.rejects(()=>claimCashPackage(db,pkg('changed'),[second]));assert.equal(sql.prepare('SELECT COUNT(*) n FROM datev_cash_items').get().n,1);assert.equal(sql.prepare('SELECT COUNT(*) n FROM datev_cash_packages').get().n,1);
 const zip=exportZip([{name:'Import.csv',bytes:new TextEncoder().encode(csv)},{name:'Belege/test.txt',bytes:new TextEncoder().encode('Müller')}]);assert.equal(new DataView(zip.buffer).getUint32(0,true),0x04034b50);fs.writeFileSync('../datev-test.zip',zip);
 const third={...base,id:'cash-3',entry_no:3,receipt_no:'Q-2026-00003'};insert(third);
 const api=load('app/api/datev/duo/route.ts'),id='11111111-1111-4111-8111-111111111111';
 const request=(body,method='POST')=>new Request('https://test/api/datev/duo',{method,headers:{'content-type':'application/json','oai-authenticated-user-email':'test@example.test'},body:JSON.stringify(body)});
 let r=await api.POST(request({id,from:'2026-09-01',to:'2026-09-30',cashName:'Büro'}));assert.equal(r.status,201);assert.equal(objects.size,2);
 r=await api.POST(request({id,from:'2026-09-01',to:'2026-09-30',cashName:'Büro'}));assert.equal(r.status,200);assert.equal(objects.size,2);
 r=await api.GET(new Request('https://test/api/datev/duo?id='+id));assert.equal(r.status,200);assert.match(await r.text(),/Q-2026-00003/);
 r=await api.PATCH(request({id,confirmed:false,confirmation:'Testimport'},'PATCH'));assert.equal(r.status,400);
 r=await api.PATCH(request({id,confirmed:true,confirmation:'Testimport abgeglichen'},'PATCH'));assert.equal(r.status,200);assert.equal(sql.prepare('SELECT status FROM datev_cash_packages WHERE id=?').get(id).status,'imported');assert.equal(sql.prepare('SELECT datev_status FROM cash_entries WHERE id=?').get(third.id).datev_status,'übertragen');
 r=await api.POST(request({id:'22222222-2222-4222-8222-222222222222',from:'2026-09-01',to:'2026-09-30',cashName:'Büro'}));assert.equal(r.status,400);
 assert.match(cashCsv([{...base,kind:'ausgabe',note:JSON.stringify({customerId:'s',reversalOf:'old'})}],'2026-09-01','2026-09-30','TEST'),/"-123,45"/);
 console.log('PASS: endpoint prepare, stored CSV/ZIP, retry idempotency, download, explicit import confirmation, exclusion after import, correction sign.');
 console.log('PASS: official 13-column format, signed cents, dates, escaping, payment selection, duplicate numbers, all migrations, atomic package claims, overlap protection and rollback after source changes; ZIP fixture written.');
})().catch(e=>{console.error(e);process.exit(1)});

