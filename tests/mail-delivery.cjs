const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db,FTG_ADMIN_EMAILS:"office@test.invalid",BREVO_API_KEY:"test"}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});



(async()=>{
const {confirmedDelivery,confirmedSmsDelivery,refreshDeliveryStatus}=load('lib/mail-delivery.ts');const event={event:'delivered',messageId:'<test>',email:'a@test.invalid',date:'2026-09-22T10:00:00Z'};
assert.equal(confirmedDelivery([event],'<test>','a@test.invalid'),'2026-09-22T10:00:00.000Z');
for(const patch of [{event:'opened'},{event:'request'},{messageId:'other'},{email:'other@test.invalid'},{date:'bad'}])assert.equal(confirmedDelivery([{...event,...patch}],'<test>','a@test.invalid'),'');
sql.exec("INSERT INTO communication_messages(id,student_id,channel,status,provider_message_id,recipient) VALUES('mail','s','email','versendet','<test>','a@test.invalid'),('other','other','email','versendet','<other>','other@test.invalid');");
let calls=0;global.fetch=async url=>{calls++;assert.equal(new URL(url).searchParams.get('event'),'delivered');return Response.json({events:[event]})};
await refreshDeliveryStatus('s');assert.equal(calls,1);assert.equal(sql.prepare("SELECT delivered_at FROM communication_messages WHERE id='mail'").get().delivered_at,event.date.replace('Z','.000Z'));assert.equal(sql.prepare("SELECT delivered_at FROM communication_messages WHERE id='other'").get().delivered_at,'');
await refreshDeliveryStatus('s');assert.equal(calls,1);
sql.exec("UPDATE communication_messages SET delivered_at='',delivery_checked_at='' WHERE id='mail'");global.fetch=async()=>{throw Error('timeout')};await refreshDeliveryStatus('s');assert.equal(sql.prepare("SELECT delivered_at FROM communication_messages WHERE id='mail'").get().delivered_at,'');
const smsEvent={event:'delivered',messageId:'sms-test',phoneNumber:'491701234567',date:'2026-10-25T10:00:00Z'};
assert.equal(confirmedSmsDelivery([smsEvent],'sms-test','0170 1234567'),'2026-10-25T10:00:00.000Z');
for(const patch of [{event:'accepted'},{event:'sent'},{messageId:'other'},{phoneNumber:'491701234568'},{date:'bad'}])assert.equal(confirmedSmsDelivery([{...smsEvent,...patch}],'sms-test','01701234567'),'');
sql.exec("INSERT INTO communication_messages(id,student_id,channel,status,provider_message_id,recipient,related_contract_id) VALUES('sms','s','sms','versendet','sms-test','01701234567','rate:test');");
global.fetch=async url=>{const u=new URL(url);assert(u.pathname.includes('transactionalSMS'));assert.equal(u.searchParams.get('phoneNumber'),'491701234567');return Response.json({events:[smsEvent]})};
await refreshDeliveryStatus(undefined,true);assert.equal(sql.prepare("SELECT delivered_at FROM communication_messages WHERE id='sms'").get().delivered_at,'2026-10-25T10:00:00.000Z');
sql.exec("UPDATE communication_messages SET delivered_at='',delivery_checked_at='' WHERE id='sms'");global.fetch=async()=>new Response('',{status:403});await refreshDeliveryStatus(undefined,true);assert.equal(sql.prepare("SELECT delivered_at FROM communication_messages WHERE id='sms'").get().delivered_at,'');
console.log('PASS delivery: exact ID/recipient, delivered only, persisted, cached, student scope and provider timeout');
})().catch(e=>{console.error(e);process.exit(1)});
