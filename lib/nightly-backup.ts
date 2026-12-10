// Nächtliche Sicherung (täglich ab 01:00 Uhr Berlin), schrittweise im Hintergrund.
// pg_cron im Supabase-Projekt „Fahrschulverwaltung“ ruft POST /api/automation/backup jede Minute
// zwischen 23 und 4 Uhr UTC auf. Jeder Aufruf erledigt höchstens ~20 Sekunden Arbeit und merkt sich
// den Stand in der Dateiablage. Die Sicherung liegt danach in der EU-Ablage unter
// "nightly-backups/<Datum>/" – im selben Aufbau wie die ZIP aus der Verwaltung und nach zehn
// Sicherungen wird jeweils die älteste gelöscht. Der Büro-PC lädt sie als ZIP in den Ordner 57.
import {canonicalJson,sha256} from './master-review-contract';
import {backupZipStream,type BackupZipEntry} from './backup-zip-stream';
import {beginBrowserBackup,readBrowserBackupPart,finishBrowserBackup,BACKUP_PREFIX} from './backup-server';

type BackupDb=Pick<D1Database,'prepare'|'batch'>;
type Start=Awaited<ReturnType<typeof beginBrowserBackup>>;
type Entry={path:string;key?:string;size:number;sha256:string;metadata?:unknown};
type Job={table:string;offset:number;count:number;path:string;sha256:string};
type Cursor={table:string;offset:number;limit:number;total:number};
type State={id:string;phase:'data'|'objects'|'verify'|'finish'|'done'|'failed';startedAt:string;actor:string;schemaHash:string;startFile:string;pending:Cursor[];jobs:Job[];objectEntries:Entry[];objectIndex:number;verifyIndex:number;attempts:number;error?:string;lockUntil?:number;completedAt?:string};

export const KEEP_BACKUPS=10;
const STATE_KEY=BACKUP_PREFIX+'_state.json';
const encode=(x:unknown)=>new TextEncoder().encode(JSON.stringify(x));
const hash=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b as BufferSource)),x=>x.toString(16).padStart(2,'0')).join('');
const pad=(n:number)=>String(n).padStart(6,'0');

/** Datum und Stunde in Berlin (Sommer-/Winterzeit automatisch). */
export function berlinClock(now:Date){const parts=Object.fromEntries(new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));return {date:`${parts.year}-${parts.month}-${parts.day}`,hour:Number(parts.hour)};}

async function readJson<T>(bucket:R2Bucket,key:string):Promise<T|null>{const o=await bucket.get(key);return o?JSON.parse(await o.text()) as T:null;}
const putJson=(bucket:R2Bucket,key:string,value:unknown)=>bucket.put(key,JSON.stringify(value),{httpMetadata:{contentType:'application/json'}});

/** Fertige Sicherungen (neueste zuerst). Fertig = manifest.json vorhanden. */
export async function listNightlyBackups(bucket:R2Bucket){
 const ids=new Set<string>();let cursor:string|undefined;
 do{const page=await bucket.list({prefix:BACKUP_PREFIX,cursor,limit:1000,delimiter:'/'});for(const p of page.delimitedPrefixes||[]){const id=p.slice(BACKUP_PREFIX.length).replace(/\/$/,'');if(/^\d{4}-\d{2}-\d{2}$/.test(id))ids.add(id);}cursor=page.truncated?page.cursor:undefined;}while(cursor);
 const result:{id:string;completedAt:string;bytes:number;tables:number;files:number}[]=[];
 for(const id of [...ids].sort().reverse()){const head=await bucket.head(`${BACKUP_PREFIX}${id}/manifest.json`);if(!head)continue;const manifest=await readJson<{completedAt:string;entries:Entry[];tables:unknown[]}>(bucket,`${BACKUP_PREFIX}${id}/manifest.json`);if(!manifest)continue;result.push({id,completedAt:manifest.completedAt,bytes:manifest.entries.reduce((n,e)=>n+e.size,0),tables:manifest.tables.length,files:manifest.entries.filter(e=>e.path.startsWith('objects/')).length});}
 return {ids:[...ids].sort().reverse(),complete:result};
}

async function deletePrefix(bucket:R2Bucket,prefix:string){let cursor:string|undefined;do{const page=await bucket.list({prefix,cursor,limit:1000});const keys=page.objects.map(o=>o.key);for(let i=0;i<keys.length;i+=1000)if(keys.length)await bucket.delete(keys.slice(i,i+1000));cursor=page.truncated?page.cursor:undefined;}while(cursor);}

