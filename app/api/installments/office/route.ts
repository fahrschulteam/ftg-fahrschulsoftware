import {and,eq,inArray,like} from 'drizzle-orm';
import {getDb} from '@/db';
import {appSettings,installmentAgreements,installmentSchedule,installmentAgreementInvoices,invoices,students} from '@/db/schema';
import {allocateRates,installmentPaidTotal,berlinToday,validDay} from '@/lib/installment-control';
import {officeKey,parseOfficeCase,rateOfficeWorkflow,type OfficeEvent,type OfficeLetter} from '@/lib/rate-office';
import {auditActor} from '@/lib/audit-log';
const fail=(error:string,status=400)=>Response.json({error},{status});
const clean=(v:unknown,n=2000)=>typeof v==='string'?v.trim().slice(0,n):'';
export async function POST(request:Request){
 try{
  const b=await request.json() as Record<string,unknown>,db=getDb(),today=berlinToday(),action=clean(b.action,30);
  if(!['draft','sent','hold','handoff'].includes(action))return fail('Aktion auswählen.');
  const [plan]=await db.select().from(installmentAgreements).where(eq(installmentAgreements.id,clean(b.planId,80)));
  if(!plan)return fail('Vereinbarung nicht gefunden.',404);
  if(plan.status!=='aktiv'||(plan.pausedUntil&&plan.pausedUntil>=today))return fail('Die Vereinbarung ist nicht aktiv. Bitte zuerst die Absprache prüfen.',409);
  if(!plan.signedOn)return fail('Die Ratenvereinbarung muss zuerst bestätigt sein.',409);
  const schedules=await db.select().from(installmentSchedule).where(eq(installmentSchedule.agreementId,plan.id));
  const paid=await installmentPaidTotal(plan,today),rate=allocateRates(schedules,paid,today).find(r=>r.id===b.rateId);
  if(!rate||rate.dueDate>=today||rate.paidCents>=rate.amountCents)return fail('Die Rate ist nicht mehr überfällig. Bitte aktualisieren.',409);
  if(Number(b.revision)!==(rate.revision||0))return fail('Die Rate wurde verschoben. Bitte aktualisieren.',409);
  if(b.paymentChecked!==true)return fail('Bitte zuerst die Zahlungseingänge prüfen und bestätigen.');
  if(plan.basis!=='vorauszahlung'){
   const links=await db.select().from(installmentAgreementInvoices).where(eq(installmentAgreementInvoices.agreementId,plan.id));
   const ids=[...new Set([...links.map(l=>l.invoiceId),plan.invoiceId].filter(Boolean))];
   const bills=ids.length?await db.select().from(invoices).where(inArray(invoices.id,ids)):[];
   if(!ids.length||bills.length!==ids.length||bills.some(i=>['entwurf','storniert'].includes(i.status)))return fail('Zugehörige Rechnungen zuerst prüfen.',409);
  }
  const key=officeKey(rate),records=await db.select().from(appSettings).where(like(appSettings.key,'rate-%'));
  const map=new Map(records.map(r=>[r.key,r])),prior=map.get(key),flow=rateOfficeWorkflow(rate,plan,today,map);
  if((prior?.value||'')!==b.version)return fail('Der Vorgang wurde inzwischen geändert. Bitte aktualisieren.',409);
  if(Number(b.amountCents)!==flow.amountCents)return fail('Der offene Betrag hat sich geändert. Bitte aktualisieren.',409);
  const note=clean(b.note),now=new Date().toISOString();
  const event:OfficeEvent={at:now,actor:auditActor(request),action,note};
  if(action==='draft'){
   if(!flow.reminderOn||flow.reviewOn>today)return fail('Nach der Erinnerung läuft noch die siebentägige Wartezeit.',409);
   if(!['office','draft','decision'].includes(flow.stage))return fail('Bitte zunächst die laufende Frist oder Klärung abwarten.',409);
   const deadline=clean(b.deadline,10);if(!validDay(deadline)||deadline<=today)return fail('Eine zukünftige Zahlungsfrist auswählen.');
   if(!plan.recipientName||!plan.recipientAddress)return fail('Name und Anschrift des Zahlungspflichtigen ergänzen.');
   const [student]=await db.select().from(students).where(eq(students.id,plan.studentId));
   const euro=(flow.amountCents/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
   const format=(day:string)=>new Date(day+'T12:00:00Z').toLocaleDateString('de-DE',{timeZone:'Europe/Berlin'});
   const text=`Fahrschulteam Thorsten Gels\nRheiner Str. 158 · 49809 Lingen (Ems)\n\n${plan.recipientName}\n${plan.recipientAddress}\n\n${format(today)}\n\nMahnung zur Ratenvereinbarung · ${student?.studentNo||plan.id}\n\nGuten Tag,\n\nfür die Rate ${rate.sequenceNo}, fällig am ${format(rate.dueDate)}, sind nach unserem geprüften Zahlungsstand noch ${euro} offen. Trotz unserer Zahlungserinnerung ist der Rückstand weiterhin vorhanden.\n\nBitte zahlen Sie den rückständigen Betrag von ${euro} bis zum ${format(deadline)} auf das in Ihrer Vereinbarung angegebene Konto. Verwenden Sie dabei den vereinbarten Verwendungszweck.\n\nSollte die Zahlung bereits erfolgt sein, teilen Sie uns bitte Zahlungsdatum und Verwendungszweck mit. Bei Rückfragen oder Zahlungsschwierigkeiten melden Sie sich bitte bei uns.\n\nDiese Mahnung betrifft ausschließlich die genannte fällige Rate. Die übrigen vereinbarten Fälligkeiten bleiben unverändert.\n\nMit freundlichen Grüßen\nFahrschulteam Thorsten Gels`;
   const letter:OfficeLetter={text,deadline,amountCents:flow.amountCents,dueDate:rate.dueDate,recipient:plan.recipientName,preparedOn:today};
   event.letter=letter;event.deadline=deadline;
  }else if(action==='sent'){
   const letter=flow.draft,sentOn=clean(b.sentOn,10),channel=clean(b.channel,30);
   if(flow.stage!=='draft'||!letter||letter.amountCents!==flow.amountCents||letter.dueDate!==rate.dueDate||letter.recipient!==plan.recipientName)return fail('Bitte einen aktuellen Mahnungsentwurf vorbereiten.',409);
   if(!validDay(sentOn)||sentOn>today||sentOn<letter.preparedOn||letter.deadline<=today)return fail('Versanddatum und Zahlungsfrist prüfen.');
   if(!['Brief','E-Mail','Persönlich übergeben'].includes(channel)||!note)return fail('Versandweg und Versandnachweis bzw. Referenz angeben.');
   event.letter=letter;event.deadline=letter.deadline;event.channel=channel;event.sentOn=sentOn;
  }else if(action==='hold'){
   const deadline=clean(b.deadline,10);if(!validDay(deadline)||deadline<=today||!note)return fail('Absprache und zukünftige Wiedervorlage eintragen.');
   event.deadline=deadline;
  }else if(action==='handoff'){
   if(flow.stage!=='decision'||!note)return fail('Erst nach Fristablauf: gewählten weiteren Schritt und Ansprechpartner dokumentieren.',409);
  }
  const state=parseOfficeCase(prior?.value),value=JSON.stringify({events:[...state.events,event]});
  const changed=prior?await db.update(appSettings).set({value,updatedAt:now}).where(and(eq(appSettings.key,key),eq(appSettings.value,prior.value))).returning({key:appSettings.key}):await db.insert(appSettings).values({key,value,updatedAt:now}).onConflictDoNothing().returning({key:appSettings.key});
  if(!changed.length)return fail('Parallel wurde eine Änderung gespeichert. Bitte aktualisieren.',409);
  return Response.json({ok:true,message:action==='draft'?'Entwurf gespeichert. Noch nicht versendet.':action==='sent'?'Versand dokumentiert.':'Entscheidung dokumentiert.'});
 }catch{return fail('Der Vorgang konnte nicht gespeichert werden.',500);}
}
