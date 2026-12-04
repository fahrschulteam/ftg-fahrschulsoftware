'use strict';
import * as crypto from 'node:crypto';
const copy=structuredClone, own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function validateJson(v,seen=new Set()){
 if(v===null||typeof v==='string'||typeof v==='boolean')return;
 if(typeof v==='number'){if(!Number.isFinite(v)||Object.is(v,-0)||(Number.isInteger(v)&&!Number.isSafeInteger(v)))throw Error('Zahl nicht verlustfrei speicherbar');return;}
 if(typeof v!=='object')throw Error('Nicht verlustfrei speicherbarer JSON-Wert');
 if(seen.has(v))throw Error('Zyklische Quelldaten');seen.add(v);
 if(Array.isArray(v)){if(Reflect.ownKeys(v).length!==v.length+1)throw Error('Zusatzfelder oder Lücken in Liste');for(let i=0;i<v.length;i++){const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!('value'in d)||!d.enumerable)throw Error('Lückenhafte oder dynamische Liste');validateJson(d.value,seen);}}
 else {if(Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null)throw Error('Kein einfaches JSON-Objekt');for(const k of Reflect.ownKeys(v)){const d=Object.getOwnPropertyDescriptor(v,k);if(typeof k!=='string'||!d.enumerable||!('value'in d))throw Error('Nicht serialisierbares Quellfeld');validateJson(d.value,seen);}}
 seen.delete(v);
}
function stable(v){if(Array.isArray(v))return '['+v.map(stable).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';return JSON.stringify(v);}
const hash=v=>crypto.createHash('sha256').update(stable(v)).digest('hex');
function snapshot(source,raw){if(!['ftg','verwaltung'].includes(source))throw Error('Unbekannte Quelle');validateJson(raw);return {source,revision:1,checksum:hash(raw),raw:copy(raw),history:[]};}
function check(s){validateJson(s.raw);if(hash(s.raw)!==s.checksum)throw Error('Quellstand verändert');}
function view(s){check(s);const rows=[];
 if(s.source==='ftg')for(const r of s.raw.price_catalog||[]){if(!r.id)throw Error('FTG-ID fehlt');rows.push({id:'ftg:'+r.id,sourceId:r.id,source:'ftg',label:r.description,profile:r.profile,category:r.category,amount:r.grossAmountCents,currencyScale:'cent',basis:'gross',tax:r.taxRate,unit:r.quantityUnit,referenceQuantity:r.referenceQuantity,effectiveFrom:r.effectiveFrom,raw:copy(r)});}
 else {
 const f=s.raw.firma||{},prices=f.preise||{};
 for(const key of Object.keys(prices)){if(key.startsWith('_'))continue;const value=prices[key];rows.push({id:'verwaltung:firma.preise:'+encodeURIComponent(key),sourceId:key,source:'verwaltung',label:key,amount:value,currencyScale:'euro',basis:prices._brutto===true?'gross':'legacy-net-invoice',tax:own(f,'tax')?f.tax:null,unit:'unspecified',referenceQuantity:null,effectiveFrom:null,raw:copy(value),versions:copy(prices._versions?.[key]||[]),requiresReview:prices._brutto!==true||typeof value!=='number'});}
 const settings=s.raw.kva_settings||[];
 for(const setting of settings)for(const [profile,values] of Object.entries(setting.prices||{})){if(!values||typeof values!=='object'||Array.isArray(values))continue;for(const [category,value] of Object.entries(values)){rows.push({id:'verwaltung:kva:'+encodeURIComponent(setting.id)+':'+encodeURIComponent(profile)+':'+encodeURIComponent(category),sourceId:{settingId:setting.id,profile,category},source:'verwaltung',label:profile+' / '+category,profile,category,amount:copy(value),currencyScale:['gb','lm','ust','soP','unt','th','pr','uw'].includes(category)?'euro':null,basis:['gb','lm','ust','soP','unt','th','pr','uw'].includes(category)?'gross':'not-a-confirmed-price',kind:['n','soN'].includes(category)?'quantity':['gb','lm','ust','soP','unt','th','pr','uw'].includes(category)?'price':'unclassified',tax:null,unit:'unspecified',referenceQuantity:null,effectiveFrom:null,requiresReview:true,raw:copy(value)});}}
 }
 for(const row of rows)if(typeof row.sourceId==='object')row.versions=copy((s.raw.kva_versions||[]).filter(v=>v.settingId===row.sourceId.settingId&&v.profile===row.profile&&v.category===row.category));
 if(new Set(rows.map(x=>x.id)).size!==rows.length)throw Error('Doppelte Quellkennung');return rows;
}
function restore(s){check(s);return copy(s.raw);}
// Explicit, review-only correspondence. Neither names nor numeric equality establish identity.
function compare(a,b,links=[]){const left=view(a),right=view(b),pairs=[],used=new Set();for(const link of links){if(!link.left||!link.right||used.has(link.left)||used.has(link.right))throw Error('Zuordnung mehrfach oder unvollständig');const l=left.find(x=>x.id===link.left),r=right.find(x=>x.id===link.right);if(!l||!r)throw Error('Zuordnungsquelle fehlt');used.add(l.id);used.add(r.id);const issues=[];for(const field of ['basis','tax','unit','referenceQuantity','effectiveFrom','currencyScale','profile','category'])if(l[field]!==r[field])issues.push(field);const normalized=x=>typeof x.amount==='number'&&Number.isFinite(x.amount)?x.currencyScale==='cent'?x.amount:x.currencyScale==='euro'?Math.round(x.amount*100):null:null;const la=normalized(l),ra=normalized(r);if(la===null||ra===null||la!==ra)issues.push('amount');if(l.requiresReview||r.requiresReview)issues.push('sourceMeaning');pairs.push({left:l.id,right:r.id,issues,status:issues.length?'review':'explicit-link',automaticallyWritable:false});}return {left,right,pairs,unlinked:[...left,...right].filter(x=>!used.has(x.id)).map(x=>x.id)};}
// Writes create a new envelope revision; original snapshot and archives are immutable.
function amend(s,expectedRevision,sourceId,patch){check(s);if(expectedRevision!==s.revision)throw Error('Versionskonflikt');if(!patch||Array.isArray(patch)||typeof patch!=='object')throw Error('Änderung fehlt');const next=copy(s);
 if(s.source==='ftg'){
 const rows=next.raw.price_catalog||[],matches=rows.filter(r=>r.id===sourceId);if(matches.length!==1)throw Error('Quellkennung nicht eindeutig');
 const allowed=['description','grossAmountCents','taxRate','quantityUnit','referenceQuantity','active','saleEnabled','bookOnEnrollment'];if(Object.keys(patch).some(k=>!allowed.includes(k)))throw Error('Nicht freigegebenes Feld');
 const r={...matches[0],...copy(patch)};
 if(typeof r.description!=='string'||!r.description.trim()||!Number.isSafeInteger(r.grossAmountCents)||r.grossAmountCents<0||![0,7,19].includes(r.taxRate)||!['anzahl','minuten'].includes(r.quantityUnit)||!Number.isSafeInteger(r.referenceQuantity)||r.referenceQuantity<1||r.referenceQuantity>(r.quantityUnit==='minuten'?1440:10000))throw Error('Preis oder Bezugsgröße ungültig');
 for(const k of ['active','saleEnabled','bookOnEnrollment'])if(own(patch,k)&&typeof patch[k]!=='boolean')throw Error('Ungültiger Schalter');
 Object.assign(matches[0],r);
 }else {
 if(Object.keys(patch).some(k=>k!=='amount')||!own(patch,'amount'))throw Error('Nur expliziter Quellpreis editierbar');
 const prices=next.raw.firma?.preise;if(!prices||!own(prices,sourceId)||sourceId.startsWith('_'))throw Error('Quellpreis fehlt');
 if(prices._brutto!==true)throw Error('Alte Netto/Brutto-Logik muss vor Bearbeitung geklärt werden');
 const n=patch.amount;if(typeof n!=='number'||!Number.isFinite(n)||n<0||Math.abs(n*100-Math.round(n*100))>0.000001)throw Error('Eurobetrag mit höchstens zwei Nachkommastellen erforderlich');prices[sourceId]=n;
 }
 next.history.push({revision:s.revision,checksum:s.checksum,raw:copy(s.raw)});next.revision++;next.checksum=hash(next.raw);return next;
}
function amendKva(s,expectedRevision,identity,value){check(s);if(s.source!=='verwaltung'||expectedRevision!==s.revision)throw Error('Versionskonflikt');
 const allowedPrices=['gb','lm','ust','soP','unt','th','pr'];const allowedCounts=['n','soN'];
 if(!identity||![...allowedPrices,...allowedCounts].includes(identity.category))throw Error('KVA-Feld nicht freigegeben');
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||(allowedCounts.includes(identity.category)?!Number.isSafeInteger(value):Math.abs(value*100-Math.round(value*100))>0.000001))throw Error('KVA-Wert ungültig');
 const next=copy(s),settings=(next.raw.kva_settings||[]).filter(x=>x.id===identity.settingId);if(settings.length!==1||!settings[0].prices?.[identity.profile]||!own(settings[0].prices[identity.profile],identity.category))throw Error('KVA-Quellfeld fehlt');
 settings[0].prices[identity.profile][identity.category]=value;next.history.push({revision:s.revision,checksum:s.checksum,raw:copy(s.raw)});next.revision++;next.checksum=hash(next.raw);return next;
}
// Correct the availability of the currently applicable position without changing its price or date.
function activateCurrent(s,expectedRevision,sourceId,today){
 check(s);if(s.source!=='ftg'||s.revision!==expectedRevision)throw Error('Versionskonflikt');
 const rows=s.raw.price_catalog||[],row=rows.find(x=>x.id===sourceId);
 if(!row||row.effectiveFrom>today||!(row.grossAmountCents>0)||rows.some(x=>x.profile===row.profile&&x.category===row.category&&x.effectiveFrom>row.effectiveFrom&&x.effectiveFrom<=today))throw Error('Nur ein aktueller, bepreister Eintrag kann freigegeben werden.');
 if((row.active===true||row.active===1)&&(row.saleEnabled===true||row.saleEnabled===1))throw Error('Dieser Preis ist bereits freigegeben.');
 return amend(s,expectedRevision,sourceId,{active:true,saleEnabled:true});
}
function datedVersion(s,expectedRevision,sourceId,effectiveFrom,patch={}){check(s);if(s.source!=='ftg'||expectedRevision!==s.revision)throw Error('Versionskonflikt');
 if(typeof effectiveFrom!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)||Number.isNaN(Date.parse(effectiveFrom))||new Date(effectiveFrom).toISOString().slice(0,10)!==effectiveFrom)throw Error('Gültigkeitsdatum ungültig');
 const rows=s.raw.price_catalog||[],matches=rows.filter(x=>x.id===sourceId);if(matches.length!==1)throw Error('Quellposition fehlt');const old=matches[0];
 if(effectiveFrom<=old.effectiveFrom)throw Error('Neue Gültigkeit muss nach der Ausgangsversion liegen');
 if(rows.some(x=>x.profile===old.profile&&x.category===old.category&&x.effectiveFrom===effectiveFrom))throw Error('Für diesen Tag existiert bereits eine Preisversion');
 const validated=amend(s,expectedRevision,sourceId,patch).raw.price_catalog.find(x=>x.id===sourceId);const next=copy(s);
 const id='shared-version-'+hash({sourceId,profile:old.profile,category:old.category,effectiveFrom}).slice(0,24);
 if(rows.some(x=>x.id===id))throw Error('Preiskennung bereits vorhanden');
 next.raw.price_catalog.push({...validated,id,effectiveFrom,predecessorId:sourceId});next.history.push({revision:s.revision,checksum:s.checksum,raw:copy(s.raw)});next.revision++;next.checksum=hash(next.raw);return next;
}
function createAdditional(s,expectedRevision,input){check(s);if(s.source!=='ftg'||expectedRevision!==s.revision)throw Error('Versionskonflikt');if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Leistungsangaben fehlen');const fields=['description','grossAmountCents','taxRate','quantityUnit','referenceQuantity','effectiveFrom','licenseClass'];if(Object.keys(input).some(k=>!fields.includes(k))||fields.some(k=>!own(input,k)))throw Error('Leistungsangaben unvollständig oder unbekannt');const classes=['','AM','A1','A2','A','B','BE','C1','C1E','C','CE','D1','D1E','D','DE','L','T','B197','B96','B196'];if(!classes.includes(input.licenseClass))throw Error('Klasse ungültig');const date=input.effectiveFrom;if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Gültigkeitsdatum ungültig');const key=crypto.randomUUID(),row={id:'shared-new-'+key,profile:'Zusatzleistungen'+(input.licenseClass?'|'+input.licenseClass:''),category:'custom_'+key,description:input.description,grossAmountCents:input.grossAmountCents,taxRate:input.taxRate,quantityUnit:input.quantityUnit,referenceQuantity:input.referenceQuantity,effectiveFrom:date,active:true,saleEnabled:true,bookOnEnrollment:false,source:'Gemeinsam angelegte Zusatzleistung',sortOrder:300,updatedAt:new Date().toISOString()};const next=copy(s);next.raw.price_catalog.push(row);next.checksum=hash(next.raw);amend(next,expectedRevision,row.id,{});next.history.push({revision:s.revision,checksum:s.checksum,raw:copy(s.raw)});next.revision++;next.checksum=hash(next.raw);return next;}

