const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const n of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+n,'utf8'));
let beforeBatch,fail=false;function stmt(q,p=[]){return{bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},run(){if(/^SELECT/i.test(q))return{results:sql.prepare(q).all(...p),meta:{changes:0}};const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(beforeBatch){const f=beforeBatch;beforeBatch=null;f()}sql.exec('BEGIN');try{const r=list.map((s,i)=>{if(fail&&i===1)throw Error('injected failure');return s.run()});sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const objects=new Map(),bucket={async put(k,v){objects.set(k,v)},async delete(k){objects.delete(k)},async get(k){return objects.has(k)?{body:objects.get(k)}:null}};
let currentOfficeHeaders=new Headers();
const env={DB:db,DOCUMENTS:bucket,FTG_ADMIN_EMAILS:'office@example.test'},cache=new Map();function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env}:id==='next/headers'?{headers:async()=>currentOfficeHeaders}:id==='next/navigation'?{redirect(){throw Error('unexpected redirect')}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);cache.set(file,m.exports);return m.exports}
const s=load('lib/employee-receipts.ts'),mobile=load('app/api/receipt-mobile/route.ts'),office=load('app/api/receipt-access/route.ts'),policy=load('lib/access-policy.ts');
for(const id of ['a','b','inactive'])sql.prepare('INSERT INTO staff_members(id,employee_no,first_name,last_name,status) VALUES(?,?,?,?,?)').run(id,id,'Test',id,id==='inactive'?'inaktiv':'aktiv');
const req=(token='',action='',method='GET',body)=>new Request('https://test/api/receipt-mobile'+(action?'?action='+action:''),{method,headers:{cookie:token?'ftg_receipt_device='+token:'',origin:'https://test','content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
const count=t=>sql.prepare('SELECT count(*) n FROM '+t).get().n;
(async()=>{
 assert.equal(count('receipt_access'),0);await assert.rejects(()=>s.createReceiptPairing(db,'a'),/freischalten/);
 assert.equal((await mobile.GET(req())).status,401);
 const denied=await office.GET(new Request('https://test/api/receipt-access'));assert.equal(denied.status,401);
 assert.throws(()=>s.receiptSameOrigin(new Request('https://test/api',{method:'POST'})),/direkt/);
 await s.setReceiptAccess(db,'a',true);await s.setReceiptAccess(db,'b',true);await s.setReceiptAccess(db,'inactive',true);await assert.rejects(()=>s.createReceiptPairing(db,'inactive'),/freischalten/);
 const stale=await s.createReceiptPairing(db,'a'),pair=await s.createReceiptPairing(db,'a');await assert.rejects(()=>s.connectReceiptDevice(db,stale.code,'Handy'),/abgelaufen/);
 const token=await s.connectReceiptDevice(db,pair.code,'Handy');await assert.rejects(()=>s.connectReceiptDevice(db,pair.code,'second'),/abgelaufen/);assert.equal(count('receipt_devices'),1);
 const person=await s.receiptDevice(db,req(token));assert.equal(person.staff_id,'a');
 const file=new File([new Uint8Array([255,216,255,42])],'probe.jpg',{type:'image/jpeg'});
 const first=await s.submitEmployeeReceipt(db,bucket,person,file);assert.equal(first.duplicate,false);assert.equal(count('ftg_receipts'),1);assert.equal(count('ftg_receipt_events'),1);assert.equal(objects.size,2);
 const repeat=await s.submitEmployeeReceipt(db,bucket,person,file);assert.equal(repeat.id,first.id);assert.equal(repeat.duplicate,true);assert.equal(count('receipt_submissions'),1);assert.equal(objects.size,2);
 const pairB=await s.createReceiptPairing(db,'b'),tokenB=await s.connectReceiptDevice(db,pairB.code,'B');const listB=await(await mobile.GET(req(tokenB))).json();assert.equal(listB.receipts.length,0);
 const listA=await(await mobile.GET(req(token))).json();assert.equal(listA.receipts.length,1);assert.equal(listA.receipts[0].filename,'probe.jpg');assert.equal(listA.receipts[0].receiptId,undefined);
 // A second employee can submit the same original without learning office data or creating duplicate receipts.
 const personB=await s.receiptDevice(db,req(tokenB));await s.submitEmployeeReceipt(db,bucket,personB,new File([await file.arrayBuffer()],'other-name.jpg'));assert.equal(count('ftg_receipts'),1);assert.equal(count('receipt_submissions'),2);assert.equal(objects.size,3);

 const proofApi=load('lib/receipt-proof.ts');const originalId=listA.receipts[0].id;
 assert.equal(listA.receipts[0].checkedAt,null);assert.equal(listA.receipts[0].hasOriginal,true);
 assert.equal((await mobile.GET(new Request('https://test/api/receipt-mobile?action=proof&id='+originalId,{headers:{cookie:'ftg_receipt_device='+token}}))).status,409);
 assert.equal((await mobile.GET(new Request('https://test/api/receipt-mobile?action=original&id='+originalId,{headers:{cookie:'ftg_receipt_device='+tokenB}}))).status,404);
 const reviewed={merchant:'Test-Fahrzeugpflegepark <script>',date:'2026-10-25',gross:'24.90',currency:'EUR'};
 sql.prepare("INSERT INTO ftg_receipt_events(id,receipt_id,owner,action,data,created_at) VALUES(?,?,'office','confirmed',?,?)").run('proof-event',first.id,JSON.stringify(reviewed),'2026-10-25T10:00:00Z');
 sql.prepare("UPDATE ftg_receipts SET status='confirmed',data=? WHERE id=?").run(JSON.stringify({...reviewed,merchant:'Later change must not alter check snapshot'}),first.id);
 const verified=(await(await mobile.GET(req(token))).json()).receipts[0];assert.equal(verified.merchant,reviewed.merchant);assert.equal(verified.gross,'24.90');assert.equal(verified.checkedAt,'2026-10-25T10:00:00Z');
 const proofResponse=await mobile.GET(new Request('https://test/api/receipt-mobile?action=proof&id='+originalId,{headers:{cookie:'ftg_receipt_device='+token}}));assert.equal(proofResponse.status,200);const html=await proofResponse.text();assert.match(html,/Test-Fahrzeugpflegepark &lt;script&gt;/);assert.match(html,/keine Erstattung/);assert.match(html,/24,90 EUR/);assert.doesNotMatch(html,/<script>/);

 const datev=load('lib/receipt-datev-status.ts');const frozenBefore=sql.prepare('SELECT data,sha,status FROM ftg_receipts WHERE id=?').get(first.id);
 assert.equal(verified.datevAt,null);
 await assert.rejects(()=>datev.recordReceiptDatev(db,first.id,{revision:0,received:true,confirmed:false},'office@example.test'),/ausdrücklich/);
 await datev.recordReceiptDatev(db,first.id,{revision:0,received:true,confirmed:true,reference:'DATEV-TEST'},'office@example.test');
 const afterDatev=(await(await mobile.GET(req(token))).json()).receipts[0];assert.ok(afterDatev.datevAt);assert.deepEqual(sql.prepare('SELECT data,sha,status FROM ftg_receipts WHERE id=?').get(first.id),frozenBefore);
 assert.equal(sql.prepare("SELECT count(*) n FROM ftg_receipt_events WHERE action='datev_received'").get().n,1);
 await assert.rejects(()=>datev.recordReceiptDatev(db,first.id,{revision:0,received:true,confirmed:true},'office@example.test'),/inzwischen/);
 assert.equal((await datev.recordReceiptDatev(db,first.id,{revision:1,received:true,confirmed:true},'office@example.test')).already,true);
 await assert.rejects(()=>datev.recordReceiptDatev(db,first.id,{revision:1,received:false,confirmed:true,reason:''},'office@example.test'),/Grund/);
 await datev.recordReceiptDatev(db,first.id,{revision:1,received:false,confirmed:true,reason:'Falscher Beleg bestätigt'},'office@example.test');
 assert.equal((await(await mobile.GET(req(token))).json()).receipts[0].datevAt,null);assert.equal(sql.prepare("SELECT count(*) n FROM ftg_receipt_events WHERE action IN ('datev_received','datev_corrected')").get().n,2);
 fail=true;await assert.rejects(()=>datev.recordReceiptDatev(db,first.id,{revision:2,received:true,confirmed:true},'office@example.test'),/injected/);fail=false;assert.equal(sql.prepare('SELECT revision FROM ftg_receipts WHERE id=?').get(first.id).revision,2);
 assert.equal((await(await mobile.GET(req(token))).json()).receipts[0].datevAt,null);
 await datev.recordReceiptDatev(db,first.id,{revision:2,received:true,confirmed:true},'office@example.test');
 const confirmedAgain=(await(await mobile.GET(req(token))).json()).receipts[0];assert.ok(confirmedAgain.datevAt);
 assert.equal(datev.receiptDatevAt(JSON.stringify({action:'datev_received',at:new Date().toISOString(),data:JSON.stringify({method:'manual',actor:'test',sha:'wrong'})}),'different'),null);

 const officeReceipts=load('app/api/receipts/[[...parts]]/route.ts');
 const officeRequest=()=>new Request('https://test/api/receipts/'+first.id+'/datev-status',{method:'POST',headers:{origin:'https://test','content-type':'application/json'},body:JSON.stringify({revision:3,received:false,confirmed:true,reason:'Local API test correction'})});
 assert.equal((await officeReceipts.POST(officeRequest())).status,401);
 currentOfficeHeaders=new Headers({'oai-authenticated-user-id':'office-test','oai-authenticated-user-email':'office@example.test'});
 const officeReply=await officeReceipts.POST(officeRequest());assert.equal(officeReply.status,200);assert.equal((await officeReply.json()).receipt.datevAt,null);
 const statusHistory=await officeReceipts.GET(new Request('https://test/api/receipts/'+first.id+'/datev-status'));assert.equal(statusHistory.status,200);assert.equal((await statusHistory.json()).history[0].action,'datev_corrected');
 await datev.recordReceiptDatev(db,first.id,{revision:4,received:true,confirmed:true},'office@example.test');
 const officeList=await officeReceipts.GET(new Request('https://test/api/receipts'));assert.equal(officeList.status,200);assert.ok((await officeList.json()).receipts[0].datevAt);
 currentOfficeHeaders=new Headers();
 // Mobile devices have no endpoint for marking an import or correcting office history.
 assert.equal((await mobile.POST(req(token,'datev-status','POST',{revision:3,received:true,confirmed:true}))).status,405);
 const original=await mobile.GET(new Request('https://test/api/receipt-mobile?action=original&id='+originalId,{headers:{cookie:'ftg_receipt_device='+token}}));assert.equal(original.status,200);assert.deepEqual(new Uint8Array(await original.arrayBuffer()),new Uint8Array(await file.arrayBuffer()));
 const driverToken='b'.repeat(64);sql.prepare('INSERT INTO mobile_devices(id,staff_id,token_hash,name) VALUES(?,?,?,?)').run('driver-a','a',await s.receiptHash(driverToken),'Test');
 const driverResponse=await mobile.GET(new Request('https://test/api/receipt-mobile?action=driver-status',{headers:{authorization:'Bearer '+driverToken}}));assert.equal(driverResponse.status,200);assert.equal((await driverResponse.json()).latest.merchant,reviewed.merchant);
 assert.equal((await mobile.GET(new Request('https://test/api/receipt-mobile?action=driver-status'))).status,401);
 const driverList=await mobile.GET(new Request('https://test/api/receipt-mobile',{headers:{authorization:'Bearer '+driverToken}}));assert.equal(driverList.status,200);assert.equal((await driverList.json()).receipts.length,1);
 const driverOriginal=await mobile.GET(new Request('https://test/api/receipt-mobile?action=original&id='+originalId,{headers:{authorization:'Bearer '+driverToken}}));assert.equal(driverOriginal.status,200);
 const badDriverWithValidCookie=await mobile.GET(new Request('https://test/api/receipt-mobile',{headers:{authorization:'Bearer '+'f'.repeat(64),cookie:'ftg_receipt_device='+token}}));assert.equal(badDriverWithValidCookie.status,401);
 const form=new FormData();form.append('file',file);const driverUpload=await mobile.POST(new Request('https://test/api/receipt-mobile?action=upload',{method:'POST',headers:{origin:'https://test',authorization:'Bearer '+driverToken},body:form}));assert.equal(driverUpload.status,201);assert.equal((await driverUpload.json()).duplicate,true);

 const legacy=proofApi.receiptProof({id:originalId,filename:'old.jpg',createdAt:'2026-10-25',status:'confirmed',submittedBy:'Test',sourceKey:'',sourceMime:'',checkedAt:null,checkedData:null});assert.equal(legacy.status,'submitted');assert.equal(legacy.hasOriginal,false);
 assert.equal((await mobile.POST(req(token,'book','POST',{}))).status,405);
 await assert.rejects(()=>s.submitEmployeeReceipt(db,bucket,person,new File(['<svg/>'],'evil.jpg')),/JPG/);assert.equal(objects.size,3);
 fail=true;await assert.rejects(()=>s.submitEmployeeReceipt(db,bucket,person,new File([new Uint8Array([255,216,255,44])],'failure.jpg')),/injected/);fail=false;assert.equal(objects.size,3);assert.equal(count('ftg_receipts'),1);
 beforeBatch=()=>sql.prepare('UPDATE receipt_access SET enabled=0 WHERE staff_id=?').run('a');await assert.rejects(()=>s.submitEmployeeReceipt(db,bucket,person,new File([new Uint8Array([255,216,255,45])],'revoked.jpg')),/deaktiviert/);assert.equal(objects.size,3);assert.equal(count('ftg_receipts'),1);
 await s.setReceiptAccess(db,'b',false);await assert.rejects(()=>s.receiptDevice(db,req(tokenB)),/freigegeben/);assert.equal(count('ftg_receipts'),1);await s.setReceiptAccess(db,'b',true);await assert.rejects(()=>s.receiptDevice(db,req(tokenB)),/freigegeben/);
 const expired=await s.createReceiptPairing(db,'b');sql.exec("UPDATE receipt_pairings SET expires_at='2000-01-01'");await assert.rejects(()=>s.connectReceiptDevice(db,expired.code,'expired'),/abgelaufen/);
 assert.match(s.receiptSessionCookie(token),/HttpOnly; Secure; SameSite=Strict/);assert.match(s.receiptSessionCookie(token),/Path=\/api\/receipt-mobile/);
 assert.equal(policy.isPublicPortalPath('/api/receipt-mobile','POST'),true);for(const p of ['/api/receipt-access','/api/receipts','/api/receipts/x/file'])assert.equal(policy.isPublicPortalPath(p,'GET'),false);
 console.log('PASS: default-deny, office-only management, one-use/expired/replaced QR, scoped cookies, own-only list, valid upload, deduplication, attribution, DB failure rollback and R2 cleanup, revocation race, inactive staff, immutable original copies, checked merchant/date/amount snapshot, own-only proof and original download, escaped proof HTML, driver identity and permission, legacy-safe status, no booking or external calls.');
})().catch(e=>{console.error(e);process.exit(1)});