/** Behält die zehn neuesten fertigen Sicherungen; ältere und abgebrochene ältere Läufe werden gelöscht. */
export async function rotateNightlyBackups(bucket:R2Bucket,keepId?:string){
 const {ids,complete}=await listNightlyBackups(bucket),keep=new Set(complete.slice(0,KEEP_BACKUPS).map(b=>b.id));if(keepId)keep.add(keepId);
 const newestKept=[...keep].sort().at(-1)||'';const removed:string[]=[];
 for(const id of ids){if(keep.has(id))continue;const done=complete.some(b=>b.id===id);if(done||id<newestKept){await deletePrefix(bucket,`${BACKUP_PREFIX}${id}/`);removed.push(id);}}
 return removed;
}

async function startRun(db:BackupDb,bucket:R2Bucket,id:string,attempts:number):Promise<State>{
 await deletePrefix(bucket,`${BACKUP_PREFIX}${id}/`);
 const start=await beginBrowserBackup(db,bucket,'Automatische Nachtsicherung');
 const startFile=`${BACKUP_PREFIX}${id}/_start.json`;await putJson(bucket,startFile,start);
 await bucket.put(`${BACKUP_PREFIX}${id}/database.json`,encode(start.database));
 return {id,phase:'data',startedAt:new Date().toISOString(),actor:start.actor,schemaHash:start.schemaHash,startFile,pending:start.database.tables.filter(t=>t.rowCount>0).map(t=>({table:t.name,offset:0,limit:t.readRows,total:t.rowCount})),jobs:[],objectEntries:[],objectIndex:0,verifyIndex:0,attempts};
}

async function part(db:BackupDb,state:State,table:string,offset:number,limit:number,expected?:number){
 const data=await readBrowserBackupPart(db,{table,offset,limit,schemaHash:state.schemaHash});
 if(data.table!==table||data.offset!==offset||!data.rows.length||data.rows.length>limit||(expected!==undefined&&data.rows.length!==expected))throw Error('Datenbestand während der Sicherung geändert.');
 return data;
}

