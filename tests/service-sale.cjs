const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});

(async()=>{
sql.prepare('INSERT INTO students(id,student_no,first_name,last_name,license_class,data) VALUES(?,?,?,?,?,?)').run('s','TEST','Anna','Test','B','{}');
sql.prepare('INSERT INTO price_catalog(id,profile,category,description,gross_amount_cents,tax_rate,effective_from,updated_at) VALUES(?,?,?,?,?,?,?,?)').run('p','B','uebungsfahrt','Übungsfahrt',7500,19,'2025-01-01','v1');
const {sellCatalogueService}=load('lib/service-sale.ts');const p={requestId:'12345678-1234-1234-1234-123456789abc',catalogPriceId:'p',priceUpdatedAt:'v1',serviceDate:'2026-09-22',licenseClass:'B',quantity:2,grossAmountCents:7500};
assert.equal((await sellCatalogueService('s',p)).status,201);
assert.equal((await sellCatalogueService('s',p)).status,200);
const row=sql.prepare('SELECT * FROM service_entries').get();assert.equal(row.kind,'B:uebungsfahrt');assert.equal(row.status,'offen');assert.equal(row.quantity,2);assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM service_entries').get().n,1);
const next={...p,requestId:'22345678-1234-1234-1234-123456789abc'};
assert.equal((await sellCatalogueService('s',{...next,quantity:0})).status,400);
assert.equal((await sellCatalogueService('s',{...next,licenseClass:'A'})).status,400);
assert.equal((await sellCatalogueService('s',{...next,priceUpdatedAt:'old'})).status,409);
assert.equal((await sellCatalogueService('s',{...next,serviceDate:'2026-02-31'})).status,400);
sql.exec("UPDATE price_catalog SET sale_enabled=0 WHERE id='p'");assert.equal((await sellCatalogueService('s',next)).status,409);
sql.exec("UPDATE price_catalog SET active=0, sale_enabled=1 WHERE id='p'");assert.equal((await sellCatalogueService('s',next)).status,201);assert.equal(sql.prepare("SELECT active FROM price_catalog WHERE id='p'").get().active,0);
const {cashPaymentPurpose}=load('lib/customer-credit.ts');const cash={kind:'einnahme',amountCents:50000,description:'legacy',note:JSON.stringify({invoiceId:'first',invoiceNo:'RE-1',creditCents:30100})};
assert.match(cashPaymentPurpose(cash,'first'),/Barzahlung über 500/);assert.match(cashPaymentPurpose(cash,'first'),/gutgeschrieben/);assert.match(cashPaymentPurpose(cash,'second'),/Guthaben verrechnet/);
const pricesApi=load('app/api/prices/route.ts');
const custom={action:'custom-service',description:'Verlängerung Lernapp Degener',grossAmountCents:4500,taxRate:19,effectiveFrom:'2026-01-01',saleEnabled:true};
assert.equal((await pricesApi.POST(request({...custom,taxRate:''}))).status,400);
for(const rate of [0,7,19]){
 assert.equal((await pricesApi.POST(request({...custom,description:'Test '+rate,taxRate:rate}))).status,201);
 const price=sql.prepare("SELECT * FROM price_catalog WHERE description=?").get('Test '+rate);
 const sale={...p,requestId:crypto.randomUUID(),catalogPriceId:price.id,priceUpdatedAt:price.updated_at,quantity:1,grossAmountCents:4500};
 assert.equal((await sellCatalogueService('s',sale)).status,201);
 const booked=sql.prepare('SELECT * FROM service_entries WHERE id=?').get('sale:s:'+sale.requestId);assert.equal(booked.tax_rate,rate);assert.equal(Math.round(booked.unit_price_cents*(1+rate/100)),4500);
 assert.equal((await pricesApi.POST(request({...custom,id:price.id,expectedUpdatedAt:price.updated_at,saleEnabled:false}))).status,200);
 assert.equal((await sellCatalogueService('s',{...sale,requestId:crypto.randomUUID()})).status,409);
 const unchanged=sql.prepare('SELECT * FROM service_entries WHERE id=?').get(booked.id);assert.equal(unchanged.unit_price_cents,booked.unit_price_cents);
 assert.equal((await pricesApi.POST(request({...custom,id:price.id,expectedUpdatedAt:'stale'}))).status,409);
}
assert.equal((await pricesApi.POST(request({...custom,licenseClass:'INVALID'}))).status,400);
assert.equal((await pricesApi.POST(request({...custom,description:'Nur CE',licenseClass:'CE'}))).status,201);
const ce=sql.prepare("SELECT * FROM price_catalog WHERE description='Nur CE'").get();assert.equal(ce.profile,'Zusatzleistungen|CE');
const ceSale={...p,requestId:crypto.randomUUID(),catalogPriceId:ce.id,priceUpdatedAt:ce.updated_at,quantity:1,grossAmountCents:4500};assert.equal((await sellCatalogueService('s',ceSale)).status,400);
sql.prepare('INSERT INTO students(id,student_no,first_name,last_name,license_class,data) VALUES(?,?,?,?,?,?)').run('ce-student','CE-TEST','Test','CE','CE','{}');assert.equal((await sellCatalogueService('ce-student',{...ceSale,licenseClass:'CE',requestId:crypto.randomUUID()})).status,201);
const match=load('lib/price-display.ts');assert.equal(match.priceMatchesSelectedClass('Zusatzleistungen|CE','custom_test','B'),false);assert.equal(match.priceMatchesSelectedClass('Zusatzleistungen|CE','custom_test','CE'),true);assert.equal(match.priceMatchesSelectedClass('Zusatzleistungen','custom_test','B'),true);
for(const bad of [{quantityUnit:'tage'},{referenceQuantity:0},{quantityUnit:'minuten',referenceQuantity:1441}])assert.equal((await pricesApi.POST(request({...custom,...bad}))).status,400);
for(const rate of [0,7,19]){
 assert.equal((await pricesApi.POST(request({...custom,description:'Unterricht Minuten '+rate,grossAmountCents:5000,taxRate:rate,quantityUnit:'minuten',referenceQuantity:45}))).status,201);
 const price=sql.prepare('SELECT * FROM price_catalog WHERE description=?').get('Unterricht Minuten '+rate);assert.equal(price.quantity_unit,'minuten');assert.equal(price.reference_quantity,45);
 const input={...p,catalogPriceId:price.id,priceUpdatedAt:price.updated_at,grossAmountCents:5000,quantityUnit:'minuten',referenceQuantity:45};
 assert.equal((await sellCatalogueService('s',{...input,requestId:crypto.randomUUID(),quantity:45,quantityUnit:undefined,referenceQuantity:undefined})).status,409);
 assert.equal((await pricesApi.POST(request({...custom,id:price.id,expectedUpdatedAt:price.updated_at}))).status,409);
 for(const [minutes,expected] of [[45,5000],[90,10000],[30,3333]]){const requestId=crypto.randomUUID();assert.equal((await sellCatalogueService('s',{...input,requestId,quantity:minutes})).status,201);const b=sql.prepare('SELECT * FROM service_entries WHERE id=?').get('sale:s:'+requestId);assert.equal(b.quantity,minutes/45);assert.match(b.description,/je 45 Minuten/);assert.match(b.note,new RegExp('Erfasst: '+minutes+' Minuten'));const totals=load('lib/invoice-lines.ts').groupInvoiceLines([{description:b.description,quantity:b.quantity,unitPriceCents:b.unit_price_cents,taxRate:b.tax_rate}]);assert.equal(totals[0].grossCents,expected);}
 assert.equal((await sellCatalogueService('s',{...input,requestId:crypto.randomUUID(),quantity:44.5})).status,400);
}
console.log('PASS service sales: save, retry, validation, changed/inactive prices; cash payment versus credit allocation');
})().catch(e=>{console.error(e);process.exit(1)});