function courseVersion(s,expectedRevision,sourceId,input){check(s);if(s.source!=='verwaltung'||s.revision!==expectedRevision)throw Error('Versionskonflikt');
 const prices=s.raw.firma?.preise;if(!prices||!own(prices,sourceId)||sourceId.startsWith('_')||['constructor','prototype'].includes(sourceId)||prices._brutto!==true)throw Error('Quellpreis oder Netto/Brutto-Klärung fehlt');
 const {amount,taxRate,offered,effectiveFrom}=input||{};
 if(typeof amount!=='number'||!Number.isFinite(amount)||amount<0||Math.abs(amount*100-Math.round(amount*100))>0.000001||![0,7,19].includes(taxRate)||typeof offered!=='boolean')throw Error('Bruttopreis, Steuersatz und Verfügbarkeit ausdrücklich angeben');
 if(typeof effectiveFrom!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)||Number.isNaN(Date.parse(effectiveFrom))||new Date(effectiveFrom).toISOString().slice(0,10)!==effectiveFrom)throw Error('Gültigkeitsdatum fehlt oder ist ungültig');
 const next=copy(s),meta=next.raw.firma.preise._versions||(next.raw.firma.preise._versions={}),versions=meta[sourceId]||[];
 if(versions.some(v=>v.effectiveFrom===effectiveFrom))throw Error('Für diesen Tag besteht bereits eine Preisversion');
 meta[sourceId]=[...versions,{amount,taxRate,offered,effectiveFrom,basis:'gross'}].sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom));
 next.history.push({revision:s.revision,checksum:s.checksum,raw:copy(s.raw)});next.revision++;next.checksum=hash(next.raw);return next;
}

