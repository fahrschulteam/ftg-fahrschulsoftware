import {canonicalJson,sha256} from './master-review-contract';
import {backupZipStream,type BackupZipEntry} from './backup-zip-stream';
type BackupDb=Pick<D1Database,'prepare'|'batch'>;
const rowsPerPart=2000;
// Nachtsicherungen liegen in derselben Ablage, gehören aber nie selbst in eine Sicherung.
export const BACKUP_PREFIX='nightly-backups/';
const quote=(s:string)=>'"'+s.replace(/"/g,'""')+'"';
const schemaSql="SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND substr(name,1,7)<>'sqlite_' AND substr(name,1,4)<>'_cf_' ORDER BY type,name";
type SchemaRow={type:string;name:string;tbl_name:string;sql:string};
type Column={name:string;type:string;notnull:number;dflt_value:unknown;pk:number;hidden:number};
const jsonBytes=(x:unknown)=>new TextEncoder().encode(JSON.stringify(x));
const byteHash=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b as BufferSource)),x=>x.toString(16).padStart(2,'0')).join('');
export async function backupInventory(db:BackupDb,bucket:R2Bucket){
 const schema=(await db.prepare(schemaSql).all<SchemaRow>()).results;
 const tables=schema.filter(x=>x.type==='table');if(!tables.length||tables.length>95||tables.some(t=>/CREATE\s+VIRTUAL\s+TABLE/i.test(t.sql)))throw Error('Datenbankumfang erfordert einen gesonderten Export; keine verkürzte Sicherung.');
 const objects:ReturnType<typeof objectMeta>[]=[];let cursor:string|undefined;
 do{const page=await bucket.list({cursor,limit:1000,include:['httpMetadata','customMetadata']} as R2ListOptions & {include:('httpMetadata'|'customMetadata')[]});objects.push(...page.objects.filter(o=>!o.key.startsWith(BACKUP_PREFIX)).map(objectMeta));if(objects.length>10000)throw Error('Mehr als 10.000 Dateien; gesonderter Export erforderlich.');cursor=page.truncated?page.cursor:undefined;if(page.truncated&&!cursor)throw Error('Dateiliste unvollständig.');}while(cursor);
 const bytes=objects.reduce((n,x)=>n+x.size,0);if(bytes>1024*1024*1024||objects.some(x=>x.size>32*1024*1024))throw Error('Dateibestand über Exportgrenze (1 GiB gesamt / 32 MiB je Datei); keine gekürzte Sicherung.');
 const counts=(await db.batch(tables.map(t=>db.prepare(`SELECT COUNT(*) AS count FROM ${quote(t.name)}`)))).map(r=>r.results[0] as {count:number});

 return {schema,tables,objects,counts:tables.map((t,i)=>({name:t.name,rows:Number((counts[i] as {count:number}).count)})),fileCount:objects.length,fileBytes:bytes};
}
function objectMeta(o:R2Object){return JSON.parse(JSON.stringify({key:o.key,size:o.size,etag:o.etag,version:o.version,uploaded:o.uploaded.toISOString(),httpMetadata:o.httpMetadata||{},customMetadata:o.customMetadata||{}})) as {key:string;size:number;etag:string;version:string;uploaded:string;httpMetadata:unknown;customMetadata:unknown};}
export function backupCellSql(column:string,alias?:string){const c=(alias?quote(alias)+'.':'')+quote(column);return `json_array(typeof(${c}),CASE typeof(${c}) WHEN 'integer' THEN CAST(${c} AS TEXT) WHEN 'real' THEN printf('%!.17g',${c}) WHEN 'blob' THEN hex(${c}) ELSE ${c} END)`;}
export function backupRowSql(cells:string[]){const parts=["'['",...cells.flatMap((c,i)=>i?["','",c]:[c]),"']'"];const join=(a:string[]):string=>a.length===1?a[0]:'('+join(a.slice(0,Math.floor(a.length/2)))+'||'+join(a.slice(Math.floor(a.length/2)))+')';return join(parts);}
export async function prepareDatabaseBackup(db:BackupDb,inventory:Awaited<ReturnType<typeof backupInventory>>){
 const columnResults=await db.batch(inventory.tables.map(t=>db.prepare(`PRAGMA table_xinfo(${quote(t.name)})`)));const tables=[];for(let index=0;index<inventory.tables.length;index++){const t=inventory.tables[index],columns=columnResults[index].results as unknown as Column[];if(!columns.length)throw Error('Spaltenliste unvollständig.');const rowid=/\bWITHOUT\s+ROWID\b/i.test(t.sql)?null:['_rowid_','rowid','oid'].find(k=>!columns.some(c=>c.name.toLowerCase()===k));if(rowid===undefined)throw Error('Interne Zeilenkennung nicht verlustfrei exportierbar.');const rowCount=inventory.counts.find(c=>c.name===t.name)!.rows;tables.push({name:t.name,columns,rowid:rowid??null,rowCount});}
 const maxima=await db.batch(tables.map(t=>db.prepare(t.rowid?'SELECT 0 AS size':`SELECT COALESCE(MAX(length(CAST(${backupRowSql(t.columns.map(c=>backupCellSql(c.name)))} AS BLOB))),0) AS size FROM ${quote(t.name)}`)));
 const sizedTables=tables.map((t,i)=>({...t,readRows:t.rowid?500:Math.max(1,Math.min(500,Math.floor(4*1024*1024/(Number((maxima[i].results[0] as {size:number}).size)*2+200))))}));
 const hasSequence=!!await db.prepare("SELECT name FROM sqlite_schema WHERE name='sqlite_sequence'").first();
 const result=await db.batch([db.prepare(schemaSql),...(hasSequence?[db.prepare('SELECT name,CAST(seq AS TEXT) AS seq FROM sqlite_sequence ORDER BY name')]:[]),db.prepare('PRAGMA foreign_key_check')]);
 if(canonicalJson(result[0].results)!==canonicalJson(inventory.schema))throw Error('Datenbankschema inzwischen geändert. Sicherung erneut starten.');
 const payload={format:'ftg-database-backup',version:2,capturedAt:new Date().toISOString(),consistency:'paged-two-pass-verified-not-atomic',rowsPerPart:500,queryRows:rowsPerPart,sequencePresent:hasSequence,schema:inventory.schema,tables:sizedTables,sequences:hasSequence?result[1].results:[],foreignKeyIssues:result.at(-1)!.results};
 if(payload.foreignKeyIssues.some(r=>typeof (r as {rowid?:unknown}).rowid==='number'&&!Number.isSafeInteger((r as {rowid:number}).rowid)))throw Error('Referenzprüfung nicht verlustfrei exportierbar.');
 const bytes=jsonBytes(payload);if(bytes.length>16*1024*1024)throw Error('Datenbankschema über 16 MiB; gesonderter Export erforderlich. Keine Kürzung.');return {payload,bytes};
}
async function databasePart(db:BackupDb,table:Awaited<ReturnType<typeof prepareDatabaseBackup>>['payload']['tables'][number],offset:number,lower:string|null){
 const order=table.rowid?quote(table.rowid):table.columns.filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>quote(c.name)).join(',');if(!order)throw Error('Keine eindeutige Reihenfolge für Sicherung.');
 const select=`SELECT ${backupRowSql([...(table.rowid?[backupCellSql(table.rowid)]:[]),...table.columns.map(c=>backupCellSql(c.name))])} AS record FROM ${quote(table.name)}`;
 const query=table.rowid?db.prepare(select+(lower!==null?` WHERE ${quote(table.rowid)}>CAST(? AS INTEGER)`:'')+` ORDER BY ${order} LIMIT ?`).bind(...(lower!==null?[lower,rowsPerPart]:[rowsPerPart])):db.prepare(select+` ORDER BY ${order} LIMIT ? OFFSET ?`).bind(rowsPerPart,offset);
 const rows=(await query.all<{record:string}>()).results.map(r=>r.record);if(rows.length!==Math.min(rowsPerPart,table.rowCount-offset))throw Error('Zeilenbestand während Sicherung geändert.');
 const chunks:{bytes:Uint8Array;offset:number;count:number}[]=[];let slice:string[]=[],size=100,position=offset;
 const flush=()=>{if(!slice.length)return;chunks.push({bytes:jsonBytes({table:table.name,offset:position,rows:slice}),offset:position,count:slice.length});position+=slice.length;slice=[];size=100;};
 for(const row of rows){const rowSize=jsonBytes(row).length+1;if(rowSize>8*1024*1024-100)throw Error('Einzelner Datensatz über Exportgrenze; gesonderter Export erforderlich. Keine Kürzung.');if(slice.length&&(slice.length>=500||size+rowSize>4*1024*1024))flush();slice.push(row);size+=rowSize;}flush();
 const last=table.rowid&&rows.length?JSON.parse(rows.at(-1)!)[0][1] as string:null;return {chunks,last};
}
export async function createBackup(db:BackupDb,bucket:R2Bucket,actor:string){
 const inventory=await backupInventory(db,bucket),database=await prepareDatabaseBackup(db,inventory),startedAt=new Date().toISOString();
 async function* files():AsyncGenerator<BackupZipEntry>{
  const entries:{path:string;key?:string;size:number;sha256:string;metadata?:unknown}[]=[];
  entries.push({path:'database.json',size:database.bytes.length,sha256:await byteHash(database.bytes)});yield {name:'database.json',bytes:database.bytes};
  const pages:{table:number;offset:number;lower:string|null;hashes:string[]}[]=[];let partNo=0;
  for(let t=0;t<database.payload.tables.length;t++){const table=database.payload.tables[t];let lower:string|null=null;for(let offset=0;offset<table.rowCount;offset+=rowsPerPart){const part=await databasePart(db,table,offset,lower),hashes:string[]=[];pages.push({table:t,offset,lower,hashes});lower=part.last;for(const chunk of part.chunks){const hash=await byteHash(chunk.bytes),path=`data/${String(++partNo).padStart(6,'0')}.json`;hashes.push(hash);entries.push({path,size:chunk.bytes.length,sha256:hash,metadata:{table:table.name,offset:chunk.offset,count:chunk.count}});yield {name:path,bytes:chunk.bytes};}}}
  for(let i=0;i<inventory.objects.length;i++){const expected=inventory.objects[i],object=await bucket.get(expected.key);if(!object||canonicalJson(objectMeta(object))!==canonicalJson(expected))throw Error('Originaldatei fehlt oder wurde während der Sicherung geändert.');const bytes=new Uint8Array(await object.arrayBuffer());if(bytes.length!==expected.size)throw Error('Originaldatei unvollständig.');const path=`objects/${String(i+1).padStart(6,'0')}.bin`;entries.push({path,key:expected.key,size:bytes.length,sha256:await byteHash(bytes),metadata:expected});yield {name:path,bytes};}
  const finalInventory=await backupInventory(db,bucket);if(canonicalJson(finalInventory.objects)!==canonicalJson(inventory.objects)||canonicalJson(finalInventory.schema)!==canonicalJson(inventory.schema)||canonicalJson(finalInventory.counts)!==canonicalJson(inventory.counts))throw Error('Bestand während der Sicherung geändert. Archiv unvollständig; bitte erneut sichern.');
  for(const page of pages){const current=await databasePart(db,database.payload.tables[page.table],page.offset,page.lower);if(current.chunks.length!==page.hashes.length)throw Error('Tabellenwerte während Sicherung geändert. Archiv unvollständig.');for(let i=0;i<current.chunks.length;i++)if(await byteHash(current.chunks[i].bytes)!==page.hashes[i])throw Error('Tabellenwerte während Sicherung geändert. Archiv unvollständig.');}
  const end=await db.batch([db.prepare(schemaSql),...(database.payload.sequencePresent?[db.prepare('SELECT name,CAST(seq AS TEXT) AS seq FROM sqlite_sequence ORDER BY name')]:[]),db.prepare('PRAGMA foreign_key_check')]);if(canonicalJson(end[0].results)!==canonicalJson(inventory.schema)||canonicalJson(end.at(-1)!.results)!==canonicalJson(database.payload.foreignKeyIssues)||(database.payload.sequencePresent&&canonicalJson(end[1].results)!==canonicalJson(database.payload.sequences)))throw Error('Schema, Sequenz oder Referenzen während Sicherung geändert.');
  const manifest={format:'ftg-backup-archive',version:1,startedAt,completedAt:new Date().toISOString(),actor,scope:'Alle anwendungseigenen D1-Tabellen und alle aktuellen DOCUMENTS-Objekte. Enthält auch gespeicherte personenbezogene Daten und Zugangstoken. Keine Laufzeit-Secrets, keine externen Apps, keine ungesendeten Handy-Daten.',consistency:'Datenbank abschnittsweise exportiert und in zweitem Lesedurchlauf vollständig auf gleiche Werte geprüft. Dateibestand vorher/nachher und je Datei geprüft. Keine atomare Momentaufnahme; vor Systemwechsel ruhiges Wartungsfenster und Referenzprüfung erforderlich.',tables:database.payload.tables.map(t=>({name:t.name,rows:t.rowCount})),entries,excluded:['Cloudflare-interne Tabellen und Laufzeit-Secrets','Supabase-App und deren Storage/Auth','Browser-localStorage und IndexedDB auf anderen Geräten','Provider-/Domain-/E-Mail-Konfiguration'],complete:true};
  yield {name:'manifest.json',bytes:jsonBytes({...manifest,manifestSha256:await sha256(canonicalJson(manifest))})};
 }
 return backupZipStream(files());
}

