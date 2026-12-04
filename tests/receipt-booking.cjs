const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const loaded=new Map();function load(file){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const original=m.require.bind(m);m.require=id=>id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):original(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);loaded.set(file,m.exports);return m.exports;}
const {bookingDetails,bookReceipt}=load('lib/book-receipt.ts');
const data={merchant:'Test',date:'2026-09-18',receiptNumber:'T-1',gross:'11.90',vat:'1.90',currency:'EUR',payment:'cash',category:'Sonstiges',notes:'',warnings:[]};
const row={id:'11111111-1111-4111-8111-111111111111',owner:'office',filename:'test.jpg',mime:'image/jpeg',status:'confirmed',revision:1,data:JSON.stringify(data)};
const input={revision:1,entryDate:'2026-09-18',account:'1000',contraAccount:'4930',taxRate:'19',businessCash:true};
assert.equal(bookingDetails(row,input).amountCents,1190);
for(const patch of [{businessCash:false},{revision:0},{account:'4930'},{taxRate:''},{taxRate:'7'},{entryDate:'2099-01-01'}])assert.throws(()=>bookingDetails(row,{...input,...patch}));
for(const patch of [{payment:'card'},{currency:'USD'},{vat:'1.00'}])assert.throws(()=>bookingDetails({...row,data:JSON.stringify({...data,...patch})},input));
const sql=new DatabaseSync(':memory:');sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE cash_entries(id TEXT PRIMARY KEY,entry_no INTEGER UNIQUE,entry_date TEXT,kind TEXT,amount_cents INTEGER,tax_rate INTEGER,account TEXT,contra_account TEXT,receipt_no TEXT,description TEXT,note TEXT,status TEXT,locked_at TEXT);");sql.exec(fs.readFileSync('drizzle/0036_unknown_taskmaster.sql','utf8'));
sql.prepare("INSERT INTO ftg_receipts(id,owner,filename,mime,sha,status,data,created_at,revision) VALUES(?,?,?,?,?,?,?,?,?)").run(row.id,row.owner,row.filename,row.mime,'test-sha',row.status,row.data,'2026-09-18',1);
function statement(query,params=[]){return {bind(...p){return statement(query,p)},async first(){return sql.prepare(query).get(...params)||null},async all(){return {results:sql.prepare(query).all(...params)}},run(){return {meta:{changes:Number(sql.prepare(query).run(...params).changes)}}}};}
const db={prepare:statement,async batch(list){sql.exec('BEGIN');try{const r=list.map(x=>x.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
(async()=>{
 await assert.rejects(()=>bookReceipt(db,row,input),/negativen/);
 sql.exec("INSERT INTO cash_entries(id,entry_no,entry_date,kind,amount_cents,status) VALUES('opening',1,'2026-09-17','einnahme',10000,'offen')");
 const result=await bookReceipt(db,row,input);assert.equal(result.cashEntryId,'beleg-'+row.id);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM cash_entries').get().n,2);
 assert.equal(sql.prepare('SELECT status FROM ftg_receipts').get().status,'booked');
 assert.equal(JSON.parse(sql.prepare('SELECT note FROM cash_entries WHERE id=?').get(result.cashEntryId).note).receiptObjectKey,row.id);
 assert.equal((await bookReceipt(db,row,input)).alreadyBooked,true);assert.equal(sql.prepare('SELECT count(*) AS n FROM cash_entries').get().n,2);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM ftg_receipt_events').get().n,1);
 const policy=load('lib/access-policy.ts');for(const p of ['/belege','/api/receipts','/api/receipts/id/book'])assert.equal(policy.isPublicPortalPath(p,'GET'),false);
 console.log('PASS: cash-only and VAT validation, revision guard, insufficient balance, atomic booking, original link, repeat protection, audit event and office-only routes');
})().catch(e=>{console.error(e);process.exit(1)});
