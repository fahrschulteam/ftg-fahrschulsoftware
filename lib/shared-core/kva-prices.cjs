'use strict';
// Explicit field meanings from the native KVA and FTG catalogue; never match labels or amounts.
(function(root){
 const fields={gb:'grundbetrag',lm:'lernmaterial',ust:'uebungsfahrt',th:'theoriepruefung',pr:'praxispruefung',unt:'unterweisung'};
 const money=['gb','lm','ust','soP','th','pr','unt','uw'];
 const copy=x=>JSON.parse(JSON.stringify(x));
 function dateToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
 function latest(rows,profile,category,date){
  const original=profile,base=({A2S:'A2',AS:'A'})[profile]||profile;
  if((original==='A2S'||original==='AS')&&category==='grundbetrag')category='grundbetrag_aufstieg';
  const alias=({A:'A2 / A',A2:'A2 / A',B197:'B'})[base];
  return rows.filter(r=>(r.profile===base||r.profile===alias)&&r.category===category&&r.effectiveFrom<=date)
   .sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom)||Number(b.profile===base)-Number(a.profile===base))[0];
 }
 function euro(r){
  if(!Number.isSafeInteger(r.amount)||r.amount<0||!['anzahl','minuten'].includes(r.unit)||!Number.isSafeInteger(r.referenceQuantity)||r.referenceQuantity<1)throw Error('Preis oder Bezugsgröße ungeklärt');
  if(r.unit==='minuten'&&r.referenceQuantity!==45||r.unit==='anzahl'&&r.referenceQuantity!==1)throw Error('Abweichende Bezugsgröße');
  return r.raw.saleEnabled===false||r.raw.saleEnabled===0||r.raw.active===false||r.raw.active===0?0:r.amount/100;
 }
 function project(state,date=dateToday()){
  const ftg=state.sources.find(s=>s.source==='ftg'),vw=state.sources.find(s=>s.source==='verwaltung');
  if(!ftg||!vw)throw Error('Gemeinsamer Preisstand unvollständig');
  const result={date,revisions:{ftg:ftg.revision,verwaltung:vw.revision},classes:{},links:{},issues:[]};
  for(const row of vw.rows.filter(r=>typeof r.sourceId==='object')){
   const {profile,category,settingId}=row.sourceId;if(settingId!=='default')continue;
   const target=result.classes[profile]||(result.classes[profile]={});
   const versions=(row.versions||[]).filter(v=>v.effectiveFrom<=date).sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom));
   target[category]=versions[0]?.amount??row.amount;
   if(!money.includes(category))continue;
   let matches=[];
   if(category==='soP'){matches=['ueberland','autobahn','dunkelheit'].map(c=>latest(ftg.rows,profile,c,date));if(matches.every(x=>!x)){const old=latest(ftg.rows,profile,'sonderfahrt',date);matches=old?[old]:[];}else if(matches.some(x=>!x)){result.issues.push({profile,category,reason:'Sonderfahrtarten unvollständig'});continue;}}
   else if(fields[category]){const r=latest(ftg.rows,profile,fields[category],date);if(r)matches=[r];}
   if(!matches.length)continue;
   result.links[row.id]=matches.map(r=>r.id);
   try{const amounts=matches.map(euro);if(amounts.some(x=>x!==amounts[0]))throw Error('Überland, Autobahn und Nacht haben unterschiedliche Preise; der bestehende KVA verwendet einen gemeinsamen Satz');target[category]=amounts[0];}
   catch(e){result.issues.push({profile,category,reason:e.message});}
  }
  return result;
 }
 function decorate(state){
  const p=project(state);state.kva=p;
  for(const row of state.sources.find(s=>s.source==='verwaltung').rows){if(typeof row.sourceId!=='object')continue;row.linkedTo=p.links[row.id]||[];row.kvaIssue=p.issues.find(i=>i.profile===row.profile&&i.category===row.category)?.reason||null;row.currentAmount=p.classes[row.profile]?.[row.category];}
  return state;
 }
 const api={project,decorate,latest,money,dateToday,copy};
 if(typeof module!=='undefined')module.exports=api;else root.FTGKvaPrices=api;
})(typeof window==='undefined'?globalThis:window);

