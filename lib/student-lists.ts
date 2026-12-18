import {hasExternalPayer} from './payer-categories';
import { classesFor,jsonData,dateValid,type ReportStudent } from './office-reports';
import { trainingRequirements,trainingUnits } from './training-requirements';
import { doubleClassCases,deDate,FOLLOW_UP_AFTER_DAYS,type AmEvent } from './auto-messages';
export const listTitles:Record<string,string>={birthdays:'Geburtstagsliste',debtors:'Debitorenliste',addresses:'Adressenliste',training:'Ausbildungsstände',payers:'Schüler mit externen Kostenträgern',delivery:'Zustellungsarten',doubleclass:'Doppelklassen – zweite Klasse nicht begonnen'};
export type ListStudent=ReportStudent&{birthDate:string;email:string;phone:string};
export type ListEvent={studentId:string;kind:string;quantity:number;durationMinutes:number;id?:string;eventDate?:string;result?:string;instructor?:string;appointmentId?:string|null;licenseClass?:string};
export type ListFilters={kind:string;branch:string;licenseClass:string;scope:string;from:string;to:string};
const str=(v:unknown)=>typeof v==='string'?v:'';
export function studentList(students:ListStudent[],events:ListEvent[],filters:ListFilters,followUps:Record<string,string>={}){
 if(filters.kind==='doubleclass')return doubleClassList(students,events,filters,followUps);
 const moneyFields=(d:Record<string,unknown>)=>[str(d.payerName),[d.billingStreet,d.billingPostalCode,d.billingCity].filter(Boolean).join(', '),str(d.billingEmail)];
 const columns:Record<string,string[]>={birthdays:['Schüler-Nr.','Fahrschüler','Geburtstag im Zeitraum','Alter','Klasse(n)','Standort'],debtors:['Debitoren-Nr.','Schüler-Nr.','Fahrschüler','Kostenträger','Rechnungsanschrift','Standort'],addresses:['Schüler-Nr.','Fahrschüler','Straße','PLZ / Ort','E-Mail / Telefon','Standort'],training:['Schüler-Nr. / Fahrschüler','Klasse(n)','Grundstoff Ist / Soll','Zusatzstoff Ist / Soll','Praxis Übung / ÜL / AB / Nacht','Praxis-Soll je Klasse','Standort'],payers:['Schüler-Nr. / Fahrschüler','Kostenträgerart','Kostenträger','Rechnungsanschrift / E-Mail','Zusage bis / Grenze','Standort'],delivery:['Schüler-Nr.','Fahrschüler','Zustellungsart','E-Mail / Rechnungs-E-Mail','Postanschrift','Standort']};
 const byStudent=new Map<string,ListEvent[]>();for(const e of events){const list=byStudent.get(e.studentId)||[];list.push(e);byStudent.set(e.studentId,list)}
 const rows:Array<{id:string;cells:string[];sort:string}>=[];
 for(const s of students){const d=jsonData(s.data),cs=classesFor(s);if(filters.branch&&s.branch!==filters.branch||filters.licenseClass&&!cs.includes(filters.licenseClass)||filters.scope==='active'&&s.status==='archiviert'||filters.scope==='archived'&&s.status!=='archiviert')continue;
  const name=`${s.lastName}, ${s.firstName}`,address=[d.street,d.houseNo].filter(Boolean).join(' '),city=[d.postalCode,d.city].filter(Boolean).join(' '),base=[s.studentNo,name],sort=name;let cells:string[]=[];
  if(filters.kind==='birthdays'){
   if(!dateValid(s.birthDate))continue;
   for(let y=Number(filters.from.slice(0,4));y<=Number(filters.to.slice(0,4));y++){let day=`${y}${s.birthDate.slice(4)}`;if(day.endsWith('02-29')&&!dateValid(day))day=`${y}-02-28`;if(day<filters.from||day>filters.to||y<Number(s.birthDate.slice(0,4)))continue;rows.push({id:s.id+day,sort:day+name,cells:[...base,day,String(y-Number(s.birthDate.slice(0,4))),cs.join(', '),s.branch]})}continue;
  }
  if(filters.kind==='debtors')cells=[str(d.datevDebtorNo)||'Nicht hinterlegt',...base,str(d.payerName)||name,moneyFields(d)[1]||[address,city].filter(Boolean).join(', '),s.branch];
  if(filters.kind==='addresses')cells=[...base,address,city,[s.email,s.phone].filter(Boolean).join(' · '),s.branch];
  if(filters.kind==='payers'){if(!d.payerType||!hasExternalPayer(d.payerType))continue;cells=[base.join(' · '),str(d.payerType),str(d.payerName)||'Nicht hinterlegt',moneyFields(d).slice(1).filter(Boolean).join(' · '),[d.costApprovalUntil,d.costLimit?`${d.costLimit} EUR`:''].filter(Boolean).join(' · '),s.branch]}
  if(filters.kind==='delivery')cells=[...base,str(d.invoiceDelivery)||'Nicht festgelegt',[d.billingEmail,s.email].filter(Boolean).join(' · '),[address,city].filter(Boolean).join(', '),s.branch];
  if(filters.kind==='training'){const r=trainingRequirements({licenseClass:s.licenseClass,data:d}),es=byStudent.get(s.id)||[],sum=(kind:string)=>es.filter(e=>e.kind===kind).reduce((n,e)=>n+trainingUnits(e),0).toLocaleString('de-DE',{maximumFractionDigits:2});cells=[base.join(' · '),cs.join(', '),`${sum('theorie_grundstoff')} / ${r.required.requiredBasic??'prüfen'}`,`${sum('theorie_zusatzstoff')} / ${r.required.requiredExtra??'prüfen'}`,['uebungsfahrt','ueberland','autobahn','dunkelheit'].map(sum).join(' / '),r.unknown?'Vorbesitz / Ausbildungsart prüfen':r.parts.map(p=>`${p.label}: ${p.practice??'ind.'} / ${p.overland} / ${p.autobahn} / ${p.night}`).join('; ')||'Ausnahme § 7',s.branch]}
  rows.push({id:s.id,cells,sort});
 }
 return {kind:'list' as const,title:listTitles[filters.kind],filters,branches:[...new Set(students.map(s=>s.branch))].sort(),classes:[...new Set(students.flatMap(classesFor))].sort(),columns:columns[filters.kind],rows:rows.sort((a,b)=>a.sort.localeCompare(b.sort,'de')),notes:filters.kind==='training'?'Theorie in Doppelstunden à 90 Min.; Praxis in Einheiten à 45 Min. Praxis-Reihenfolge: Grundausbildung / Überland / Autobahn / Dunkelheit. Einschließlich der aus Fahrschuloffice übernommenen Stunden. Ist-Werte sind Gesamtsummen, kein Nachweis der Erfüllung je Klasse.':filters.kind==='delivery'?'Die Zustellungsart ist eine hinterlegte Präferenz; eine vorhandene E-Mail-Adresse wird nicht als Einwilligung oder Versandnachweis gewertet.':filters.kind==='birthdays'?'Geburtstage im gewählten Zeitraum; am 29. Februar Geborene werden in Nicht-Schaltjahren am 28. Februar aufgeführt. Fehlende Geburtsdaten sind nicht enthalten.':''};
}
export type StudentList=ReturnType<typeof studentList>;

