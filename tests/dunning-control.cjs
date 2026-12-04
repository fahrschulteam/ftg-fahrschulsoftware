const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/\bRETURNING\b/i.test(q)){const results=sql.prepare(q).all(...p);return{results,meta:{changes:Number(sql.prepare('SELECT changes() n').get().n)}}}const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const runtimeEnv={DB:db,BREVO_API_KEY:'test-only',BREVO_SENDER_EMAIL:'office@example.test'};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:runtimeEnv}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});



const api=load('app/api/dunning/route.ts'),{dunningOverview}=load('lib/dunning.ts'),{berlinToday}=load('lib/installment-dates.ts'),{plusDays}=load('lib/dunning-labels.ts');
const today=berlinToday(),past=plusDays(today,-20),due=plusDays(today,-16),deadline=plusDays(today,7);
let sent=[];global.fetch=async(url,init)=>{assert(String(url).startsWith('https://api.brevo.com/'));const b=JSON.parse(init.body);assert.equal(b.to[0].email,'payer@example.test');sent.push(b);return Response.json({messageId:'mock-'+sent.length})};
const act=(invoiceId,action,extra={})=>api.POST(request({invoiceId,action,...extra}));
const get=async id=>(await dunningOverview()).rows.find(r=>r.id===id);
const prepare=(id,extra={})=>act(id,'prepare',{id:crypto.randomUUID(),stage:'reminder',deadline,...extra});
const send=(id,letter)=>act(id,'email',{id:letter,recipientEmail:'payer@example.test',confirm:true});
(async()=>{
 for(const id of ['s','p','q'])sql.prepare("INSERT INTO students(id,student_no,first_name,last_name,email,data) VALUES(?,?,?,'Test','student@example.test','{}')").run(id,id,id);
 const ins=sql.prepare("INSERT INTO invoices(id,invoice_no,student_id,recipient,recipient_address,issue_date,service_date,due_date,items,net_amount_cents,tax_amount_cents,gross_amount_cents,status) VALUES(?,?,?,'Test Eltern','Testweg 1\n12345 Testort',?,?,?,'[]',10000,0,10000,'offen')");
 for(const [id,student] of [['i','s'],['j','q'],['r','p']])ins.run(id,'RE-TEST-'+id,student,past,past,due);
 sql.prepare("INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents) VALUES('paid','bank','i',1000)").run();
 sql.prepare("INSERT INTO app_settings(key,value) VALUES('invoice_issuer_details',?)").run(JSON.stringify({name:'FTG Test',street:'Testweg 3',city:'12345 Testort',iban:'DE89370400440532013000'}));
 const original=sql.prepare("SELECT * FROM invoices WHERE id='i'").get();
 assert.equal((await api.GET(new Request('https://test/api/dunning'))).status,200);assert.equal(sql.prepare('SELECT count(*) n FROM dunning_letters').get().n,0);assert.equal(sent.length,0);
 assert.equal((await get('i')).openCents,9000);assert.equal((await get('i')).email,'');
 assert.equal((await prepare('i')).status,409);assert.equal((await act('i','check')).status,200);
 let response=await prepare('i');assert.equal(response.status,201,await response.clone().text());let id=(await response.json()).id;
 let letter=sql.prepare('SELECT * FROM dunning_letters WHERE id=?').get(id),snapshot=JSON.parse(letter.snapshot);assert.equal(snapshot.openCents,9000);assert(snapshot.text.includes('90,00'));assert(snapshot.text.includes('0,00 €'));assert.equal((await prepare('i')).status,409);
 assert.equal((await act('i','hold',{disputed:true,reason:'Forderung wird geprüft'})).status,200);assert.equal((await send('i',id)).status,409);assert.equal(sent.length,0);
 await act('i','hold',{disputed:false,holdUntil:'',reason:''});await act('i','check');
 sql.prepare("INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents) VALUES('more','bank-more','i',500)").run();assert.equal((await send('i',id)).status,409);assert.equal(sent.length,0);assert.equal((await act('i','void',{id})).status,200);await act('i','check');
 response=await prepare('i');assert.equal(response.status,201);id=(await response.json()).id;assert.equal(JSON.parse(sql.prepare('SELECT snapshot FROM dunning_letters WHERE id=?').get(id).snapshot).openCents,8500);
 assert.equal((await act('i','email',{id,recipientEmail:'payer@example.test',confirm:false})).status,400);assert.equal((await send('i',id)).status,200);assert.equal(sent.length,1);assert.equal((await send('i',id)).status,409);assert.equal(sent.length,1);assert((await get('i')).blocked.includes('Antwortfrist'));
 assert.deepEqual(sql.prepare("SELECT * FROM invoices WHERE id='i'").get(),original);
 // Existing standalone installment arrangement also suppresses whole-invoice dunning.
 sql.prepare("INSERT INTO installment_agreements(id,student_id,invoice_id,total_cents,rate_cents,first_due_date,monthly_day,rate_count,status,basis) VALUES('plan','p','',10000,1000,?,10,10,'pausiert','vorauszahlung')").run(deadline);
 sql.prepare("UPDATE installment_agreements SET status='bezahlt' WHERE id='plan'").run();assert.equal((await get('r')).planId,'');sql.prepare("UPDATE installment_agreements SET status='pausiert' WHERE id='plan'").run();
 assert((await get('r')).planId);await act('r','check');assert.equal((await prepare('r')).status,409);
 // Provider timeout cannot trigger an automatic duplicate retry or discard.
 await act('j','check');response=await prepare('j');id=(await response.json()).id;global.fetch=async()=>{sent.push('timeout');throw Error('timeout')};assert.equal((await send('j',id)).status,502);assert.equal((await send('j',id)).status,409);assert.equal((await act('j','void',{id})).status,409);assert.equal(sent.length,2);
 assert.equal((await act('j','resolve-not-sent',{id,note:'Ungeprüft',confirm:false})).status,400);
 assert.equal((await act('j','record',{id,sentOn:today,note:'Beim Versanddienst geprüft: Nachricht angenommen'})).status,200);assert.equal(sent.length,2);
 // A later stage needs actual documented dispatch and expiry of its response deadline.
 sql.prepare('UPDATE dunning_letters SET deadline=? WHERE id=?').run(plusDays(today,-1),id);assert.equal((await get('j')).nextStage,'first');assert.equal((await prepare('j',{stage:'final'})).status,400);
 response=await prepare('j',{stage:'first'});assert.equal(response.status,201);id=(await response.json()).id;assert.equal((await act('j','record',{id,sentOn:plusDays(today,1),note:'Post'})).status,400);
 await act('j','void',{id});await act('j','hold',{holdUntil:deadline,reason:'Genehmigte Stundung'});await act('j','check');assert.equal((await prepare('j',{stage:'first'})).status,409);
 // Date validity: due today is not overdue, paid invoice cannot be dunned.
 sql.prepare("UPDATE invoices SET due_date=? WHERE id='j'").run(today);assert.equal((await get('j')).attention,false);sql.prepare("UPDATE invoices SET status='bezahlt' WHERE id='i'").run();assert.equal((await get('i')).attention,false);
 sql.prepare("INSERT INTO dunning_letters(id,invoice_id,stage,deadline,snapshot,status) VALUES('unclear-test','j','reminder',?,'{}','unclear')").run(deadline);assert.equal((await act('j','resolve-not-sent',{id:'unclear-test',note:'Anbieterprotokoll geprüft: keine Nachricht vorhanden',confirm:true})).status,200);assert.equal(sql.prepare("SELECT status FROM dunning_letters WHERE id='unclear-test'").get().status,'void');
 console.log('PASS dunning: read-only overview, actual partial balances, explicit daily check, immutable letters, recipient isolation, no automatic fees, pause/dispute/rate guards, stale-payment block, manual email consent, duplicate/ambiguous-send protection, documented dispatch, response-deadline stage progression, closed/future invoice guards; no real messages.');
})().catch(e=>{console.error(e);process.exitCode=1});
