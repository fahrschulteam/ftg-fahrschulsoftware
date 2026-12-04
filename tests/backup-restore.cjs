// Prüft das Einspielen einer Sicherung mit einer künstlichen Mini-Sicherung (keine echten Daten).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
for(const e of JSON.parse(fs.readFileSync('drizzle/meta/_journal.json','utf8')).entries)for(const s of fs.readFileSync(`drizzle/${e.tag}.sql`,'utf8').split('--> statement-breakpoint'))if(s.trim())sql.exec(s);
const conv=a=>a.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v);
function stmt(q,p=[]){return{_run(){if(/^\s*(PRAGMA|CREATE|DROP)/i.test(q)&&!p.length){sql.exec(q);return[]}const s=sql.prepare(q);return s.reader?s.all(...conv(p)):(s.run(...conv(p)),[])},bind(...a){if(a.length>100)throw Error('D1 parameter limit');return stmt(q,a)},async first(){return sql.prepare(q).get(...conv(p))||null},async all(){return{results:sql.prepare(q).all(...conv(p))}},async run(){return{results:this._run()}}}}
const db={prepare:stmt,async batch(list){sql.exec('BEGIN');try{const r=list.map(s=>({results:s._run()}));sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const cache=new Map();function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const m=new Module(file,module);m.filename=file;m.paths=module.paths;const req=m.require.bind(m);m.require=id=>id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);cache.set(file,m.exports);return m.exports}
const R=load('lib/backup-restore.ts'),C=load('lib/backup-restore-client.ts');

// --- künstliche Sicherung bauen ---
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function cell(v){return v===null?['null',null]:typeof v==='number'?['integer',String(v)]:['text',v]}
function table(name,rows){const cols=sql.prepare(`pragma table_info("${name}")`).all();return{meta:{name,rowid:'_rowid_',columns:cols.map(c=>({name:c.name,hidden:0})),rowCount:rows.length},rows:rows.map((r,i)=>JSON.stringify([cell(i+1),...cols.map(c=>cell(c.name in r?r[c.name]:(c.notnull?(/INT/i.test(c.type)?0:''):null)))]))}}
const students=table('students',[{id:'s1',student_no:'T-1',first_name:'Test',last_name:'Eins',data:'{}'},{id:'s2',student_no:'T-2',first_name:'Test',last_name:'Zwei',data:'{}'}]);
const notes=table('training_diagram_notes',[{id:'n1',student_id:'s2'}]);
const files=[];
const add=(p,bytes,extra={})=>{files.push({path:p,bytes,extra})};
add('database.json',Buffer.from(JSON.stringify({tables:[notes.meta,students.meta,{name:'__appgarden_migrations',rowid:'_rowid_',columns:[{name:'id'}],rowCount:0}],schema:[{type:'table',name:'ftg_extra',tbl_name:'ftg_extra',sql:'CREATE TABLE ftg_extra(id TEXT PRIMARY KEY)'},{type:'trigger',name:'ftg_extra_no_delete',tbl_name:'ftg_extra',sql:"CREATE TRIGGER ftg_extra_no_delete BEFORE DELETE ON ftg_extra BEGIN SELECT RAISE(ABORT,'x'); END"}]})));
// Notizen zuerst in der Datei – die Reihenfolge muss trotzdem stimmen (Verknüpfung auf students).
add('data/000001.json',Buffer.from(JSON.stringify({table:'training_diagram_notes',offset:0,rows:notes.rows})),{metadata:{table:'training_diagram_notes',offset:0,count:1}});
add('data/000002.json',Buffer.from(JSON.stringify({table:'students',offset:0,rows:students.rows})),{metadata:{table:'students',offset:0,count:2}});
add('objects/000001.bin',Buffer.from('%PDF-test'),{key:'invoices/test.pdf',metadata:{httpMetadata:{contentType:'application/pdf'}}});
const manifest={format:'ftg-backup-archive',complete:true,manifestSha256:'a'.repeat(64),entries:files.map(f=>({path:f.path,size:f.bytes.length,sha256:sha(f.bytes),...f.extra}))};
add('manifest.json',Buffer.from(JSON.stringify(manifest)));
function zip(list){const parts=[],dir=[];let off=0;for(const f of list){const name=Buffer.from(f.path),h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(2048,6);h.writeUInt32LE(f.bytes.length,18);h.writeUInt32LE(f.bytes.length,22);h.writeUInt16LE(name.length,26);parts.push(h,name,f.bytes);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt32LE(f.bytes.length,20);c.writeUInt32LE(f.bytes.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(off,42);dir.push(c,name);off+=30+name.length+f.bytes.length}const d=Buffer.concat(dir),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(list.length,8);e.writeUInt16LE(list.length,10);e.writeUInt32LE(d.length,12);e.writeUInt32LE(off,16);return Buffer.concat([...parts,d,e])}
const archive=new Blob([zip(files)]);

const store=new Map(),bucket={async put(k,v){store.set(k,Buffer.from(v))}};
const send=async body=>{try{const b=JSON.parse(JSON.stringify(body));return{status:200,data:await {begin:R.restoreBegin,rows:R.restoreRows,finish:R.restoreFinish}[b.action](db,b)}}catch(e){if(e instanceof R.RestoreError)return{status:e.status,data:{error:e.message}};if(/FOREIGN KEY/i.test(e.message))return{status:409,data:{error:'FOREIGN KEY'}};return{status:500,data:{error:e.message}}}};
const sendObject=async(h,bytes)=>{try{return{status:200,data:await R.restoreObject(db,bucket,h['x-ftg-sha'],decodeURIComponent(h['x-ftg-key']),h['x-ftg-hash'],h['x-ftg-type'],bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))}}catch(e){return{status:e.status||500,data:{error:e.message}}}};

(async()=>{
 const triggersBefore=sql.prepare("select count(*) n from sqlite_master where type='trigger'").get().n;
 assert.deepEqual(R.dependencyOrder(['b','a'],new Map([['b','x REFERENCES `a`(id)'],['a','']])),['a','b']);
 const res=await C.restoreFromZip(archive,send,sendObject,()=>{},50);
 assert.equal(res.ok,true,JSON.stringify(res));
 assert.equal(sql.prepare('select count(*) n from students').get().n,2);
 assert.equal(sql.prepare("select student_id from training_diagram_notes").get().student_id,'s2');
 assert.equal(store.get('invoices/test.pdf').toString(),'%PDF-test');
 assert.equal(res.skipped[0].name,'__appgarden_migrations');
 // Trigger sind wieder da (plus der aus der Sicherung für die neu angelegte Tabelle)
 assert.equal(sql.prepare("select count(*) n from sqlite_master where type='trigger'").get().n,triggersBefore);
 // Ein zweites Einspielen ist gesperrt, weil jetzt Fahrschüler vorhanden sind.
 const again=await send({action:'begin',sha:'b'.repeat(64),tables:[],schema:[]});
 assert.equal(again.status,409);
 // Nach Abschluss werden keine Zeilen mehr angenommen.
 assert.equal((await send({action:'rows',sha:'a'.repeat(64),table:'students',columns:[],rows:[]})).status,409);
 // Ungültige Werte werden abgelehnt.
 assert.throws(()=>R.cellValue(['integer','99999999999999999999']));
 assert.equal(R.cellValue(['real','1.5']),1.5);
 console.log('backup-restore ok');
})().catch(e=>{console.error(e);process.exit(1)});