// Doppelklassen: erste Klasse praktisch bestanden, weitere Klasse praktisch noch nicht begonnen.
// followUps: Schüler-ID → Datum der automatischen Nachricht (aus app_settings).
function doubleClassList(students:ListStudent[],events:ListEvent[],filters:ListFilters,followUps:Record<string,string>){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
 const visible=students.filter(s=>!(filters.branch&&s.branch!==filters.branch||filters.licenseClass&&!classesFor(s).includes(filters.licenseClass)||filters.scope==='active'&&s.status==='archiviert'||filters.scope==='archived'&&s.status!=='archiviert'));
 const ev:AmEvent[]=events.map(e=>({id:e.id||'',studentId:e.studentId,kind:e.kind,eventDate:e.eventDate||'',result:e.result||'',instructor:e.instructor||'',appointmentId:e.appointmentId??null,licenseClass:e.licenseClass}));
 const cases=doubleClassCases(visible.map(s=>({...s,status:filters.scope==='all'||filters.scope==='archived'?'aktiv':s.status})),ev,today);
 // Prüfungen aus der Fahrschuloffice-Übernahme lösen keine automatische Nachricht aus.
 const ownPass=new Set(ev.filter(e=>e.kind==='pruefung_praxis'&&e.result==='bestanden'&&!e.id.startsWith('legacy:')).map(e=>e.studentId));
 const rows=cases.map(c=>{const s=c.student;return {id:s.id,sort:c.passedDate+s.lastName,cells:[`${s.studentNo} · ${s.lastName}, ${s.firstName}`,`${c.passedClass} · ${deDate(c.passedDate)}`,c.openClasses.join(', '),String(c.days),[s.phone,s.email].filter(Boolean).join(' · ')||'Keine Kontaktdaten',followUps[s.id]?deDate(followUps[s.id]):!ownPass.has(s.id)?'–':c.days<FOLLOW_UP_AFTER_DAYS?`ab ${deDate(new Date(Date.parse(c.passedDate+'T12:00:00Z')+FOLLOW_UP_AFTER_DAYS*86400000).toISOString().slice(0,10))}`:'–',s.branch]}});
 return {kind:'list' as const,title:listTitles.doubleclass,filters,branches:[...new Set(students.map(s=>s.branch))].sort(),classes:[...new Set(students.flatMap(classesFor))].sort(),columns:['Schüler-Nr. / Fahrschüler','Bestanden (Klasse · Datum)','Noch nicht begonnen','Tage seit Prüfung','Telefon / E-Mail','Automatische Nachricht','Standort'],rows,notes:`Fahrschüler mit mehreren Klassen, deren erste Klasse praktisch bestanden ist und deren weitere Klasse noch keine Fahrstunde hat – einschließlich der aus Fahrschuloffice übernommenen Prüfungen und Fahrstunden. Die automatische Nachricht (E-Mail und SMS mit Bitte um Rückmeldung) geht ${FOLLOW_UP_AFTER_DAYS} Tage nach der Prüfung raus, wenn sie unter Einstellungen → Automatische Nachrichten eingeschaltet ist. Für übernommene Prüfungen aus Fahrschuloffice wird keine automatische Nachricht verschickt.`};
}
