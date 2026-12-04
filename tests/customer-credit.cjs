const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+name,'utf8'));
let failBatch=false,editBeforeBatch=false;
function stmt(q,p=[]){return{bind(...a){if(a.length>100)throw Error("D1 parameter limit exceeded");return stmt(q,a)},async first(){return sql.prepare(q).get(...p)||null},async all(){return{results:sql.prepare(q).all(...p)}},async raw(){const s=sql.prepare(q);s.setReturnArrays(true);return s.all(...p)},run(){const r=sql.prepare(q).run(...p);return{results:[],meta:{changes:Number(r.changes)}}}}}
const db={prepare:stmt,async batch(list){if(editBeforeBatch){editBeforeBatch=false;sql.exec("UPDATE registrations SET data='{\"edited\":true}' WHERE id='edited'")};sql.exec('BEGIN');try{const result=list.map((s,i)=>{if(failBatch&&i===1)throw Error('injected booking failure');return s.run()});sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(!fs.existsSync(file)){const base=file.replace(/\.ts$/, "");file=[base+".tsx",path.join(base,"index.ts")].find(p=>fs.existsSync(p))||file;}if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id==='cloudflare:workers'?{env:{DB:db}}:id.startsWith('@/')?load(path.resolve(id.slice(2)+'.ts')):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);cache.set(file,m.exports);return m.exports}
const request=(body,method='POST')=>new Request('https://test/api',{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)}),params=id=>({params:Promise.resolve({id})});


const {cashRemainders}=load('lib/customer-credit.ts'),{accountTotals}=load('lib/student-record.ts'),{classBalances}=load('lib/class-training.ts');
const cash=[{id:'c',kind:'einnahme',amountCents:50000,note:JSON.stringify({customerId:'s'}),entryDate:'2026-09-22',description:'Barzahlung'}];
const allocations=[{bankEntryId:'cash:c',amountCents:19900}];
const remainder=cashRemainders('s',cash,allocations);assert.equal(remainder[0].amountCents,30100);
const bills=[{id:'b',status:'bezahlt',grossAmountCents:19900,paidCents:19900}];
assert.equal(accountTotals(bills,30100).balanceCents,-30100);assert.equal(accountTotals(bills,30100).creditCents,30100);
const rows=classBalances({licenseClass:'B',data:{}},[],[],bills,30100);assert.equal(rows.reduce((n,r)=>n+r.debit-r.credit,0),-30100);
assert.equal(cashRemainders('other',cash,allocations).length,0);
assert.equal(cashRemainders('s',cash,[...allocations,{bankEntryId:'cash:c',amountCents:30100}]).length,0);
const reversed=[...cash,{...cash[0],id:'storno:c',kind:'ausgabe'}];assert.equal(cashRemainders('s',reversed,[...allocations,{bankEntryId:'cash:storno:c',amountCents:-19900}]).reduce((n,p)=>n+p.amountCents,0),0);
assert.equal(cashRemainders('s',cash,[])[0].amountCents,50000);
console.log('PASS customer credit: 500 minus 199 = 301; account and class totals; allocation; reversal; unrelated student; advance');
