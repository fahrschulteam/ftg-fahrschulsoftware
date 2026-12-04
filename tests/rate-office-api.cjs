const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false,beforeBatch=null;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/\bRETURNING\b/i.test(q)){const results=sql.prepare(q).all(...p);return{results,meta:{changes:Number(sql.prepare('SELECT changes() n').get().n)}}}const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(beforeBatch){const f=beforeBatch;beforeBatch=null;f()}if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const runtimeEnv={DB:db,BREVO_API_KEY:'test-only',BREVO_SENDER_EMAIL:'office@example.test'};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:runtimeEnv}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});




const api=load('app/api/installments/route.ts'),{allocateRates,berlinToday,nextTenth}=load('lib/installment-dates.ts'),{runInstallmentReminders}=load('lib/installment-reminders.ts'),{refreshInstallmentAgreementState}=load('lib/payments.ts');
const today=berlinToday(),first=nextTenth(),month=(d,n)=>{const x=new Date(d+'T12:00:00Z');return new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+n,10,12)).toISOString().slice(0,10)};
const get=async(asOf=today)=>(await(await api.GET(new Request('https://test/api?asOf='+asOf))).json()).agreements;
const create=async(extra={})=>{const id=crypto.randomUUID();assert.equal((await api.POST(request({id,studentId:'s',basis:'vorauszahlung',phase:'vor',totalCents:30000,depositCents:0,rateCents:10000,firstDueDate:first,reference:'Fahrausbildung',...extra}))).status,201);return (await get()).find(p=>p.id===id)};
const shift=(p,r,extra={})=>api.PUT(request({id:p.id,action:'defer-rate',rateId:r.id,revision:r.revision,newDueDate:month(r.dueDate,3),reason:'Mit Zahlungspflichtigem vereinbart',agreedOn:today,confirm:true,...extra},'PUT'));
const office=load('app/api/installments/office/route.ts');
(async()=>{
 sql.exec("INSERT INTO students(id,student_no,first_name,last_name,status,data) VALUES('s','TEST','Anna','Test','aktiv','{}')");
 const p=await create({totalCents:10000}),rate=p.installments[0];
 const day=n=>new Date(Date.parse(today+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
 sql.prepare('UPDATE installment_schedule SET due_date=? WHERE id=?').run(day(-20),rate.id);
 sql.prepare('UPDATE installment_agreements SET signed_on=?,recipient_name=?,recipient_address=? WHERE id=?').run(day(-30),'Anna Test','Testweg 1',p.id);
 sql.prepare("INSERT INTO app_settings(key,value,updated_at) VALUES(?, '{\"status\":\"versendet\"}',?)").run('rate-reminder:'+rate.id+':email',day(-10));
 const state=async()=>{const p=(await get()).find(p=>p.id===rate.agreementId)|| (await get()).find(x=>x.id===pId);return p.installments.find(r=>r.id===rate.id).office;};
 const pId=p.id;
 const act=async(action,extra={})=>{const f=await state();return office.POST(request({planId:p.id,rateId:rate.id,revision:0,version:f.version,amountCents:f.amountCents,paymentChecked:true,action,deadline:day(14),...extra}));};
 assert.equal((await act('draft',{paymentChecked:false})).status,400);
 assert.equal((await act('draft',{amountCents:999})).status,409);
 assert.equal((await act('draft')).status,200);assert.equal((await state()).stage,'draft');
 assert.equal((await act('draft',{version:''})).status,409);
 assert.equal((await act('handoff',{note:'Review'})).status,409);
 assert.equal((await act('sent',{sentOn:today,channel:'Brief',note:''})).status,400);
 assert.equal((await act('sent',{sentOn:today,channel:'Brief',note:'Beleg 1'})).status,200);assert.equal((await state()).stage,'deadline');
 assert.equal((await act('draft')).status,409);
 assert.equal((await act('hold',{note:'Telefonische Absprache',deadline:day(3)})).status,200);
 await api.PUT(request({id:p.id,action:'receipt',receiptId:crypto.randomUUID(),paymentDate:today,amountCents:10000,reference:'Bank'},'PUT'));
 assert.equal((await state()).stage,'paid');assert.equal((await act('hold',{note:'Test'})).status,409);
 console.log('PASS office API: current payment confirmation, stale balance/version, draft, recorded dispatch, waiting period, contact follow-up and settled protection');
})().catch(e=>{console.error(e);process.exitCode=1});