export async function beginBrowserBackup(db:BackupDb,bucket:R2Bucket,actor:string){const inventory=await backupInventory(db,bucket),database=await prepareDatabaseBackup(db,inventory);return {inventory,database:database.payload,schemaHash:await sha256(canonicalJson(inventory.schema)),actor};}
export async function readBrowserBackupPart(db:BackupDb,body:{table:string;offset:number;limit:number;schemaHash:string}){
 if(typeof body.table!=='string'||!Number.isSafeInteger(body.offset)||body.offset<0||!Number.isSafeInteger(body.limit)||body.limit<1||body.limit>500||!(/^[a-f0-9]{64}$/).test(body.schemaHash))throw Error('Ungültiger Sicherungsabschnitt.');
 const schema=(await db.prepare(schemaSql).all<SchemaRow>()).results;if(await sha256(canonicalJson(schema))!==body.schemaHash)throw Error('Datenbankschema geändert.');const table=schema.find(t=>t.type==='table'&&t.name===body.table);if(!table)throw Error('Tabelle fehlt.');
 const columns=(await db.prepare(`PRAGMA table_xinfo(${quote(table.name)})`).all<Column>()).results,rowid=/\bWITHOUT\s+ROWID\b/i.test(table.sql)?null:['_rowid_','rowid','oid'].find(k=>!columns.some(c=>c.name.toLowerCase()===k));if(rowid===undefined)throw Error('Zeilenkennung unklar.');const order=rowid?quote(rowid):columns.filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>quote(c.name)).join(',');
 let rows:string[];
 if(rowid){
  const record=backupRowSql([backupCellSql(rowid,'s'),...columns.map(c=>backupCellSql(c.name,'s'))]),rid=quote(rowid);
  // Only IDs and numeric weights enter the window, never large record strings.
  const query=`WITH candidates AS (SELECT ${rid} AS bid FROM main.${quote(table.name)} ORDER BY ${rid} LIMIT ? OFFSET ?), weights AS (SELECT c.bid,SUM(length(CAST(${record} AS BLOB))*2+100) OVER(ORDER BY c.bid) AS weight,ROW_NUMBER() OVER(ORDER BY c.bid) AS nr FROM main.${quote(table.name)} s JOIN candidates c ON s.${rid}=c.bid) SELECT ${record} AS record FROM main.${quote(table.name)} s JOIN weights w ON s.${rid}=w.bid WHERE w.weight<=4194304 OR w.nr=1 ORDER BY w.bid`;
  rows=(await db.prepare(query).bind(body.limit,body.offset).all<{record:string}>()).results.map(r=>r.record);
 }else{const query=`SELECT ${backupRowSql(columns.map(c=>backupCellSql(c.name)))} AS record FROM ${quote(table.name)} ORDER BY ${order} LIMIT ? OFFSET ?`;rows=(await db.prepare(query).bind(body.limit,body.offset).all<{record:string}>()).results.map(r=>r.record);}
 const part={table:table.name,offset:body.offset,rows};if(jsonBytes(part).length>8*1024*1024)throw Error('Abschnitt zu groß. Keine Kürzung.');return part;
}
export async function finishBrowserBackup(db:BackupDb,bucket:R2Bucket){const inventory=await backupInventory(db,bucket),hasSequence=!!await db.prepare("SELECT name FROM sqlite_schema WHERE name='sqlite_sequence'").first(),checks=await db.batch([...(hasSequence?[db.prepare('SELECT name,CAST(seq AS TEXT) AS seq FROM sqlite_sequence ORDER BY name')]:[]),db.prepare('PRAGMA foreign_key_check')]);return {inventory,sequences:hasSequence?checks[0].results:[],foreignKeyIssues:checks.at(-1)!.results};}
export async function readBrowserBackupObject(bucket:R2Bucket,key:string,expected:unknown){if(typeof key!=='string'||!key||key.length>2048)throw Error('Ungültiger Dateischlüssel.');const object=await bucket.get(key);if(!object||object.size>32*1024*1024||canonicalJson(objectMeta(object))!==canonicalJson(expected))throw Error('Originaldatei fehlt oder ist geändert.');return object;}
