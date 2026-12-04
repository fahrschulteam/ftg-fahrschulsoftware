import {trainingRequirements,trainingUnits} from './training-requirements';
export type ClassStudent={licenseClass:string;data:Record<string,unknown>};
export type ClassEvent={id:string;licenseClass?:string;kind:string;eventDate:string;quantity:number;durationMinutes:number;result:string;appointmentId?:string|null};
export function studentClasses(s:ClassStudent):string[]{return [...new Set((Array.isArray(s.data.licenseClasses)&&s.data.licenseClasses.length?s.data.licenseClasses:[s.licenseClass]).flatMap(v=>String(v).split(/[,;/+]/)).map(v=>v.trim()).filter(Boolean))]}
export function eventClass(e:ClassEvent,s:ClassStudent){const mapped=(s.data.eventClasses||{}) as Record<string,string>;return mapped[e.id]||e.licenseClass||(studentClasses(s).length===1?studentClasses(s)[0]:'')}
export const classFields:Record<string,string>={trainingType:'Art der Ausbildung',existingLicense:'Vorbesitz',priorLicenseDuration:'Vorbesitzdauer',trainingException:'Ausnahme § 7',trainingStart:'Beginn',deadline:'Frist',trainingEnd:'Ende',payerType:'Rechnungsempfänger / Kostenträger',priceListEffectiveFrom:'Anzuwendende Preisliste',completed:'Ausbildung abgeschlossen'};
export function classData(s:ClassStudent,c:string):Record<string,string>{const all=(s.data.classTraining||{}) as Record<string,Record<string,string>>;return {...Object.fromEntries(Object.keys(classFields).map(k=>[k,String(s.data[k]??'')])),...all[c]}}
export function classProgress(s:ClassStudent,c:string,events:ClassEvent[]){
 const data={...s.data,...classData(s,c),licenseClasses:[c]},single=trainingRequirements({licenseClass:c,data});
 if(c==='B196'){single.required.requiredBasic=0;single.required.requiredExtra=4;single.required.requiredPractice=10;single.required.requiredOverland=0;single.required.requiredAutobahn=0;single.required.requiredNight=0;}
 const joint=trainingRequirements(s);const jointPart=joint.parts.find(p=>p.label.startsWith(c+' ·'));
 if(jointPart){single.required.requiredPractice=jointPart.practice;single.required.requiredOverland=jointPart.overland;single.required.requiredAutobahn=jointPart.autobahn;single.required.requiredNight=jointPart.night}
 const rows=events.filter(e=>eventClass(e,s)===c||(e.kind==='theorie_grundstoff'&&eventClass(e,s)==='gemeinsam'));
 const sum=(k:string[])=>rows.filter(e=>k.includes(e.kind)).reduce((n,e)=>n+trainingUnits(e),0);
 return {required:single.required,notes:single.notes,basic:sum(['theorie_grundstoff']),extra:sum(['theorie_zusatzstoff']),practice:sum(['uebungsfahrt','grundfahraufgabe','unterweisung','testfahrt','perfektionsfahrt','b197_schaltung']),overland:sum(['ueberland']),autobahn:sum(['autobahn']),night:sum(['dunkelheit']),theoryPassed:rows.filter(e=>e.kind==='pruefung_theorie'&&e.result==='bestanden').length,practicePassed:rows.filter(e=>e.kind==='pruefung_praxis'&&e.result==='bestanden').length};
}
// A joint theory overview displays each recorded basic lesson once, independent of class rows.
export function sharedBasicTheory<T extends ClassEvent>(student:ClassStudent,events:T[]){
 const classes=studentClasses(student),requirements=classes.map(c=>classProgress(student,c,[]).required.requiredBasic);
 const seen=new Set<string>();
 const entries=events.filter(e=>{if(e.kind!=='theorie_grundstoff')return false;const c=eventClass(e,student);if(c!=='gemeinsam'&&!classes.includes(c))return false;const key=e.id;if(seen.has(key))return false;seen.add(key);return true;});
 return {entries,actual:entries.reduce((sum,e)=>sum+trainingUnits(e),0),target:requirements.some(n=>n===null)?null:Math.max(0,...requirements as number[])};
}
export type ClassService={id:string;kind:string;description?:string;invoiceId?:string|null;appointmentId?:string|null;status:string;quantity:number;unitPriceCents:number;taxRate:number};
const sharedCosts=new Set(['lernmaterial','theoriepruefung','antrag','unfallversicherung']);
function describedClass(description:string|undefined,classes:string[]){const match=description?.match(/\bKlasse\s+([A-Z][0-9]*(?:E|F17)?)(?=\s|$|[.,·])/i);return match?classes.find(c=>c.toUpperCase()===match[1].toUpperCase()):undefined;}
export function mainCostClass(s:ClassStudent,services:ClassService[],baseFees:Record<string,number>={}){
 const classes=studentClasses(s),fallback=classes.includes(s.licenseClass)?s.licenseClass:classes[0]||s.licenseClass;
 let chosen=fallback,highest=-1;
 for(const c of [fallback,...classes.filter(c=>c!==fallback)]){
  const actual=services.filter(x=>x.status!=='storniert'&&(x.kind===c+':grundbetrag'||(x.kind==='grundbetrag'&&describedClass(x.description,classes)===c)));
  const amount=actual.length?Math.max(...actual.map(x=>Math.round(x.unitPriceCents*(1+x.taxRate/100)))):baseFees[c]||0;
  if(amount>highest){chosen=c;highest=amount;}
 }
 return chosen;
}
export function serviceClass(x:ClassService,s:ClassStudent,events:ClassEvent[],main=s.licenseClass){
 const classes=studentClasses(s),prefix=x.kind.split(':'),category=prefix[prefix.length-1];
 if(sharedCosts.has(category))return main;
 if(prefix.length>1&&classes.includes(prefix[0]))return prefix[0];
 const e=x.appointmentId?events.find(e=>(e.appointmentId||e.id)===x.appointmentId):undefined;
 if(e&&classes.includes(eventClass(e,s)))return eventClass(e,s);
 return describedClass(x.description,classes)||main;
}
// Largest-remainder distribution preserves the exact invoice/payment total in cents.
function distribute(total:number,weights:Map<string,number>,fallback:string){
 const positive=[...weights].filter(([,v])=>v>0),sum=positive.reduce((n,[,v])=>n+v,0);
 if(!sum)return new Map([[fallback,total]]);
 const sign=total<0?-1:1,n=Math.abs(Math.round(total));
 const parts=positive.map(([c,v],i)=>{const exact=n*v/sum;return {c,i,n:Math.floor(exact),rest:exact-Math.floor(exact)}});
 let rest=n-parts.reduce((n,p)=>n+p.n,0);for(const part of [...parts].sort((a,b)=>b.rest-a.rest||a.i-b.i)){if(rest-->0)part.n++;}
 return new Map(parts.map(p=>[p.c,p.n*sign]));
}
export function classBalances(s:ClassStudent,events:ClassEvent[],services:ClassService[],invoices:{id:string;status:string;grossAmountCents:number;paidCents:number;items?:{description:string;quantity:number;unitPriceCents:number;taxRate:number}[]}[],unallocatedCreditCents=0,baseFees:Record<string,number>={}){
 const main=mainCostClass(s,services,baseFees),rows=new Map(studentClasses(s).map(c=>[c,{class:c,debit:0,credit:0}]));if(!rows.has(main))rows.set(main,{class:main,debit:0,credit:0});
 const gross=(x:{quantity:number;unitPriceCents:number;taxRate:number})=>Math.round(x.quantity*x.unitPriceCents*(1+x.taxRate/100));
 for(const bill of invoices.filter(b=>!['entwurf','storniert'].includes(b.status))){
  const linked=services.filter(x=>x.invoiceId===bill.id&&x.status!=='storniert'),weights=new Map<string,number>();
  for(const x of linked){const c=serviceClass(x,s,events,main);weights.set(c,(weights.get(c)||0)+gross(x));}
  if(!linked.length)for(const x of bill.items||[]){const c=describedClass(x.description,studentClasses(s))||main;weights.set(c,(weights.get(c)||0)+gross(x));}
  const debit=distribute(bill.grossAmountCents,weights,main),credit=distribute(bill.paidCents,debit,main);
  for(const [c,n] of debit)rows.get(c)!.debit+=n;for(const [c,n] of credit)rows.get(c)!.credit+=n;
 }
 for(const x of services.filter(x=>x.status==='offen'&&!x.invoiceId))rows.get(serviceClass(x,s,events,main))!.debit+=gross(x);
 rows.get(main)!.credit+=unallocatedCreditCents;
 return [...rows.values()];
}