/** Ein Arbeitsschritt (höchstens budgetMs). Gibt den aktuellen Stand zurück. */
export async function nightlyBackupStep(db:BackupDb,bucket:R2Bucket,options:{now?:Date;budgetMs?:number;force?:boolean}={}){
 const now=options.now||new Date(),clock=berlinClock(now),deadline=Date.now()+(options.budgetMs??20000);
 let state=await readJson<State>(bucket,STATE_KEY);
 if(state?.lockUntil&&state.lockUntil>Date.now()&&state.phase!=='done'&&state.phase!=='failed')return {status:'busy',id:state.id,phase:state.phase};
 const due=options.force||clock.hour>=1;
 if(!state||(state.id!==clock.date&&(state.phase==='done'||state.phase==='failed'||state.id<clock.date))){
  if(!due)return {status:'waiting',id:clock.date,phase:'not-started'};
  state=await startRun(db,bucket,clock.date,1);
 }else if(state.phase==='failed'&&state.id===clock.date&&state.attempts<3&&due){state=await startRun(db,bucket,clock.date,state.attempts+1);}
 if(state.phase==='done'||state.phase==='failed')return {status:state.phase,id:state.id,phase:state.phase,error:state.error};
 state.lockUntil=Date.now()+(options.budgetMs??20000)+30000;await putJson(bucket,STATE_KEY,state);
 const s=state;const prefix=`${BACKUP_PREFIX}${s.id}/`;
 try{
  const start=await readJson<Start>(bucket,s.startFile);if(!start)throw Error('Startdaten der Sicherung fehlen.');
  while(Date.now()<deadline&&s.phase!=='done'){
   if(s.phase==='data'){
    const current=s.pending[0];if(!current){s.phase='objects';continue;}
    const requested=Math.min(current.limit,current.total-current.offset),data=await part(db,s,current.table,current.offset,requested),bytes=encode(data),sum=await hash(bytes),path=`data/${pad(s.jobs.length+1)}.json`;
    if(s.jobs.length+start.inventory.fileCount+2>10002)throw Error('Zu viele Sicherungsabschnitte; keine Kürzung.');
    await bucket.put(prefix+path,bytes);s.jobs.push({table:current.table,offset:current.offset,count:data.rows.length,path,sha256:sum});
    current.limit=data.rows.length<requested?Math.max(1,data.rows.length):Math.min(500,current.limit*2);current.offset+=data.rows.length;if(current.offset>current.total)throw Error('Zeilenbestand geändert.');if(current.offset===current.total)s.pending.shift();
   }else if(s.phase==='objects'){
    const expected=start.inventory.objects[s.objectIndex];if(!expected){s.phase='verify';continue;}
    const object=await bucket.get(expected.key);if(!object)throw Error('Originaldatei fehlt.');
    const meta=JSON.parse(JSON.stringify({key:object.key,size:object.size,etag:object.etag,version:object.version,uploaded:object.uploaded.toISOString(),httpMetadata:object.httpMetadata||{},customMetadata:object.customMetadata||{}}));
    if(canonicalJson(meta)!==canonicalJson(expected))throw Error('Originaldatei während der Sicherung geändert.');
    const bytes=new Uint8Array(await object.arrayBuffer());if(bytes.length!==expected.size)throw Error('Originaldatei unvollständig.');
    const path=`objects/${pad(s.objectIndex+1)}.bin`;await bucket.put(prefix+path,bytes);s.objectEntries.push({path,key:expected.key,size:bytes.length,sha256:await hash(bytes),metadata:expected});s.objectIndex++;
   }else if(s.phase==='verify'){
    const job=s.jobs[s.verifyIndex];if(!job){s.phase='finish';continue;}
    const again=await part(db,s,job.table,job.offset,job.count,job.count);if(await hash(encode(again))!==job.sha256)throw Error('Tabellenwerte während der Sicherung geändert.');s.verifyIndex++;
   }else if(s.phase==='finish'){
    const end=await finishBrowserBackup(db,bucket);
    if(canonicalJson(end.inventory)!==canonicalJson(start.inventory)||canonicalJson(end.sequences)!==canonicalJson(start.database.sequences)||canonicalJson(end.foreignKeyIssues)!==canonicalJson(start.database.foreignKeyIssues))throw Error('Bestand während der Sicherung geändert.');
    const dbBytes=encode(start.database);
    const entries:Entry[]=[{path:'database.json',size:dbBytes.length,sha256:await hash(dbBytes)}];
    for(const job of s.jobs){const head=await bucket.head(prefix+job.path);if(!head)throw Error('Sicherungsabschnitt fehlt.');entries.push({path:job.path,size:head.size,sha256:job.sha256,metadata:{table:job.table,offset:job.offset,count:job.count}});}
    entries.push(...s.objectEntries);
    const manifest={format:'ftg-backup-archive',version:1,startedAt:start.database.capturedAt,completedAt:new Date().toISOString(),actor:s.actor,scope:'Alle FTG-Anwendungstabellen und aktuellen DOCUMENTS-Objekte einschließlich gespeicherter personenbezogener Daten und Zugangstoken. Automatische Nachtsicherung.',consistency:'Viele kleine Leseanfragen, vollständiger zweiter Wertevergleich und Bestandskontrolle. Keine atomare Momentaufnahme. Vor Umstellung ruhiges Wartungsfenster und Referenzprüfung erforderlich.',tables:start.database.tables.map(t=>({name:t.name,rows:t.rowCount})),entries,excluded:['Cloudflare-interne Tabellen und Laufzeit-Secrets','Supabase-App und deren Storage/Auth','Gerätelokale Browser-/Offline-Bestände','Quellcode und Provider-Konfiguration','Frühere Nachtsicherungen'],complete:true};
    await putJson(bucket,prefix+'manifest.json',{...manifest,manifestSha256:await sha256(canonicalJson(manifest))});
    await bucket.delete(s.startFile);s.phase='done';s.completedAt=manifest.completedAt;
    await rotateNightlyBackups(bucket,s.id);
   }
  }
 }catch(e){const message=(e as Error).message;if(/internal|10001|temporar|overloaded|rate limit|network|timeout/i.test(message)){/* vorübergehend: nächster Aufruf macht weiter */}else{s.phase='failed';s.error=message;console.error('[ftg-nightly-backup]',message);}}
 s.lockUntil=undefined;await putJson(bucket,STATE_KEY,s);
 return {status:s.phase==='done'?'done':s.phase==='failed'?'failed':'running',id:s.id,phase:s.phase,error:s.error,progress:{parts:s.jobs.length,tablesLeft:s.pending.length,files:s.objectIndex,verified:s.verifyIndex}};
}

/** Liefert eine fertige Nachtsicherung als ZIP (gleicher Aufbau wie „Fertige ZIP speichern“). */
export async function nightlyBackupZip(bucket:R2Bucket,id:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(id))throw Error('Ungültige Sicherung.');
 const prefix=`${BACKUP_PREFIX}${id}/`,manifestObject=await bucket.get(prefix+'manifest.json');if(!manifestObject)throw Error('Sicherung nicht vorhanden.');
 const manifestBytes=new Uint8Array(await manifestObject.arrayBuffer()),manifest=JSON.parse(new TextDecoder().decode(manifestBytes)) as {entries:Entry[]};
 async function* files():AsyncGenerator<BackupZipEntry>{
  for(const entry of manifest.entries){const o=await bucket.get(prefix+entry.path);if(!o)throw Error('Sicherungsteil fehlt.');const bytes=new Uint8Array(await o.arrayBuffer());if(bytes.length!==entry.size||await hash(bytes)!==entry.sha256)throw Error('Sicherungsteil beschädigt.');yield {name:entry.path,bytes};}
  yield {name:'manifest.json',bytes:manifestBytes};
 }
 return backupZipStream(files());
}
