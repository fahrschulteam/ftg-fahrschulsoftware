// Auswertungen mit Altbestand aus Fahrschuloffice: Anmeldungen, Ausbildungsstände, Kostenträger, Hinweis auf Altsalden.
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
function stmt(q,p=[]){return{bind(...a){return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){const r=[];for(const s of list)r.push(await s.all());return r}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/,'');file=[base,base+'.tsx',path.join(base,'index.ts')].find(p=>fs.existsSync(p)&&fs.statSync(p).isFile())||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);cache.set(file,m.exports);return m.exports}
(async()=>{
const student=(id,classes,data={},created='2026-10-02T12:00:00Z')=>sql.prepare("INSERT INTO students(id,student_no,first_name,last_name,branch,license_class,status,created_at,data) VALUES(?,?,'Vor',?,'Darme(Lingen)',?,'aktiv',?,?)").run(id,'N'+id,id,classes[0],created,JSON.stringify({licenseClasses:classes,...data}));
const training=(sid,c,contract,start,progress={})=>sql.prepare('INSERT INTO legacy_trainings(id,student_id,source_student_id,license_class,contract_date,start_date,training_progress) VALUES(?,?,?,?,?,?,?)').run(sid+c,sid,sid,c,contract,start,JSON.stringify(progress));
const snapshot=(sid,raw)=>sql.prepare("INSERT INTO legacy_snapshots(id,run_id,kind,source_key,linked_id,payload,created_at) VALUES(?,'r','student',?,?,?,'')").run('x'+sid,sid,sid,JSON.stringify({Name:sid,Vorname:'Vor',...raw}));
const theory=n=>Array.from({length:n},()=>({Datum:'01.02.2025 18:00',Klasse:'Grundstoff',Thema:'Risikofaktor Mensch',DauerInMinuten:90}));
student('a',['B','BE','Mofa'],{legacySourceId:'a',legacyTransition:{balanceCents:12300,closed:false}});
training('a','Mofa','','2020-03-01');training('a','B','2025-01-10','2025-01-15',{Theoriebesuche:[...theory(3),{Datum:'03.02.2025 18:00',Klasse:'B-Klassen',DauerInMinuten:90}],Fahrstunden:[{Datum:'01.03.2025 08:00',Art:'Übungsstunde',DauerInMinuten:90},{Datum:'02.03.2025 08:00',Art:'Überlandfahrt',DauerInMinuten:45},{Datum:'03.03.2025 08:00',Art:'Übungsstunde',DauerInMinuten:0}]});training('a','BE','2025-01-10','2025-01-15');
snapshot('a',{Ausbildungen:[{Klasse:'Mofa',Beginn:'01.03.2020'},{Klasse:'B',Beginn:'15.01.2025',Rechnungsempfaenger:{Firma:'Muster GmbH',Adresse:{Strasse:'Weg 1',PLZ:'49809',Ort:'Lingen'},Email:'r@example.test'}}]});
student('b',['B'],{legacySourceId:'b',legacyTransition:{balanceCents:-500,closed:false}});training('b','B','2024-05-01','2024-05-02');snapshot('b',{Ausbildungen:[{Klasse:'B',Beginn:'02.05.2024',Rechnungsempfaenger:{Name:'b',Vorname:'Vor'}}]});
student('c',['B'],{legacySourceId:'c',payerType:'Agentur für Arbeit',payerName:'AA Nordhorn',legacyTransition:{balanceCents:99900,closed:true}});training('c','B','2024-05-01','2024-05-02');snapshot('c',{Ausbildungen:[{Klasse:'B',Beginn:'02.05.2024',Rechnungsempfaenger:{Firma:'Alt GmbH'}}]});
student('neu',['B'],{},'2026-12-01T12:00:00Z');
const office=load('app/api/reports/office/route.ts'),lists=load('app/api/reports/lists/route.ts');
const enroll=async(from,to)=>{const r=await office.GET(new Request(`https://test/a?kind=enrollments&from=${from}&to=${to}&groupBy=branch`));assert.equal(r.status,200);return (await r.json()).groups.flatMap(g=>g.rows)};
let rows=await enroll('2026-01-01','2026-12-31');assert.deepEqual(rows.map(r=>r.id),['neu'],'Übernahmetag ist keine Anmeldung');
rows=await enroll('2025-01-01','2025-12-31');assert.equal(rows.length,1);assert.equal(rows[0].date,'2025-01-10');assert.deepEqual(rows[0].classes,['B','BE']);
rows=await enroll('2020-01-01','2020-12-31');assert.deepEqual(rows[0].classes,['Mofa']);
const list=async kind=>{const r=await lists.GET(new Request('https://test/l?scope=active&kind='+kind));assert.equal(r.status,200);return r.json()};
const t=(await list('training')).rows.find(r=>r.id==='a');assert.match(t.cells[2],/^3 \//);assert.match(t.cells[3],/^1 \//);assert.equal(t.cells[4],'3 / 1 / 0 / 0');
const payers=(await list('payers')).rows;assert.deepEqual(payers.map(r=>[r.id,r.cells[2]]),[['a','Muster GmbH'],['c','AA Nordhorn']]);assert.match(payers[0].cells[3],/Weg 1, 49809, Lingen · r@example.test/);
const debt=await list('balances');assert.equal(debt.warnings.legacyCount,2);assert.equal(debt.warnings.legacyReceivableCents,12300);assert.equal(debt.warnings.legacyCreditCents,500);
console.log('PASS Auswertungen mit Altbestand: Anmeldedatum, Stunden, Kostenträger, Altsalden-Hinweis');
})().catch(e=>{console.error(e);process.exit(1)});
