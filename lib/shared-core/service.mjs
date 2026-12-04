import kva from './kva-prices.cjs';
import * as master from './master.mjs';
import * as prices from './price-adapters.mjs';
import { createHash } from 'node:crypto';

export const fields={organization:['name','street','city','phone','email'],branches:['name','street','city']};
const labels={organization:'Firmenangaben',branches:'Standorte'};
const cols={id:'id',profile:'profile',category:'category',description:'description',grossAmountCents:'gross_amount_cents',taxRate:'tax_rate',quantityUnit:'quantity_unit',referenceQuantity:'reference_quantity',saleEnabled:'sale_enabled',effectiveFrom:'effective_from',active:'active',bookOnEnrollment:'book_on_enrollment',sortOrder:'sort_order',source:'source',sourceRevision:'updated_at'};
const keys=Object.keys(cols),table='ftg_shared_core_prices';
export const fingerprint=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const fail=(message,status=409)=>Object.assign(Error(message),{status});
const json=(v)=>JSON.stringify(v);
export async function phase(db){
 if(!(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='ftg_shared_core_meta'").first()))return 'off';
 return (await db.prepare("SELECT value FROM ftg_shared_core_meta WHERE key='phase'").first())?.value||'off';
}
export async function migrate(db){
 await master.init(db);
 await db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS ftg_shared_core_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)"),
  db.prepare(`CREATE TABLE IF NOT EXISTS ${table}(source TEXT NOT NULL CHECK(source IN ('ftg','verwaltung')),revision INTEGER NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(source,revision))`),
  db.prepare("CREATE TABLE IF NOT EXISTS ftg_shared_core_requests(id TEXT PRIMARY KEY,hash TEXT NOT NULL)"),
  db.prepare("CREATE TABLE IF NOT EXISTS ftg_shared_core_guard(id TEXT PRIMARY KEY,ok INTEGER NOT NULL CHECK(ok=1))")
 ]);
 for(const t of [table,'ftg_shared_core_requests','ftg_shared_core_guard'])for(const op of ['UPDATE','DELETE'])
  await db.prepare(`CREATE TRIGGER IF NOT EXISTS ${t}_no_${op} BEFORE ${op} ON ${t} BEGIN SELECT RAISE(ABORT,'Unveraenderlicher Verlauf'); END`).run();
 for(const t of [table,'ftg_shared_master_versions'])await db.prepare(`CREATE TRIGGER IF NOT EXISTS ${t}_active_only BEFORE INSERT ON ${t} WHEN NEW.revision>1 AND coalesce((SELECT value FROM ftg_shared_core_meta WHERE key='phase'),'off')!='active' BEGIN SELECT RAISE(ABORT,'Gemeinsame Pflege gesperrt'); END`).run();
 // Journal and native projection are one SQLite transaction. Original IDs and old
 // price versions remain. No code path touches KVA settings or discount logic.
 const columnValues=keys.map(k=>k==='sourceRevision'?"coalesce(json_extract(j.value,'$.updatedAt'),json_extract(j.value,'$.sourceRevision'))":`json_extract(j.value,'$.${k}')`);
 await db.prepare(`CREATE TRIGGER IF NOT EXISTS shared_core_price_projection AFTER INSERT ON ${table} WHEN NEW.source='ftg' BEGIN
  INSERT INTO price_catalog(${keys.map(k=>cols[k]).join(',')}) SELECT ${columnValues.join(',')} FROM json_each(NEW.payload,'$.raw.price_catalog') j WHERE true
  ON CONFLICT(id) DO UPDATE SET ${keys.filter(k=>k!=='id').map(k=>`${cols[k]}=excluded.${cols[k]}`).join(',')}; END`).run();
 await db.prepare(`CREATE TRIGGER IF NOT EXISTS shared_core_company_projection AFTER INSERT ON ftg_shared_master_versions
  WHEN EXISTS(SELECT 1 FROM json_each(NEW.payload,'$.records') WHERE json_extract(value,'$.id')='shared-company') BEGIN
  UPDATE app_settings SET value=json_set(value,${fields.organization.map(k=>`'$.${k}',(SELECT json_extract(value,'$.data.${k}') FROM json_each(NEW.payload,'$.records') WHERE json_extract(value,'$.id')='shared-company')`).join(',')}),updated_at=NEW.created_at WHERE key='invoice_issuer_details'; END`).run();
}
export async function readPrice(db,source){
 if(!['ftg','verwaltung'].includes(source))throw fail('Unbekannte Preisquelle.',400);
 const row=await db.prepare(`SELECT payload FROM ${table} WHERE source=? ORDER BY revision DESC LIMIT 1`).bind(source).first();
 if(!row)throw fail('Gemeinsamer Preisstand fehlt.',503);
 const s=JSON.parse(row.payload);prices.restore(s);return s;
}
export async function catalogue(db,revision){
 const s=await master.read(db,revision);
 if(!s.revision)throw fail('Gemeinsamer Stand fehlt.',404);
 return {...s,records:s.records.map(({id,domain,active,data})=>({id,domain,active,data})),schema:fields,labels,phase:await phase(db)};
}
export async function allPrices(db){
 return kva.decorate({sources:await Promise.all(['ftg','verwaltung'].map(async source=>{const s=await readPrice(db,source);return{source,revision:s.revision,checksum:s.checksum,rows:prices.view(s)};})),phase:await phase(db)});
}
export async function projection(db){
 const m=await catalogue(db),v=await readPrice(db,'verwaltung');
 return {revision:m.revision,phase:m.phase,company:m.records.find(r=>r.id==='shared-company').data,
  branches:m.records.filter(r=>r.domain==='branches').map(r=>({key:r.id.slice('shared-branch:'.length),...r.data})),
  coursePrices:v.raw.firma.preise,courseRevision:v.revision,courseChecksum:v.checksum};
}
export async function bootstrap(db,seed,expectedHash){
 if(fingerprint(seed)!==expectedHash)throw fail('Das vorbereitete Quellenpaket stimmt nicht überein.');
 if(await phase(db)!=='off')throw fail('Der Anschluss ist bereits eingerichtet; kein erneuter Import.');
 master.validate(seed.master);prices.restore(seed.prices.ftg);prices.restore(seed.prices.verwaltung);
 if(seed.master.revision!==1||seed.master.records.length!==6)throw fail('Ungültiger Erststand.');
 await migrate(db);
 // Every compared field is explicitly allowed. All source checks and the seed
 // commit run in a single D1 batch transaction, including the price projection.
 const company=seed.expected.ftg.company;
 const companyCheck=fields.organization.map(k=>`json_extract(value,'$.${k}') IS ?`).join(' AND ');
 const comparisons=keys.map(k=>`p.${cols[k]} IS json_extract(j.value,'$.${k}')`).join(' AND ');
 const guard=db.prepare(`INSERT INTO ftg_shared_core_guard(id,ok) SELECT ?,CASE WHEN
 (SELECT count(*) FROM app_settings WHERE key='invoice_issuer_details' AND ${companyCheck} AND updated_at IS ?)=1
 AND (SELECT count(*) FROM price_catalog)=json_array_length(?)
 AND EXISTS(SELECT 1 FROM ftg_shared_core_meta WHERE key='source-proof' AND json_extract(value,'$.seedHash')=? AND json_extract(value,'$.verifiedAt')>=?)
 AND NOT EXISTS(SELECT 1 FROM json_each(?) j LEFT JOIN price_catalog p ON p.id=json_extract(j.value,'$.id') WHERE NOT (${comparisons}))
 AND (SELECT count(*) FROM ftg_shared_master_versions)=0 AND (SELECT count(*) FROM ${table})=0
 THEN 1 ELSE 0 END`).bind('activation:'+expectedHash,...fields.organization.map(k=>company[k]),company.sourceRevision,json(seed.expected.ftg.prices),expectedHash,new Date(Date.now()-300000).toISOString(),json(seed.expected.ftg.prices));
 const stamp=new Date().toISOString();
 await db.batch([guard,
  db.prepare('INSERT INTO ftg_shared_master_versions VALUES(?,?,?,?,?)').bind(1,json(seed.master),'bootstrap:'+expectedHash,expectedHash,stamp),
  ...['ftg','verwaltung'].map(s=>db.prepare(`INSERT INTO ${table} VALUES(?,?,?,?)`).bind(s,1,json(seed.prices[s]),stamp)),
  db.prepare("INSERT INTO ftg_shared_core_meta VALUES('seed',?)").bind(expectedHash),
  db.prepare("INSERT INTO ftg_shared_core_meta VALUES('phase','active')")]);
 return projection(db);
}
export async function saveMaster(db,c){
 const current=await master.read(db),row=current.records.find(r=>r.id===c?.id);
 if(!row||c.action!=='edit'||c.domain!==row.domain||!c.patch||Array.isArray(c.patch)||typeof c.patch!=='object'||Object.keys(c.patch).some(k=>!fields[row.domain]?.includes(k)))throw fail('Nur die vorhandenen Firmen- und Standortfelder sind freigegeben.',400);
 if(typeof c.requestId!=='string'||! /^[a-f0-9-]{36}$/i.test(c.requestId))throw fail('Vorgangskennung fehlt.',400);
 if(Object.values(c.patch).some(v=>typeof v!=='string'||!v.trim()||v.length>180))throw fail('Bitte ausgefüllte Angaben mit höchstens 180 Zeichen verwenden.',400);
 await master.save(db,c);return catalogue(db);
}
export async function savePrice(db,c){
 if(!['dated-version','course-version','kva-version','activate-current'].includes(c?.kind))throw fail('Nur neue datierte Preisstände sind hier freigegeben.',400);
 if(typeof c.requestId!=='string'||! /^[a-f0-9-]{36}$/i.test(c.requestId))throw fail('Vorgangskennung fehlt.',400);
 const hash=fingerprint(c),prior=await db.prepare('SELECT hash FROM ftg_shared_core_requests WHERE id=?').bind(c.requestId).first();
 if(prior){if(prior.hash!==hash)throw fail('Vorgangskennung bereits anders verwendet.');return allPrices(db);}
 const current=await readPrice(db,c.source);
 if(current.revision!==c.revision||current.checksum!==c.checksum)throw fail('Zwischenzeitlich geändert. Bitte neu laden.');
 if(c.kind==='dated-version'&&(!c.patch||!Object.hasOwn(c.patch,'taxRate')||!Object.hasOwn(c.patch,'saleEnabled')))throw fail('Steuersatz und Verfügbarkeit ausdrücklich auswählen.',400);
 if(c.kind==='kva-version'){const all=await allPrices(db),row=all.sources.find(s=>s.source==='verwaltung').rows.find(r=>JSON.stringify(r.sourceId)===JSON.stringify(c.sourceId));if(c.source!=='verwaltung'||!row)throw fail('KVA-Preis fehlt.',400);if(row.linkedTo?.length)throw fail('Diese Leistung wird in der gemeinsamen Führerscheinpreisliste geändert.');}
 const next=c.kind==='activate-current'?prices.activateCurrent(current,c.revision,c.sourceId,kva.dateToday()):c.kind==='kva-version'?prices.kvaVersion(current,c.revision,c.sourceId,c.input):c.kind==='dated-version'?prices.datedVersion(current,c.revision,c.sourceId,c.effectiveFrom,c.patch):prices.courseVersion(current,c.revision,c.sourceId,c.input);
 next.history=[];
 try{await db.batch([
  db.prepare(`INSERT INTO ${table} VALUES(?,?,?,?)`).bind(next.source,next.revision,json(next),new Date().toISOString()),
  db.prepare('INSERT INTO ftg_shared_core_requests VALUES(?,?)').bind(c.requestId,hash)
 ]);}catch(e){if(/UNIQUE/.test(e.message)){const previous=await db.prepare('SELECT hash FROM ftg_shared_core_requests WHERE id=?').bind(c.requestId).first();if(previous?.hash===hash)return allPrices(db);throw fail('Zwischenzeitlich geändert. Bitte neu laden.');}throw e;}
 return allPrices(db);
}
export async function exportJournal(db){
 return {format:'shared-core-journal-v1',exportedAt:new Date().toISOString(),phase:await phase(db),
 master:(await db.prepare('SELECT * FROM ftg_shared_master_versions ORDER BY revision').all()).results,
 prices:(await db.prepare(`SELECT * FROM ${table} ORDER BY source,revision`).all()).results,
 requests:(await db.prepare('SELECT * FROM ftg_shared_core_requests ORDER BY id').all()).results,
 projection:await projection(db)};
}
export async function frozen(db){
 await db.prepare("UPDATE ftg_shared_core_meta SET value='frozen' WHERE key='phase' AND value='active'").run();
 return exportJournal(db);
}
export async function route(request,db,actor,config){
 const u=new URL(request.url),action=u.pathname.slice('/api/shared-core'.length)||'/state';
 if(request.method==='GET'&&action==='/status')return Response.json({phase:await phase(db),schemaVersion:1});
 if(request.method==='POST'&&action==='/activate'){
  if(actor.app!=='ftg')throw fail('Aktivierung nur durch das bestehende FTG-Bürokonto.',403);
  return Response.json(await bootstrap(db,await body(request),config.seedHash));
 }
 if(await phase(db)==='off')throw fail('Gemeinsamer Anschluss ist noch nicht aktiviert.',503);
 if(request.method==='GET'){
  if(action==='/state')return Response.json(await projection(db));
  if(action==='/master'){const rev=u.searchParams.get('revision');if(rev&&!/^[1-9]\d*$/.test(rev))throw fail('Version ungültig.',400);return Response.json(await catalogue(db,rev?Number(rev):undefined));}
  if(action==='/prices')return Response.json(await allPrices(db));
  if(action==='/export'&&actor.admin)return Response.json(await exportJournal(db));
 }
 if(request.method==='POST'&&action==='/freeze'&&actor.app==='ftg')return Response.json(await frozen(db));
 if(request.method==='POST'&&!actor.write)throw fail('Für die gemeinsame Pflege fehlt die bestehende Berechtigung.',403);
 if(request.method==='POST'&&await phase(db)!=='active')throw fail('Die gemeinsame Pflege ist für die Rücknahme gesperrt. Lesen bleibt möglich.');
 if(request.method==='POST'&&action==='/master')return Response.json(await saveMaster(db,await body(request)));
 if(request.method==='POST'&&action==='/prices'){
  const command=await body(request);
  if(command?.kind==='activate-current'&&(actor.app!=='ftg'||!actor.admin))throw fail('Preisfreigabe nur in der FTG-Verwaltung.',403);
  return Response.json(await savePrice(db,command));
 }
 throw fail('Nicht freigegebener Vorgang.',404);
}
async function body(request){const raw=await request.text();if(raw.length>400000)throw fail('Paket zu groß.',413);try{return JSON.parse(raw);}catch{throw fail('Ungültiges Datenformat.',400);}}
