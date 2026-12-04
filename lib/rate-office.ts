export type OfficeRate = {id:string;revision?:number;sequenceNo:number;dueDate:string;amountCents:number;paidCents:number};
export type OfficeLetter = {text:string;deadline:string;amountCents:number;dueDate:string;recipient:string;preparedOn:string};
export type OfficeEvent = {at:string;actor:string;action:string;note:string;deadline?:string;letter?:OfficeLetter;channel?:string;sentOn?:string};
export type OfficeCase = {events:OfficeEvent[]};
export type OfficeStorage = {key:string;value:string;updatedAt:string};
export const officeKey=(rate:OfficeRate)=>`rate-office:${rate.id}:${rate.revision||0}`;
export const plusOfficeDays=(day:string,n:number)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export function parseOfficeCase(value?:string):OfficeCase {try{const data=JSON.parse(value||'{}');return {events:Array.isArray(data.events)?data.events:[]};}catch{return {events:[]};}}
export function rateOfficeWorkflow(rate:OfficeRate,plan:{status:string;pausedUntil?:string},today:string,records:Map<string,OfficeStorage>){
 const saved=records.get(officeKey(rate)),state=parseOfficeCase(saved?.value),events=state.events.filter(e=>e.at.slice(0,10)<=today);
 const prefix=`rate-reminder:${rate.id}:${rate.revision?rate.revision+':':''}`;
 const deliveries=['email','sms'].map(channel=>records.get(prefix+channel)).filter((v):v is OfficeStorage=>!!v);
 const accepted=deliveries.filter(r=>{try{return JSON.parse(r.value).status==='versendet'&&r.updatedAt.slice(0,10)<=today;}catch{return false;}}).map(r=>r.updatedAt.slice(0,10)).sort();
 const reminderOn=accepted[0]||'',reviewOn=reminderOn?plusOfficeDays(reminderOn,7):'';
 const last=events.at(-1),sent=[...events].reverse().find(e=>e.action==='sent'),draft=[...events].reverse().find(e=>e.action==='draft');
 const amountCents=Math.max(0,rate.amountCents-rate.paidCents);
 let stage='overdue',label='Erinnerung prüfen',next='Zahlungsstand und Erinnerungsversand prüfen';
 if(!amountCents){stage='paid';label='Bezahlt';next='Kein weiterer Schritt';}
 else if(plan.status!=='aktiv'||(plan.pausedUntil&&plan.pausedUntil>=today)){stage='paused';label='Vereinbarung pausiert oder beendet';next='Vereinbarung prüfen';}
 else if(rate.dueDate>=today){stage='scheduled';label='Noch nicht überfällig';next='Fälligkeit abwarten';}
 else if(last?.action==='handoff'){stage='handoff';label='Zur rechtlichen Prüfung übergeben';next=last.note;}
 else if(last?.action==='hold'&&last.deadline&&last.deadline>=today){stage='hold';label='Klärung vereinbart';next=`Wiedervorlage am ${last.deadline}`;}
 else if(last?.action==='hold'){stage='decision';label='Wiedervorlage fällig';next='Absprache und Zahlung prüfen';}
 else if(last?.action==='draft'){stage='draft';label='Mahnung vorbereitet';next='Schreiben prüfen und Versand dokumentieren';}
 else if(sent?.deadline){stage=sent.deadline<today?'decision':'deadline';label=stage==='decision'?'Frist abgelaufen':'Zahlungsfrist läuft';next=stage==='decision'?'Weitere Schritte entscheiden':`Zahlung bis ${sent.deadline} abwarten`;}
 else if(reminderOn&&reviewOn<=today){stage='office';label='Büro muss handeln';next='Zahlung prüfen und Mahnung vorbereiten';}
 else if(reminderOn){stage='reminded';label='Erinnerung versendet';next=`Büroprüfung ab ${reviewOn}`;}
 const needsOffice=['office','decision','draft'].includes(stage);
 return {stage,label,next,needsOffice,reminderOn,reviewOn,amountCents,deadline:sent?.deadline||'',draft:draft?.letter||null,events,version:saved?.value||''};
}
export type RateOfficeWorkflow=ReturnType<typeof rateOfficeWorkflow>;
