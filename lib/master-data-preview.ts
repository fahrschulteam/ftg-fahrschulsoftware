// Read-only comparison contract. Original records and unknown fields remain intact.
export type MasterDomain='staff'|'vehicles'|'locations';
export type MasterRow=Record<string,unknown>&{id:string};
export type MasterSnapshot={format:'ftg-master-preview';version:1;sourceId:string;capturedAt:string;scope:string;domains:Record<MasterDomain,MasterRow[]>;[key:string]:unknown};
export const previewDomains:MasterDomain[]=['staff','vehicles','locations'];
export function validateMasterSnapshot(value:unknown):MasterSnapshot{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Bitte eine FTG-Stammdaten-Momentaufnahme auswählen.');
 const s=value as MasterSnapshot;
 if(s.format!=='ftg-master-preview'||s.version!==1||!['ftg','verwaltung'].includes(s.sourceId)||typeof s.scope!=='string'||!s.scope||typeof s.capturedAt!=='string'||!Number.isFinite(Date.parse(s.capturedAt)))throw Error('Format, Quelle oder Erfassungszeit der Datei ist ungültig.');
 if(!s.domains||typeof s.domains!=='object')throw Error('Die Datenbereiche fehlen.');
 for(const domain of previewDomains){
  const rows=s.domains[domain];if(!Array.isArray(rows)||rows.length>10000)throw Error('Datenbereich fehlt oder überschreitet 10.000 Einträge. Die Datei wird vollständig abgewiesen, nicht gekürzt.');
  const ids=new Set<string>();for(const row of rows){if(!row||typeof row!=='object'||Array.isArray(row)||typeof row.id!=='string'||!row.id||ids.has(row.id))throw Error('Leere oder doppelte Quellkennung im Bereich '+domain+'. Es wurde nichts übernommen.');ids.add(row.id);}
 }
 function inspect(v:unknown,depth=0){if(depth>80)throw Error('Die Verschachtelung ist zu tief. Datei unverändert aufbewahren.');if(typeof v==='number'&&(!Number.isFinite(v)||(Number.isInteger(v)&&!Number.isSafeInteger(v))))throw Error('Eine Zahl kann nicht verlustfrei gelesen werden. Bitte große Kennungen als Text exportieren.');if(v&&typeof v==='object')for(const x of Object.values(v))inspect(x,depth+1);}
 inspect(s);return s;
}
const text=(v:unknown)=>v===undefined||v===null?'':typeof v==='object'?JSON.stringify(v):String(v);
const norm=(v:unknown)=>text(v).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('de').trim().replace(/\s+/g,' ');
function list(v:unknown):string[]{if(Array.isArray(v))return v.map(text);if(typeof v==='string'){try{const a=JSON.parse(v);if(Array.isArray(a))return a.map(text);}catch{}return v?[v]:[];}return [];}
function value(r:MasterRow,source:string,field:string):string{
 const own=source==='ftg';
 const fields:Record<string,unknown>={name:own?[r.firstName,r.lastName].filter(Boolean).join(' '):[r.vorname,r.nachname].filter(Boolean).join(' '),email:r.email,phone:own?r.phone:r.telefon,status:r.status,role:own?r.role:r.rolle,classes:own?r.licenseClasses:r.klassen,branches:own?r.branches:r.standort,plate:own?r.plate:r.kennzeichen,brand:own?r.brand:r.marke,model:own?r.model:r.modell,hu:own?r.nextHu:r.hu_faellig,sp:own?r.nextSp:r.sp_faellig,odometer:own?r.odometer:r.kmstand,locationName:r.name,locationType:r.locationType};
 return ['classes','branches'].includes(field)?list(fields[field]).sort().join(' · '):text(fields[field]);
}
export function masterLabel(row:MasterRow,source:string,domain:MasterDomain){return domain==='staff'?value(row,source,'name'):domain==='vehicles'?value(row,source,'plate'):text(row.name);}
export type MasterDifference={field:string;label:string;ftg:string;verwaltung:string};
const compareFields:Record<MasterDomain,[string,string][]>={staff:[['name','Name'],['email','E-Mail'],['phone','Telefon'],['status','Status'],['role','Rolle'],['classes','Klassen'],['branches','Standorte']],vehicles:[['plate','Kennzeichen'],['brand','Marke'],['model','Modell'],['status','Status'],['hu','HU'],['sp','SP'],['odometer','Kilometerstand']],locations:[['locationName','Bezeichnung'],['locationType','Standortart']]};
function matchKey(r:MasterRow,source:string,d:MasterDomain){const s=norm(masterLabel(r,source,d));return !s?'':d==='vehicles'?s.replace(/[^a-z0-9]/g,''):d==='locations'?text(r.locationType)+':'+s:s;}
export type MasterComparison={key:string;label:string;state:'candidate'|'different'|'ambiguous'|'ftg-only'|'source-only';ftg?:MasterRow;verwaltung?:MasterRow;differences:MasterDifference[];candidates?:MasterRow[]};
export function compareMasterData(ftg:MasterSnapshot,remote:MasterSnapshot,domain:MasterDomain):MasterComparison[]{
 validateMasterSnapshot(ftg);validateMasterSnapshot(remote);if(ftg.sourceId!=='ftg'||remote.sourceId!=='verwaltung')throw Error('Bitte unterschiedliche Datenquellen vergleichen.');
 const index=new Map<string,MasterRow[]>(),leftIndex=new Map<string,number>(),used=new Set<string>();
 for(const row of remote.domains[domain]){const k=matchKey(row,'verwaltung',domain);if(k)index.set(k,[...(index.get(k)||[]),row]);}
 for(const row of ftg.domains[domain]){const k=matchKey(row,'ftg',domain);if(k)leftIndex.set(k,(leftIndex.get(k)||0)+1);}
 const output:MasterComparison[]=ftg.domains[domain].map(row=>{
  const k=matchKey(row,'ftg',domain),candidates=k?index.get(k)||[]:[],base={key:'ftg:'+row.id,label:masterLabel(row,'ftg',domain)||row.id,ftg:row,differences:[] as MasterDifference[]};
  if(!candidates.length)return {...base,state:'ftg-only'};
  if(candidates.length>1||(leftIndex.get(k)||0)>1)return {...base,state:'ambiguous',candidates};
  const other=candidates[0];used.add(other.id);
  const differences=compareFields[domain].flatMap(([field,label])=>{const a=value(row,'ftg',field),b=value(other,'verwaltung',field);return a===b?[]:[{field,label,ftg:a,verwaltung:b}];});
  return {...base,verwaltung:other,differences,state:differences.length?'different':'candidate'};
 });
 for(const row of remote.domains[domain])if(!used.has(row.id))output.push({key:'verwaltung:'+row.id,label:masterLabel(row,'verwaltung',domain)||row.id,state:'source-only',verwaltung:row,differences:[]});
 return output;
}
