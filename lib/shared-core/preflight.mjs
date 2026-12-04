import {fingerprint,migrate} from './service.mjs';
function fail(message,status=409){return Object.assign(Error(message),{status});}
function stable(value){if(Array.isArray(value))return value.map(stable);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])]));return value;}
const instant=value=>value===null?null:new Date(value).toISOString();
export function expectedSource(seed){
 const s=seed.expected.verwaltung;
 return stable({company:{...s.companies[0],sourceRevision:instant(s.companies[0].sourceRevision)},branches:s.ownBranches,prices:s.coursePrices.map(r=>[r.key,r.amount]).sort((a,b)=>a[0].localeCompare(b[0])),versions:s.courseVersions,
  meta:s.coursePriceMetadata,kva:s.kvaPrices.map(r=>[r.settings_id,r.profile,r.category,r.amount,instant(r.updated_at)]).sort((a,b)=>JSON.stringify(a.slice(0,3)).localeCompare(JSON.stringify(b.slice(0,3))))});
}
export function normalizeSource(company,settings){
 const prices=company.preise||{},keys=Object.keys(prices),kva=[];
 for(const row of settings)for(const [profile,values]of Object.entries(row.prices||{}))for(const [category,amount]of Object.entries(values))kva.push([row.id,profile,category,amount,instant(row.updated_at)]);
 return stable({company:{id:company.id,name:company.name,street:company.strasse,city:company.plz_ort,phone:company.tel,email:company.email,sourceRevision:instant(company.updated_at)},branches:company.branches||[],
  prices:keys.filter(k=>!k.startsWith('_')).map(k=>[k,prices[k]]).sort((a,b)=>a[0].localeCompare(b[0])),versions:prices._versions||[],
  meta:{tax:company.tax,taxManual:company.tax_manual,grossMarker:prices._brutto??null,otherKeysCount:keys.filter(k=>k.startsWith('_')&&!['_brutto','_versions'].includes(k)).length},
  kva:kva.sort((a,b)=>JSON.stringify(a.slice(0,3)).localeCompare(JSON.stringify(b.slice(0,3))))});
}
export async function readApprovedKva(seed,config,headers,fetcher){
 const approved=seed.expected.verwaltung.kvaPrices,settings=new Map();
 // Only the approved scalar fields cross the network. Other KVA profiles
 // remain outside this connection and are neither imported nor changed.
 for(const id of new Set(approved.map(r=>r.settings_id))){
  const fields=approved.filter(r=>r.settings_id===id);
  for(let offset=0;offset<fields.length;offset+=50){
   const group=fields.slice(offset,offset+50);
   if(group.some(r=>!/^\w+$/.test(r.profile)||!/^\w+$/.test(r.category)))throw fail('Ungültiger Preisquellbezug.');
   const select=['id','updated_at',...group.map((r,i)=>`p${i}:prices->${r.profile}->${r.category}`)].join(',');
   const r=await fetcher(config.supabaseUrl+'/rest/v1/kva_settings?select='+encodeURIComponent(select)+'&id=eq.'+encodeURIComponent(id),{headers,redirect:'manual',signal:AbortSignal.timeout(8000)});
   if(!r.ok)throw fail('Begrenzter Preisabgleich nicht verfügbar.',503);
   const rows=await r.json();if(!Array.isArray(rows)||rows.length!==1||rows[0].id!==id)throw fail('Preisquellbindung ist nicht eindeutig.');
   const row=rows[0],previous=settings.get(id);
   if(previous&&instant(previous.updated_at)!==instant(row.updated_at))throw fail('Preisquelle während des Abgleichs verändert.');
   const output=previous||{id,updated_at:row.updated_at,prices:{}};settings.set(id,output);
   for(let i=0;i<group.length;i++){const f=group[i];if(typeof row['p'+i]!=='number'||!Number.isFinite(row['p'+i]))throw fail('Freigegebener Preiswert fehlt oder ist verändert.');(output.prices[f.profile]??={})[f.category]=row['p'+i];}
  }
 }
 return [...settings.values()];
}
export async function verifySource(db,request,seed,config,fetcher=fetch){
 if(fingerprint(seed)!==config.seedHash)throw fail('Quellenpaket verändert.');
 const headers={Authorization:request.headers.get('Authorization'),apikey:config.anonKey,Accept:'application/json'};
 const select='id,name,strasse,plz_ort,tel,email,updated_at,branches:grundlagen->ueberwachung->zweigstellen,preise,tax,tax_manual';
 // Projection is part of the query: no bank, personnel, document or other
 // application data is fetched and discarded afterwards.
 const targets=['/rest/v1/firma?select='+encodeURIComponent(select)+'&id=eq.1'];
 const rows=[];for(const target of targets){const r=await fetcher(config.supabaseUrl+target,{headers,redirect:'manual',signal:AbortSignal.timeout(8000)});if(!r.ok)throw fail('Begrenzter Endabgleich nicht verfügbar.',503);rows.push(await r.json());}
 rows.push(await readApprovedKva(seed,config,headers,fetcher));
 if(!Array.isArray(rows[0])||rows[0].length!==1||!Array.isArray(rows[1]))throw fail('Quellbindung ist nicht eindeutig.');
 const actual=normalizeSource(rows[0][0],rows[1]),expected=expectedSource(seed);
 if(fingerprint(actual)!==fingerprint(expected))throw fail('Firmen-, Standort- oder Preisquelle hat sich verändert. Keine Aktivierung; aktuellen begrenzten Stand gesondert prüfen.');
 await migrate(db);
 const proof={seedHash:config.seedHash,verifiedAt:new Date().toISOString(),sourceHash:fingerprint(actual)};
 await db.prepare("INSERT INTO ftg_shared_core_meta(key,value) VALUES('source-proof',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify(proof)).run();
 return {verified:true,verifiedAt:proof.verifiedAt,validForMinutes:5,scope:'company-sites-prices'};
}
