import {and,eq,inArray,like} from 'drizzle-orm';
import {getDb} from '@/db';
import {appSettings,communicationMessages,installmentAgreements,installmentSchedule,installmentAgreementInvoices,invoices,students} from '@/db/schema';
import {allocateRates,installmentPaidTotal,berlinToday,validDay} from '@/lib/installment-control';
import {officeKey,parseOfficeCase,rateOfficeWorkflow,type OfficeEvent,type OfficeLetter} from '@/lib/rate-office';
import {auditActor} from '@/lib/audit-log';
import {readInvoiceIssuer} from '@/lib/invoice-issuer';
import {installmentPaymentReference} from '@/lib/installment-reference';
import {rateLetter} from '@/lib/rate-letters';
import {sendBrevoMail} from '@/lib/brevo-mail';
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail=(error:string,status=400)=>Response.json({error},{status});
const clean=(v:unknown,n=2000)=>typeof v==='string'?v.trim().slice(0,n):'';
export async function POST(request:Request){
 try{
  const b=await request.json() as Record<string,unknown>,db=getDb(),today=berlinToday(),action=clean(b.action,30);
  if(!['reminder','draft','sent','email','hold','handoff'].includes(action))return fail('Aktion auswählen.');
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
  // Brief/E-Mail-Text im FTG-Stil (gleicher Text für Brief und E-Mail).
  async function buildLetter(kind:'reminder'|'dunning',deadline:string):Promise<OfficeLetter>{
   const [student]=await db.select().from(students).where(eq(students.id,plan.studentId));
   const issuer=await readInvoiceIssuer(),reference=installmentPaymentReference(plan),studentNo=student?.studentNo||'';
   const {subject,text}=rateLetter({kind,recipientName:plan.recipientName,studentNo,paymentReference:reference,sequenceNo:rate!.sequenceNo,dueDate:rate!.dueDate,amountCents:flow.amountCents,deadline,issuer});
   return {kind,subject,text,address:plan.recipientAddress,reference:studentNo||reference,deadline,amountCents:flow.amountCents,dueDate:rate!.dueDate,recipient:plan.recipientName,preparedOn:today};
  }
  // E-Mail versenden und im Kommunikationsverlauf des Schülers festhalten.
  async function mail(letter:OfficeLetter,email:string){
   const id=crypto.randomUUID(),stamp=new Date().toISOString();
   const result=await sendBrevoMail({toEmail:email,toName:plan.recipientName,subject:letter.subject||'Ratenvereinbarung',text:letter.text,tags:['ftg-ratenzahlung']});
   if(!result.messageId)throw Error('Der Versand wurde vom Mail-Anbieter nicht bestätigt. Bitte im Kommunikationsverlauf prüfen, bevor erneut gesendet wird.');
   try{await db.insert(communicationMessages).values({id,studentId:plan.studentId,channel:'email',direction:'ausgehend',recipient:email,subject:letter.subject||'',body:letter.text,status:'versendet',providerMessageId:result.messageId,relatedContractId:'rate:'+plan.id,sentAt:stamp,createdAt:stamp,updatedAt:stamp});}catch{/* Verlaufseintrag ist zusätzlich; der Vorgang selbst wird unten gespeichert. */}
   return result.messageId;
  }
  if(action==='reminder'){
   if(!['overdue','reminded','office'].includes(flow.stage))return fail('Für diese Rate läuft bereits eine Mahnung oder Klärung.',409);
   const deadline=clean(b.deadline,10),channel=clean(b.channel,30);
   if(!validDay(deadline)||deadline<=today)return fail('Eine zukünftige Zahlungsfrist für die Erinnerung auswählen.');
   if(!plan.recipientName)return fail('Name des Zahlungspflichtigen ergänzen.');
   if(channel==='Brief'&&!plan.recipientAddress)return fail('Für den Brief die Anschrift des Zahlungspflichtigen ergänzen.');
   const letter=await buildLetter('reminder',deadline);
   event.letter=letter;event.deadline=deadline;event.channel=channel;event.sentOn=today;
   if(channel==='E-Mail'){
    const email=clean(b.email,240);if(!emailPattern.test(email))return fail('Eine gültige E-Mail-Adresse eintragen.');
    try{const id=await mail(letter,email);event.note=`E-Mail an ${email} · Nachrichten-ID ${id}`+(note?` · ${note}`:'');}catch(e){return fail((e as Error).message||'E-Mail konnte nicht versendet werden.',502);}
   }else if(channel==='Brief'){event.note='Brief erstellt (Druck / PDF)'+(note?` · ${note}`:'');}
   else return fail('Versandweg auswählen.');
  }else if(action==='email'){
   const letter=flow.draft,email=clean(b.email,240);
   if(flow.stage!=='draft'||!letter||letter.amountCents!==flow.amountCents||letter.dueDate!==rate.dueDate||letter.recipient!==plan.recipientName||letter.deadline<=today)return fail('Bitte einen aktuellen Mahnungsentwurf vorbereiten.',409);
   if(!letter.subject)return fail('Dieser Entwurf stammt aus der alten Vorlage. Bitte „Entwurf neu vorbereiten“ klicken.',409);
   if(!emailPattern.test(email))return fail('Eine gültige E-Mail-Adresse eintragen.');
   try{const id=await mail(letter,email);event.action='sent';event.note=`E-Mail an ${email} · Nachrichten-ID ${id}`;}catch(e){return fail((e as Error).message||'E-Mail konnte nicht versendet werden.',502);}
   event.letter=letter;event.deadline=letter.deadline;event.channel='E-Mail';event.sentOn=today;
  }else if(action==='draft'){
   if(!flow.reminderOn||flow.reviewOn>today)return fail('Nach der Erinnerung läuft noch die siebentägige Wartezeit.',409);
   if(!['office','draft','decision'].includes(flow.stage))return fail('Bitte zunächst die laufende Frist oder Klärung abwarten.',409);
   const deadline=clean(b.deadline,10);if(!validDay(deadline)||deadline<=today)return fail('Eine zukünftige Zahlungsfrist auswählen.');
   if(!plan.recipientName||!plan.recipientAddress)return fail('Name und Anschrift des Zahlungspflichtigen ergänzen.');
   const letter=await buildLetter('dunning',deadline);
   event.letter=letter;event.deadline=deadline;
  }else if(action==='sent'){
   const letter=flow.draft,sentOn=clean(b.sentOn,10),channel=clean(b.channel,30);
   if(flow.stage!=='draft'||!letter||letter.amountCents!==flow.amountCents||letter.dueDate!==rate.dueDate||letter.recipient!==plan.recipientName)return fail('Bitte einen aktuellen Mahnungsentwurf vorbereiten.',409);
   if(!validDay(sentOn)||sentOn>today||sentOn<letter.preparedOn||letter.deadline<=today)return fail('Versanddatum und Zahlungsfrist prüfen.');
   if(channel==='Brief'&&!note)event.note=note||'Brief per Post versendet';
   if(!['Brief','E-Mail','Persönlich übergeben'].includes(channel)||!event.note)return fail('Versandweg und Versandnachweis bzw. Referenz angeben.');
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
  return Response.json({ok:true,message:action==='reminder'?(event.channel==='E-Mail'?'Zahlungserinnerung per E-Mail versendet.':'Zahlungserinnerung als Brief erstellt.'):action==='email'?'Mahnung per E-Mail versendet.':action==='draft'?'Entwurf gespeichert. Noch nicht versendet.':action==='sent'?'Versand dokumentiert.':'Entscheidung dokumentiert.'});
 }catch{return fail('Der Vorgang konnte nicht gespeichert werden.',500);}
}