function kvaVersion(s,expectedRevision,identity,input){
 check(s);if(s.source!=='verwaltung'||s.revision!==expectedRevision)throw Error('Versionskonflikt');
 const allowed=['gb','lm','ust','soP','th','pr','unt','uw'];
 if(!identity||identity.settingId!=='default'||!allowed.includes(identity.category))throw Error('Nur KVA-Geldbeträge sind freigegeben');
 const row=(s.raw.kva_settings||[]).find(r=>r.id===identity.settingId)?.prices?.[identity.profile];
 if(!row||!own(row,identity.category)||typeof row[identity.category]!=='number')throw Error('KVA-Quellpreis fehlt');
 const {amount,effectiveFrom}=input||{};
 if(typeof amount!=='number'||!Number.isFinite(amount)||amount<0||Math.abs(amount*100-Math.round(amount*100))>0.000001)throw Error('Eurobetrag mit höchstens zwei Nachkommastellen erforderlich');
 if(typeof effectiveFrom!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)||Number.isNaN(Date.parse(effectiveFrom))||new Date(effectiveFrom).toISOString().slice(0,10)!==effectiveFrom)throw Error('Gültigkeitsdatum ungültig');
 const next=copy(s),versions=next.raw.kva_versions||(next.raw.kva_versions=[]);
 if(versions.some(v=>v.settingId===identity.settingId&&v.profile===identity.profile&&v.category===identity.category&&v.effectiveFrom===effectiveFrom))throw Error('Für diesen Tag besteht bereits ein Preisstand');
 versions.push({...identity,amount,effectiveFrom});next.history.push({revision:s.revision,checksum:s.checksum,raw:copy(s.raw)});next.revision++;next.checksum=hash(next.raw);return next;
}


export {activateCurrent,kvaVersion,snapshot,view,restore,compare,amend,amendKva,datedVersion,createAdditional,courseVersion,hash};
