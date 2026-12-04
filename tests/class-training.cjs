const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base,base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile())||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});
const charge={key:'grundbetrag',description:'Grundbetrag B',grossAmountCents:49900,taxRate:19,selected:true};
function registration(id,data={},status='neu'){sql.prepare('INSERT INTO registrations(id,reference_no,first_name,last_name,data,status) VALUES(?,?,?,?,?,?)').run(id,id,'Test','Aufnahme',JSON.stringify(data),status)}
(async()=>{
const {classProgress,classBalances,eventClass}=load('lib/class-training.ts');const student={licenseClass:'B',data:{licenseClasses:['B','A'],existingLicense:'B'}};
const event=(id,licenseClass,kind,quantity)=>({id,licenseClass,kind,quantity,durationMinutes:45*quantity,eventDate:'2026-09-01',result:''});const events=[event('b','B','ueberland',5),event('a','A','ueberland',3),event('old','','autobahn',4)];
assert.equal(classProgress(student,'B',events).overland,5);assert.equal(classProgress(student,'A',events).overland,3);assert.equal(classProgress(student,'A',events).autobahn,0);assert.equal(eventClass(events[2],student),'');assert.equal(classProgress(student,'A',events).required.requiredBasic,6);
const joint={licenseClass:'C',data:{licenseClasses:['C','CE'],existingLicense:'B'}};assert.equal(classProgress(joint,'C',[]).required.requiredOverland,3);assert.equal(classProgress(joint,'CE',[]).required.requiredOverland,5);
const services=[{id:'s1',kind:'B:grundbetrag',invoiceId:'i1',status:'in_rechnung_gestellt',quantity:1,unitPriceCents:10000,taxRate:0},{id:'s2',kind:'A:grundbetrag',status:'offen',quantity:1,unitPriceCents:5000,taxRate:0}];const balances=classBalances(student,events,services,[{id:'i1',status:'offen',grossAmountCents:10000,paidCents:4000}]);assert.equal(balances.find(b=>b.class==='B').debit,10000);assert.equal(balances.find(b=>b.class==='A').debit,5000);assert.equal(balances.reduce((n,b)=>n+b.debit-b.credit,0),11000);

const {mainCostClass}=load('lib/class-training.ts');
const multi={licenseClass:'A',data:{licenseClasses:['A','B']}};
const feeMap={A:40000,B:69500};assert.equal(mainCostClass(multi,[],feeMap),'B');
const common={id:'common',kind:'A:lernmaterial',invoiceId:'mix',status:'in_rechnung_gestellt',quantity:1,unitPriceCents:9900,taxRate:0};
const b={...common,id:'bfee',kind:'B:grundbetrag',unitPriceCents:69500};
const a={...common,id:'afee',kind:'A:grundbetrag',unitPriceCents:40000};
let split=classBalances(multi,[],[a,b,common],[{id:'mix',status:'offen',grossAmountCents:119400,paidCents:59700}],30100,feeMap);
assert.deepEqual(split.map(x=>x.class),['A','B']);assert.equal(split.find(x=>x.class==='A').debit,40000);assert.equal(split.find(x=>x.class==='A').credit,20000);assert.equal(split.find(x=>x.class==='B').debit,79400);assert.equal(split.find(x=>x.class==='B').credit,69800);
assert.equal(mainCostClass(multi,[{...a,unitPriceCents:80000},b],feeMap),'A');
for(let n=1;n<100;n++){const rows=classBalances(multi,[],[a,b,common],[{id:'mix',status:'offen',grossAmountCents:n,paidCents:n-1}],0,feeMap);assert.equal(rows.reduce((n,r)=>n+r.debit,0),n);assert.equal(rows.reduce((n,r)=>n+r.credit,0),n-1)}
assert.equal(classBalances(multi,[],[],[{id:'cancelled',status:'storniert',grossAmountCents:999,paidCents:999}],0,feeMap).reduce((n,r)=>n+r.debit+r.credit,0),0);

sql.prepare('INSERT INTO students(id,student_no,first_name,last_name,license_class,data) VALUES(?,?,?,?,?,?)').run('s','TEST','Anna','Test','B',JSON.stringify({...student.data,keep:'yes'}));
const api=load('app/api/students/[id]/class-training/route.ts');assert.equal((await api.PUT(request({licenseClass:'A',fields:{trainingStart:'2026-01-01',trainingEnd:'2026-02-01'}},'PUT'),params('s'))).status,200);assert.equal((await api.PUT(request({licenseClass:'CE',fields:{}},'PUT'),params('s'))).status,400);
const stored=JSON.parse(sql.prepare('SELECT data FROM students WHERE id=?').get('s').data);assert.equal(stored.keep,'yes');assert.equal(stored.classTraining.A.trainingStart,'2026-01-01');
const {sharedBasicTheory}=load('lib/class-training.ts');
const jointStudent={licenseClass:'B',data:{licenseClasses:['B','A']}};
const basicEvents=[{...event('shared','gemeinsam','theorie_grundstoff',1),durationMinutes:90},{...event('classB','B','theorie_grundstoff',1),durationMinutes:90},{...event('extraA','A','theorie_zusatzstoff',1),durationMinutes:90}];
assert.equal(sharedBasicTheory(jointStudent,basicEvents).actual,2);
assert.equal(sharedBasicTheory(jointStudent,basicEvents).target,12,'joint basic target is not added per class');
assert.equal(sharedBasicTheory(jointStudent,[basicEvents[0],basicEvents[0]]).actual,1);
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const Progress=load('components/class-progress-table.tsx').default;
const jointMarkup=renderToStaticMarkup(React.createElement(Progress,{student:jointStudent,events:basicEvents,mode:'theory'}));
assert.equal((jointMarkup.match(/<strong>Gemeinsamer Grundstoff<\/strong>/g)||[]).length,1);assert.ok(!jointMarkup.includes('<th>Grundstoff</th>'));assert.ok(jointMarkup.includes('<th>Zusatzstoff</th>'));
const singleMarkup=renderToStaticMarkup(React.createElement(Progress,{student:{licenseClass:'B',data:{}},events:basicEvents,mode:'theory'}));assert.ok(singleMarkup.includes('<th>Grundstoff</th>'));
const docs=load('lib/training-documents.ts');const vals=docs.initialDocumentValues('b96-bescheinigung',{...student,id:'s',firstName:'Anna',lastName:'Test',birthDate:'2000-01-01',data:{trainingDocumentProfile:{licenseNumber:'123',birthPlace:'Lingen'},classTraining:{B96:{trainingStart:'2026-01-01',trainingEnd:'2026-02-01'}}}});assert.equal(vals.from,'2026-01-01');assert.equal(vals.birthPlace,'Lingen');assert.equal(vals.completed,undefined);
const eventApi=load('app/api/students/[id]/events/route.ts');const created=await eventApi.POST(request({kind:'theorie_zusatzstoff',eventDate:'2026-09-01',licenseClass:'A',quantity:1,durationMinutes:90}),params('s'));assert.equal(created.status,201);const eventId=(await created.json()).id;const read=await eventApi.GET(new Request('https://test'),params('s'));assert.equal((await read.json()).events.find(e=>e.id===eventId).licenseClass,'A');assert.equal((await eventApi.POST(request({kind:'theorie_zusatzstoff',eventDate:'2026-09-01',licenseClass:'CE',quantity:1,durationMinutes:90}),params('s'))).status,400);
console.log('PASS: isolated class totals, prior licence minimum, joint C/CE minima, reconciled class balances, persisted class data, automatic document data');
})().catch(e=>{console.error(e);process.exit(1)});