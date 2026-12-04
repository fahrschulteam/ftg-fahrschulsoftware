const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){if(/\bRETURNING\b/i.test(q)){const results=sql.prepare(q).all(...p);return{results,meta:{changes:Number(sql.prepare('SELECT changes() n').get().n)}}}const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});


const run=load('app/api/invoice-run/route.ts');
const {registrationGroups,registrationErrors,registrationDocumentData}=load('lib/registration-fields.ts');
const {suggestedIntakeDocuments}=load('lib/intake.ts');
function seed(id,data){
 sql.prepare("INSERT INTO students(id,student_no,first_name,last_name,status,branch,data) VALUES(?,?, 'Test','Person','aktiv','Darme',?)").run(id,id,JSON.stringify(data));
 sql.prepare("INSERT INTO service_entries(id,student_id,kind,description,service_date,quantity,unit_price_cents,tax_rate,status) VALUES(?,?,'uebungsfahrt','Testfahrt','2020-01-01',1,30000,19,'offen')").run('service:'+id,id);
}
(async()=>{
 seed('normal',{payerType:'selbstzahler'});
 seed('rate',{payerType:'Ratenzahler',street:'Testweg',houseNo:'1',postalCode:'49809',city:'Lingen'});
 seed('legacy',{payerType:'selbstzahler',paymentModel:'Ratenzahlung'});
 seed('parent',{payerType:'Eltern/Familie',paymentModel:'Ratenzahlung',payerName:'Eltern',billingStreet:'Testweg 1'});
 let body=await(await run.GET()).json();assert.deepEqual(body.candidates.map(c=>c.studentId),['normal']);assert(!body.settings.payerTypes.includes('Ratenzahler'));
 // A crafted or stale bulk selection cannot invoice an excluded installment payer.
 let r=await run.POST(request({studentIds:['rate']}));assert.equal(r.status,409);assert.equal(sql.prepare('SELECT COUNT(*) n FROM invoices').get().n,0);
 r=await run.PUT(request({...body.settings,payerTypes:['Ratenzahler']},'PUT'));body=await r.json();assert.equal(r.status,200);assert.deepEqual(new Set(body.candidates.map(c=>c.studentId)),new Set(['rate','legacy','parent']));assert.equal(body.candidates.find(c=>c.studentId==='rate').blockedReason,'');assert(body.candidates.every(c=>c.payerType==='Ratenzahler'));
 r=await run.POST(request({studentIds:['rate']}));assert.equal(r.status,200);assert.equal((await r.json()).count,1);assert.equal(sql.prepare("SELECT recipient FROM invoices WHERE student_id='rate'").get().recipient,'Test Person');
 // Turning the switch off again protects all remaining installment payers.
 r=await run.PUT(request({...body.settings,payerTypes:['selbstzahler']},'PUT'));assert.deepEqual((await r.json()).candidates.map(c=>c.studentId),['normal']);
 r=await run.POST(request({studentIds:['legacy']}));assert.equal(r.status,409);
 const data={payerType:'Ratenzahler',paymentModel:'Ratenzahlung',street:'Testweg',houseNo:'1',postalCode:'49809',city:'Lingen',birthPlace:'Lingen',nationality:'deutsch',examLanguage:'Deutsch',trainingType:'ersterwerb',trainingStart:'2026-11-01',transmission:'Schaltung',existingLicense:'keine',learningAppScope:'Klasse B',invoiceDelivery:'Post',installmentAmount:'100',installmentStart:'2026-11-01'};
 assert.deepEqual(registrationErrors(data,['B'],'1990-01-01'),[]);
 const groups=registrationGroups(data,['B'],'1990-01-01');assert(!groups.some(g=>g.title==='Abweichender Rechnungsempfänger'));assert(groups.some(g=>g.title.startsWith('Gewünschte Ratenzahlung')));
 assert.equal(registrationDocumentData({...data,paymentModel:'Rechnung'}).paymentModel,'Ratenzahlung');
 const registration=load('app/api/registrations/route.ts');
 r=await registration.POST(request({firstName:'Rate',lastName:'Test',birthDate:'1990-01-01',email:'rate@example.test',data:{...data,bindingConsent:true,privacyConsent:true,licenseClasses:['B']}}));assert.equal(r.status,201);
 const registered=sql.prepare('SELECT data FROM registrations WHERE id=?').get((await r.json()).id);assert.equal(JSON.parse(registered.data).payerType,'Ratenzahler');assert.equal(JSON.parse(registered.data).paymentModel,'Ratenzahlung');
 const docs=suggestedIntakeDocuments(data);assert(docs.includes('ratenzahlung'));assert(!docs.includes('kostenuebernahme'));
 console.log('PASS installment payer: default and stored settings exclude, opt-in includes old/new/parent payers, bulk guard, recipient fallback, registration validation and documents');
})().catch(e=>{console.error(e);process.exitCode=1});
