import {previewDomains,validateMasterSnapshot,masterLabel,type MasterDomain,type MasterRow,type MasterSnapshot} from './master-data-preview';
import {canonicalJson,recordHash,reviewKey,type MasterReview} from './master-review-contract';

// Explicit field contract: roles, statuses, dates, money, lists and HR extensions
// have different semantics and deliberately have no automatic conversion.
export const planFields:Record<MasterDomain,{key:string;label:string;ftg:string;verwaltung:string}[]>={
 staff:[{key:'firstName',label:'Vorname',ftg:'firstName',verwaltung:'vorname'},{key:'lastName',label:'Nachname',ftg:'lastName',verwaltung:'nachname'},{key:'email',label:'E-Mail',ftg:'email',verwaltung:'email'},{key:'phone',label:'Telefon',ftg:'phone',verwaltung:'telefon'}],
 vehicles:[{key:'plate',label:'Kennzeichen',ftg:'plate',verwaltung:'kennzeichen'},{key:'brand',label:'Marke',ftg:'brand',verwaltung:'marke'},{key:'model',label:'Modell',ftg:'model',verwaltung:'modell'}],
 locations:[{key:'name',label:'Bezeichnung',ftg:'name',verwaltung:'name'}]
};
export type FieldChoice='ftg'|'verwaltung'|'separate';
export type PlanChoices=Record<string,Record<string,FieldChoice>>;
export type PlanField={key:string;label:string;ftgKey:string;remoteKey:string;ftg:unknown;verwaltung:unknown;choice:FieldChoice|'';equal:boolean;blocked:string;changes:{source:'ftg'|'verwaltung';field:string;before:unknown;after:unknown}[]};
export type PlanPair={reviewId:string;revision:number;domain:MasterDomain;label:string;ftgId:string;remoteId:string;blocked:string[];fields:PlanField[];ftg:MasterRow|undefined;verwaltung:MasterRow|undefined};
export type MasterPlan={format:'ftg-master-transfer-plan';version:1;createdAt:string;executable:false;scope:string;pairs:PlanPair[];summary:{confirmed:number;blocked:number;unresolvedFields:number;proposedChanges:number;ownWithoutConfirmation:number;remoteWithoutConfirmation:number};gates:string[]};
const has=(r:MasterRow,k:string)=>Object.prototype.hasOwnProperty.call(r,k);
const empty=(v:unknown)=>typeof v!=='string'||!v.trim();
export async function buildMasterPlan(own:MasterSnapshot,remote:MasterSnapshot,reviews:MasterReview[],choices:PlanChoices):Promise<MasterPlan>{
 validateMasterSnapshot(own);validateMasterSnapshot(remote);if(own.sourceId!=='ftg'||remote.sourceId!=='verwaltung')throw Error('Unterschiedliche Quellen erforderlich.');
 if(!Array.isArray(reviews)||reviews.length>30000||!choices||typeof choices!=='object'||Array.isArray(choices))throw Error('Ungültiger Prüfverlauf oder Planumfang.');
 const reviewIds=new Set<string>();for(const r of reviews){if(!r||typeof r.id!=='string'||reviewIds.has(r.id)||!previewDomains.includes(r.domain as MasterDomain)||!['confirmed','rejected','deferred','revoked'].includes(r.state)||!Number.isSafeInteger(r.revision)||r.revision<1)throw Error('Ungültige oder doppelte Prüfentscheidung.');reviewIds.add(r.id);}
 for(const [id,fields] of Object.entries(choices)){const r=reviews.find(x=>x.id===id&&x.state==='confirmed');if(!r||!fields||typeof fields!=='object'||Array.isArray(fields))throw Error('Feldentscheidung ohne bestätigte Zuordnung.');for(const [key,v] of Object.entries(fields))if(!planFields[r.domain as MasterDomain].some(f=>f.key===key)||!['ftg','verwaltung','separate'].includes(v))throw Error('Unbekannte Feldentscheidung.');}
 const confirmed=reviews.filter(r=>r.state==='confirmed');const pairs:PlanPair[]=[];
 const usedOwn=new Set<string>(),usedRemote=new Set<string>();
 for(const r of confirmed){
  if(!previewDomains.includes(r.domain as MasterDomain))throw Error('Unbekannter Prüfbereich. Plan vollständig abgewiesen.');
  const domain=r.domain as MasterDomain,a=own.domains[domain].find(x=>x.id===r.ftgId),b=remote.domains[domain].find(x=>x.id===r.remoteId),blocked:string[]=[];
  if(r.id!==await reviewKey(domain,r.ftgId,r.remoteId))blocked.push('Prüfkennung stimmt nicht.');
  if(!a||!b)blocked.push('Eintrag fehlt im geladenen Lesestand.');
  if(a&&await recordHash(a)!==r.ftgHash)blocked.push('FTG-Angaben seit Bestätigung geändert.');
  if(b&&await recordHash(b)!==r.remoteHash)blocked.push('Verwaltungsangaben seit Bestätigung geändert.');
  if(confirmed.some(x=>x.id!==r.id&&x.domain===domain&&(x.ftgId===r.ftgId||x.remoteId===r.remoteId)))blocked.push('Mehrfach bestätigte Kennung.');
  if(domain==='locations'&&(a?.locationType!=='schoolBranch'||b?.locationType!=='schoolBranch'))blocked.push('Unterschiedliche Standortarten werden getrennt geführt.');
  const fields:PlanField[]=a&&b?planFields[domain].map(f=>{
   const av=has(a,f.ftg)?a[f.ftg]:null,bv=has(b,f.verwaltung)?b[f.verwaltung]:null,equal=canonicalJson(av)===canonicalJson(bv),choice=choices[r.id]?.[f.key]||'';
   if(choice&&!['ftg','verwaltung','separate'].includes(choice))throw Error('Unbekannte Feldentscheidung.');
   const source=choice==='ftg'?av:bv;let fieldBlock='';
   if(!equal&&choice&&choice!=='separate'&&(empty(source)||(av!==null&&typeof av!=='string')||(bv!==null&&typeof bv!=='string')))fieldBlock='Ein leerer führender Wert oder ein anderes Datenformat wird nicht übertragen; Werte getrennt behalten.';
   const changes:PlanField['changes']=!blocked.length&&!fieldBlock&&!equal&&choice&&choice!=='separate'?[{source:choice==='ftg'?'verwaltung':'ftg',field:choice==='ftg'?f.verwaltung:f.ftg,before:choice==='ftg'?bv:av,after:source}]:[];
   return {key:f.key,label:f.label,ftgKey:f.ftg,remoteKey:f.verwaltung,ftg:av,verwaltung:bv,choice,equal,blocked:fieldBlock,changes};
  }):[];
  pairs.push({reviewId:r.id,revision:r.revision,domain,label:a?masterLabel(a,'ftg',domain):r.ftgId,ftgId:r.ftgId,remoteId:r.remoteId,blocked,fields,ftg:a,verwaltung:b});
  if(!blocked.length){usedOwn.add(domain+':'+r.ftgId);usedRemote.add(domain+':'+r.remoteId);}
 }
 const fields=pairs.flatMap(p=>p.fields);
 return {format:'ftg-master-transfer-plan',version:1,createdAt:new Date().toISOString(),executable:false,scope:'Entwurf aus bestätigten Identitäten. Keine ausführbare Migration, keine Synchronisierung, kein vollständiges Backup. Alle übrigen Felder bleiben je Quelle erhalten.',pairs,summary:{confirmed:pairs.length,blocked:pairs.filter(p=>p.blocked.length).length,unresolvedFields:fields.filter(f=>!f.equal&&(!f.choice||f.blocked)).length,proposedChanges:fields.reduce((n,f)=>n+f.changes.length,0),ownWithoutConfirmation:previewDomains.reduce((n,d)=>n+own.domains[d].filter(r=>!usedOwn.has(d+':'+r.id)).length,0),remoteWithoutConfirmation:previewDomains.reduce((n,d)=>n+remote.domains[d].filter(r=>!usedRemote.has(d+':'+r.id)).length,0)},gates:['Vollständige Sicherung beider Apps einschließlich Dateien und Offline-Beständen','Wiederherstellung in getrennter Umgebung und geprüfter Rückweg','Frische authentifizierte Quellen und Feldrechte je App','Versionierte Schreibschnittstellen und paralleler Probelauf']};
}
export async function makePlanPackage(own:MasterSnapshot,sourceText:string,reviews:MasterReview[],choices:PlanChoices){
 const remote=validateMasterSnapshot(JSON.parse(sourceText)),plan=await buildMasterPlan(own,remote,reviews,choices);
 const payload={own,sourceText,reviews,choices,plan};return {format:'ftg-master-plan-package',version:1,payload,checksum:await recordHash(payload)};
}
export async function openPlanPackage(value:unknown){
 const p=value as Awaited<ReturnType<typeof makePlanPackage>>;
 if(!p||p.format!=='ftg-master-plan-package'||p.version!==1||!p.payload||await recordHash(p.payload)!==p.checksum)throw Error('Übernahmeplan unvollständig oder verändert.');
 const {own,sourceText,reviews,choices}=p.payload;
 if(!Array.isArray(reviews)||!choices||typeof choices!=='object'||Array.isArray(choices))throw Error('Ungültige Planentscheidungen.');
 const remote=validateMasterSnapshot(JSON.parse(sourceText));await buildMasterPlan(own,remote,reviews,choices);
 const known=new Map(reviews.filter(r=>r.state==='confirmed').map(r=>[r.id,r]));
 for(const [id,fields] of Object.entries(choices)){const r=known.get(id);if(!r||!fields||typeof fields!=='object'||Array.isArray(fields))throw Error('Feldentscheidung ohne bestätigte Zuordnung.');for(const [key,v] of Object.entries(fields))if(!planFields[r.domain as MasterDomain]?.some(f=>f.key===key)||!['ftg','verwaltung','separate'].includes(v))throw Error('Unbekannte Feldentscheidung.');}
 return {own,remote,sourceText,choices,archivedReviews:reviews};
}
