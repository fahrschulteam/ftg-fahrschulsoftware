// Sources: FahrschAusbO §§ 4–7, Anlagen 2.8, 4 und 5 (checked 20.09.2026).
export type TrainingStudent = {licenseClass:string; data:Record<string,unknown>};
export type PracticeMinimum = {label:string; practice:number|null; overland:number; autobahn:number; night:number};
export const requirementLabels:Record<string,string>={requiredBasic:'Grundstoff (90 Min.)',requiredExtra:'Zusatzstoff (90 Min.)',requiredPractice:'Grundausbildung (45 Min.)',requiredOverland:'Überland (45 Min.)',requiredAutobahn:'Autobahn (45 Min.)',requiredNight:'Dunkelheit (45 Min.)'};
export function licenseClasses(value:unknown):string[]{return [...new Set((Array.isArray(value)?value:[value]).flatMap(v=>String(v||'').toUpperCase().split(/[,;+\/\s]+/)).map(c=>c==='B197'||c==='BF17'?'B':c).filter(Boolean))]}
export function trainingRequirements(student:TrainingStudent){
 const d=student.data,cs=licenseClasses(Array.isArray(d.licenseClasses)&&d.licenseClasses.length?d.licenseClasses:student.licenseClass),owned=licenseClasses(d.existingLicense);
 // Include lower classes when the explicitly recorded licence entails them.
 for(const [higher,lower] of [['CE','C'],['C','C1'],['C1E','C1'],['DE','D'],['D','D1'],['D1E','D1'],['BE','B']])if(owned.includes(higher)&&!owned.includes(lower))owned.push(lower);
 const has=(c:string)=>owned.includes(c), notes:string[]=[], parts:PracticeMinimum[]=[];
 const prior=String(d.priorLicenseDuration||''), exception=String(d.trainingException||'');
 const known=new Set(['AM','A1','A2','A','B','BE','B96','B196','C1','C1E','C','CE','D1','D1E','D','DE','L','T']);
 const hasPrior=owned.some(c=>known.has(c)||/^[1-5][AB]?$/.test(c));
 if(owned.length&&!hasPrior&&!/^(KEINE?|NEIN|OHNE|-)\b/.test(String(d.existingLicense).toUpperCase()))notes.push('Vorbesitz bitte mit Fahrerlaubnisklassen angeben, z. B. B, A1.');
 let basic:number|null=hasPrior?6:12,extra:number|null=0,unknown=false;
 const add=(label:string,o:number,a:number,n:number,p:number|null=null)=>parts.push({label,practice:p,overland:o,autobahn:a,night:n});
 const exempt=exception==='section7'||(prior==='at_least_2'&&((cs.length===1&&cs[0]==='A2'&&has('A1'))||(cs.length===1&&cs[0]==='A'&&has('A2'))));
 if(exempt){basic=0;notes.push('Ausnahme nach § 7 FahrschAusbO: keine vorgeschriebenen Mindeststunden. Ausbildungsreife ist durch den Fahrlehrer zu beurteilen.');}
 else {
  const cJoint=cs.includes('C')&&cs.includes('CE')&&!has('C')&&d.jointTraining!=='separate';
  const c1Joint=cs.includes('C1')&&cs.includes('C1E')&&!has('C1')&&d.jointTraining!=='separate';
  if(cJoint){add('C · Solo',3,1,0);add('CE · Zug',5,2,3);notes.push('Gemeinsamer Erwerb C/CE: 8 Überland, 3 Autobahn, 3 Dunkelheit. Bei Abbruch der Anhängerausbildung ist das Soll der Soloklasse erneut zu prüfen (§ 6).');}
  if(c1Joint){add('C1 · Solo',1,1,0);add('C1E · Zug',3,1,2);notes.push('Gemeinsamer Erwerb C1/C1E: 4 Überland, 2 Autobahn, 2 Dunkelheit. Bei Abbruch der Anhängerausbildung ist das Soll der Soloklasse erneut zu prüfen (§ 6).');}
  for(const c of cs){
   if(!known.has(c)){unknown=true;notes.push(`Klasse ${c}: Ausbildungsumfang gesondert prüfen.`);continue;}
   const theory:Record<string,number>={AM:2,A1:4,A2:4,A:4,B:2,BE:0,C1:has('D')||has('D1')?2:6,C1E:0,C:has('D')?2:has('C1')||has('D1')?4:10,CE:4,D1:has('C')||has('C1')?4:10,D:has('C')||has('D1')?8:has('C1')?12:18,D1E:0,DE:0,L:2,T:6};
   if(c==='B196'){unknown=true;if(cs.length===1){basic=null;extra=null;}notes.push('B196: gesonderte Fahrerschulung nach FeV Anlage 7b mit mindestens 4 Unterrichtseinheiten Theorie und 5 Unterrichtseinheiten Praxis zu jeweils 90 Minuten.');continue;}
   if(c==='B96'){unknown=true;if(cs.length===1){basic=null;extra=null;}notes.push('B96 ist eine gesonderte Fahrerschulung nach FeV Anlage 7a; mindestens 150 Minuten Theorie, 210 Minuten praktische Übungen und 60 Minuten fahrpraktische Übungen. Kein regulärer Theorie-/Sonderfahrten-Sollvergleich.');continue;}
   if(extra!==null)extra+=theory[c]||0;
   if((cJoint&&['C','CE'].includes(c))||(c1Joint&&['C1','C1E'].includes(c)))continue;
   if(['A1','A2','A','B'].includes(c)){
    const upgrade=(c==='A2'&&has('A1'))||(c==='A'&&(has('A1')||has('A2')));
    if(upgrade&&((c==='A2'&&has('A1'))||(c==='A'&&has('A2')))&&!['under_2','at_least_2'].includes(prior)){unknown=true;basic=null;extra=null;notes.push('Für den Stufenaufstieg die Dauer des A1-/A2-Vorbesitzes auswählen.');}
    if(upgrade)add(c,3,2,1);else add(c,5,4,3);
   }else if(['BE','C1','C1E'].includes(c))add(c,3,1,1);
   else if(c==='C'){if(has('C1'))add(c,3,1,1);else add(c,5,2,3);}
   else if(c==='CE')add(c,5,2,3);
   else if(['D1E','DE'].includes(c))add(c,3,1,1,4);
   else if(c==='D'||c==='D1'){
    if(c==='D'&&has('D1'))add(c,5,5,5,20);
    else if(!['over_2','up_to_2'].includes(prior)){unknown=true;notes.push(`${c}: Vorbesitzdauer (mehr als / bis 2 Jahre) fehlt; praktisches Soll noch nicht bestimmbar.`);}
    else {const longer=prior==='over_2';const v=has('C')?(c==='D'?(longer?[7,8,4,3]:[14,16,8,6]):(longer?[6,4,2,2]:[8,8,4,4])):(c==='D'?(longer?[33,12,8,5]:[45,22,14,8]):(longer?[16,8,4,4]:[41,19,12,7]));add(c,v[1],v[2],v[3],v[0]);}
   }else add(c,0,0,0);
  }
  if(cs.every(c=>['BE','C1E','D1E','DE'].includes(c)))basic=0;
 }
 if(unknown){extra=extra===0?null:extra;}
 const required:Record<string,number|null>={requiredBasic:basic,requiredExtra:extra,requiredPractice:unknown?null:parts.some(p=>p.practice!==null)?parts.reduce((n,p)=>n+(p.practice||0),0):null,requiredOverland:unknown?null:parts.reduce((n,p)=>n+p.overland,0),requiredAutobahn:unknown?null:parts.reduce((n,p)=>n+p.autobahn,0),requiredNight:unknown?null:parts.reduce((n,p)=>n+p.night,0)};
 if(cs.includes('B')&&String(student.licenseClass).includes('197')||Array.isArray(d.licenseClasses)&&d.licenseClasses.includes('B197'))notes.push('B197 zusätzlich: mindestens 10 Schaltstunden à 45 Minuten und mindestens 15 Minuten Kompetenzfeststellung (§ 5a).');
 notes.push('Mindestumfang ist keine automatische Prüfungsfreigabe. Übungsstunden richten sich nach dem Ausbildungsstand; Busklassen haben zusätzlich eine vorgeschriebene Grundausbildung.');
 return {required,parts,notes,classes:cs,hasPrior,unknown};
}
export function trainingUnits(e:{kind:string;quantity:number;durationMinutes?:number}){return e.durationMinutes&&e.durationMinutes>0?e.durationMinutes/(e.kind.startsWith('theorie_')?90:45):e.quantity;}
