import {rateOfficeWorkflow} from '@/lib/rate-office';
import {deferInstallment} from '@/lib/installment-deferral';
import {installmentPaymentReference} from '@/lib/installment-reference';
import {reverseBankInstallmentReceipt} from '@/lib/bank-installments';
import {installmentParties} from '@/lib/installment-parties';
import {runInstallmentReminders} from '@/lib/installment-reminders';
import {desc,eq,inArray,sum,like} from 'drizzle-orm';
import {getDb} from '@/db';
import {appSettings,installmentDeferrals,installmentAgreementInvoices,installmentAgreements,installmentSchedule,installmentReceipts,bankEntries,invoices,paymentAllocations,students} from '@/db/schema';
import {refreshInstallmentAgreementState} from '@/lib/payments';
import {allocateRates,berlinToday,installmentPaidTotal,installmentPhases,rateSchedule,validDay} from '@/lib/installment-control';
import {writeAuditLog,auditActor} from '@/lib/audit-log';
import {env} from 'cloudflare:workers';
const clean=(v:unknown,max=500)=>typeof v==='string'?v.trim().slice(0,max):'';
const fail=(error:string,status=400)=>Response.json({error},{status});
export async function GET(request:Request=new Request('https://ftg.local/api/installments')) {
 try {
  const db=getDb(),asOf=new URL(request.url).searchParams.get('asOf')||berlinToday();if(!validDay(asOf))return fail('Ungültiger Stichtag.');
  const [plans,links,schedules,bills,pupils,receipts,deferrals,officeRecords]=await Promise.all([db.select().from(installmentAgreements).orderBy(desc(installmentAgreements.createdAt)),db.select().from(installmentAgreementInvoices),db.select().from(installmentSchedule),db.select().from(invoices),db.select().from(students),db.select().from(installmentReceipts),db.select().from(installmentDeferrals),db.select().from(appSettings).where(like(appSettings.key,'rate-%'))]);
  const officeMap=new Map(officeRecords.map(r=>[r.key,r]));
  const agreements=await Promise.all(plans.map(async plan=>{
   const student=pupils.find(s=>s.id===plan.studentId),data=JSON.parse(student?.data||'{}');
   const related=links.filter(l=>l.agreementId===plan.id),fallback=plan.invoiceId?[{invoiceId:plan.invoiceId,amountCents:plan.totalCents,sortOrder:0}]:[];
   const linked=(related.length?related:fallback).map(l=>{const bill=bills.find(b=>b.id===l.invoiceId);return {id:l.invoiceId,invoiceNo:bill?.invoiceNo||'',issueDate:bill?.issueDate||'',dueDate:bill?.dueDate||'',recipient:bill?.recipient||'',amountCents:l.amountCents,sortOrder:l.sortOrder}}).sort((a,b)=>a.sortOrder-b.sortOrder);
   const paid=await installmentPaidTotal(plan,asOf),installments=allocateRates(schedules.filter(s=>s.agreementId===plan.id),paid,asOf).map(s=>({...s,overdue:s.overdue&&plan.status==='aktiv',office:rateOfficeWorkflow(s,plan,asOf,officeMap)}));
   const dueCents=installments.filter(s=>s.dueDate<=asOf).reduce((n,s)=>n+s.amountCents,0),arrearsCents=Math.max(0,dueCents-paid);
   return {...plan,paymentReference:installmentPaymentReference(plan),invoiceIds:linked.map(i=>i.id),invoices:linked,invoiceNo:linked.map(i=>i.invoiceNo).join(', '),recipient:plan.recipientName||linked[0]?.recipient||`${student?.firstName||''} ${student?.lastName||''}`.trim(),recipientAddress:plan.recipientAddress||[data.billingStreet||`${data.street||''} ${data.houseNo||''}`,`${data.billingPostalCode||data.postalCode||''} ${data.billingCity||data.city||''}`].join('\n'),studentName:student?`${student.firstName} ${student.lastName}`:'',studentNo:student?.studentNo||'',phaseLabel:installmentPhases[plan.phase]||'Während der Ausbildung',paidCents:paid,dueCents,arrearsCents,remainingCents:Math.max(0,plan.totalCents-paid),installments,deferrals:deferrals.filter(d=>d.agreementId===plan.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),receipts:receipts.filter(r=>r.agreementId===plan.id),asOf};
  }));
  return Response.json({agreements,asOf,delivery:{emailConfigured:Boolean(env.BREVO_API_KEY&&env.BREVO_SENDER_EMAIL),smsConfigured:Boolean(env.BREVO_API_KEY),scheduler:'Die tägliche Automatik wird separat eingerichtet; Zahlungsstand vor Versand bestätigen.'}});
 }catch{return fail('Ratenpläne konnten nicht geladen werden.',500)}
}
export async function POST(request:Request) {
 try {
  const body=await request.json() as Record<string,unknown>,db=getDb(),id=clean(body.id,80)||crypto.randomUUID();
  if(!/^[\w-]{8,80}$/.test(id))return fail('Ungültige Vorgangsnummer.');
  const [prior]=await db.select().from(installmentAgreements).where(eq(installmentAgreements.id,id));if(prior)return Response.json({ok:true,id,reused:true});
  const basis=body.basis==='vorauszahlung'?'vorauszahlung':'rechnung',phase=clean(body.phase)||'waehrend';if(!installmentPhases[phase])return fail('Zeitpunkt der Vereinbarung auswählen.');
  const ids=Array.from(new Set((Array.isArray(body.invoiceIds)?body.invoiceIds:[body.invoiceId]).map(v=>clean(v,80)).filter(Boolean))).slice(0,50);
  let studentId=clean(body.studentId,80),totalCents=Number(body.totalCents),ordered:typeof invoices.$inferSelect[]=[],amounts=new Map<string,number>();
  if(basis==='rechnung') {
   if(!ids.length)return fail('Mindestens eine offene Rechnung auswählen.');
   ordered=(await db.select().from(invoices).where(inArray(invoices.id,ids))).sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.issueDate.localeCompare(b.issueDate));
   if(ordered.length!==ids.length||ordered.some(i=>!['offen','teilbezahlt'].includes(i.status))||new Set(ordered.map(i=>i.studentId)).size!==1)return fail('Offene Rechnungen desselben Fahrschülers auswählen.');
   studentId=ordered[0].studentId;
   const [plans,links,paidRows]=await Promise.all([db.select().from(installmentAgreements),db.select().from(installmentAgreementInvoices).where(inArray(installmentAgreementInvoices.invoiceId,ids)),db.select({invoiceId:paymentAllocations.invoiceId,value:sum(paymentAllocations.amountCents)}).from(paymentAllocations).where(inArray(paymentAllocations.invoiceId,ids)).groupBy(paymentAllocations.invoiceId)]);
   if(plans.some(p=>p.status!=='beendet'&&ids.includes(p.invoiceId))||links.some(l=>plans.some(p=>p.id===l.agreementId&&p.status!=='beendet')))return fail('Für eine ausgewählte Rechnung besteht bereits ein Ratenplan.',409);
   const paid=new Map(paidRows.map(r=>[r.invoiceId,Number(r.value||0)]));amounts=new Map(ordered.map(i=>[i.id,Math.max(0,i.grossAmountCents-(paid.get(i.id)||0))]));totalCents=ordered.reduce((n,i)=>n+(amounts.get(i.id)||0),0);
  }
  const [student]=await db.select().from(students).where(eq(students.id,studentId));if(!student)return fail('Fahrschüler auswählen.');
  const depositCents=Number(body.depositCents||0),rateCents=Number(body.rateCents),firstDueDate=clean(body.firstDueDate,10);let rows;
  try{rows=rateSchedule(totalCents,depositCents,rateCents,firstDueDate)}catch(e){return fail((e as Error).message)}
  if(firstDueDate<berlinToday())return fail('Erste Fälligkeit darf nicht in der Vergangenheit liegen.');
  const reference=clean(body.reference,1000);if(basis==='vorauszahlung'&&!reference)return fail('Bitte Umfang der vereinbarten Vorauszahlungen beschreiben.');
  const recipientRole=clean(body.recipientRole,40);if(recipientRole&&!installmentParties[recipientRole])return fail('Zahlungspflichtigen auswählen.');if(recipientRole&&(!clean(body.recipientName,200)||!clean(body.recipientAddress,1000)))return fail('Name und vollständige Anschrift des Zahlungspflichtigen ergänzen.');
  const signedOn=clean(body.signedOn,10);if(signedOn&&(!validDay(signedOn)||signedOn>berlinToday()))return fail('Datum der bestätigten Vereinbarung prüfen.');
  const now=new Date().toISOString(),data=JSON.parse(student.data||'{}');
  const plan={id,recipientRole,studentId,invoiceId:ordered[0]?.id||'',basis,phase,reference,totalCents,depositCents,rateCents,firstDueDate,monthlyDay:10,rateCount:Math.ceil((totalCents-depositCents)/rateCents),status:'aktiv',pausedUntil:'',note:clean(body.note,2000),recipientName:clean(body.recipientName,200)||ordered[0]?.recipient||`${student.firstName} ${student.lastName}`,recipientAddress:clean(body.recipientAddress,1000)||ordered[0]?.recipientAddress||[`${data.street||''} ${data.houseNo||''}`.trim(),`${data.postalCode||''} ${data.city||''}`.trim()].join('\n'),reminderEmail:clean(body.reminderEmail,240),reminderPhone:clean(body.reminderPhone,60),remindersEnabled:body.remindersEnabled===true,signedOn,paymentCheckedThrough:'',createdAt:now,updatedAt:now};
  if(plan.remindersEnabled&&(!signedOn||!plan.reminderEmail||!plan.reminderPhone))return fail('Für automatische Erinnerungen: bestätigte Vereinbarung, E-Mail und Mobilnummer ergänzen.');
  const queries: any[]=[db.insert(installmentAgreements).values(plan)];
  for(let i=0;i<ordered.length;i+=10)queries.push(db.insert(installmentAgreementInvoices).values(ordered.slice(i,i+10).map((bill,index)=>({id:crypto.randomUUID(),agreementId:id,invoiceId:bill.id,amountCents:amounts.get(bill.id)||0,sortOrder:i+index,createdAt:now}))));
  const schedule=rows.map((r,index)=>({id:crypto.randomUUID(),agreementId:id,sequenceNo:index+1,...r,paidCents:0,status:'offen',updatedAt:now}));
  // Keep every D1 statement below the parameter limit; the batch is atomic.
  const batch: any[]=[...queries];for(let i=0;i<schedule.length;i+=10)batch.push(db.insert(installmentSchedule).values(schedule.slice(i,i+10)));
  batch.push(db.update(students).set({data:JSON.stringify({...data,paymentModel:'Ratenzahlung'}),updatedAt:now}).where(eq(students.id,studentId)));
  await db.batch(batch as [any,...any[]]);
  await writeAuditLog({entityType:'installment',entityId:id,action:'created',summary:'Ratenvereinbarung erstellt',actor:auditActor(request),details:{phase,basis,totalCents,rateCents,monthlyDay:10}});
  return Response.json({ok:true,id,rateCount:plan.rateCount,invoiceCount:ordered.length,totalCents,finalRateCents:rows.at(-1)?.amountCents||0},{status:201});
 }catch{return fail('Der Ratenplan konnte nicht gespeichert werden.',500)}
}
export async function PUT(request:Request) {
 try {
  const b=await request.json() as Record<string,unknown>,db=getDb(),id=clean(b.id,80),[p]=await db.select().from(installmentAgreements).where(eq(installmentAgreements.id,id));if(!p)return fail('Ratenplan nicht gefunden.',404);
  const now=new Date().toISOString(),action=clean(b.action);
  if(action==='defer-rate'){try{return Response.json(await deferInstallment(request,b));}catch(e){return fail((e as Error).message,409);}}
  if(['pause','resume','cancel'].includes(action)){await db.update(installmentAgreements).set({status:action==='pause'?'pausiert':action==='cancel'?'beendet':'aktiv',updatedAt:now}).where(eq(installmentAgreements.id,id));}
  else if(action==='check'){const day=clean(b.asOf,10);if(!validDay(day)||day>berlinToday())return fail('Zahlungsstand nur bis heute bestätigen.');await refreshInstallmentAgreementState(id);await db.update(installmentAgreements).set({paymentCheckedThrough:day,updatedAt:now}).where(eq(installmentAgreements.id,id));if(day===berlinToday()&&p.remindersEnabled){await runInstallmentReminders(false,new Date(),id);}}
  else if(action==='receipt'){
   if(p.basis!=='vorauszahlung')return fail('Rechnungszahlungen bitte über die Zahlungszuordnung erfassen.');
   const date=clean(b.paymentDate,10),amount=Number(b.amountCents),reference=clean(b.reference,500),receiptId=clean(b.receiptId,80);
   if(!validDay(date)||date>berlinToday()||!Number.isSafeInteger(amount)||amount<=0||!reference||!/^[\w-]{8,80}$/.test(receiptId))return fail('Zahlungsdatum, Betrag, eindeutige Referenz und Vorgangsnummer prüfen.');
   const [existingReceipt]=await db.select().from(installmentReceipts).where(eq(installmentReceipts.id,receiptId));if(existingReceipt&&(existingReceipt.agreementId!==id||existingReceipt.amountCents!==amount||existingReceipt.paymentDate!==date||existingReceipt.reference!==reference))return fail('Diese Zahlungsreferenz wurde bereits für einen anderen Vorgang gespeichert.',409);
   await db.insert(installmentReceipts).values({id:receiptId,agreementId:id,paymentDate:date,amountCents:amount,reference,createdAt:now}).onConflictDoNothing();await refreshInstallmentAgreementState(id);await db.update(installmentAgreements).set({paymentCheckedThrough:''}).where(eq(installmentAgreements.id,id));
  }else if(action==='reverse-receipt'){
   const [receipt]=await db.select().from(installmentReceipts).where(eq(installmentReceipts.id,clean(b.receiptId,80)));if(!receipt||receipt.agreementId!==id)return fail('Zahlungsnachweis nicht gefunden.');if(receipt.bankEntryId){const [entry]=await db.select().from(bankEntries).where(eq(bankEntries.id,receipt.bankEntryId));if(entry&&['vorbereitet','übertragen'].includes(entry.datevStatus))return fail('Der Bankumsatz ist durch ein DATEV-Paket gesperrt. Bitte zuerst dessen Status klären.',409);await reverseBankInstallmentReceipt(receipt.id);}else {await db.update(installmentReceipts).set({reversedAt:now}).where(eq(installmentReceipts.id,receipt.id));}await refreshInstallmentAgreementState(id);await db.update(installmentAgreements).set({paymentCheckedThrough:''}).where(eq(installmentAgreements.id,id));
  }else if(action==='payer'){
   const recipientRole=clean(b.recipientRole,40),recipientName=clean(b.recipientName,200),recipientAddress=clean(b.recipientAddress,1000);
   if(!installmentParties[recipientRole]||!recipientName||!recipientAddress)return fail('Zahlungspflichtigen, Name und vollständige Anschrift ergänzen.');
   if(recipientRole!==p.recipientRole||recipientName!==p.recipientName||recipientAddress!==p.recipientAddress){
    await db.update(installmentAgreements).set({recipientRole,recipientName,recipientAddress,remindersEnabled:false,signedOn:'',paymentCheckedThrough:'',reminderEmail:'',reminderPhone:'',updatedAt:now}).where(eq(installmentAgreements.id,id));
    await writeAuditLog({entityType:'installment',entityId:id,action:'payer-changed',summary:'Zahlungspflichtigen geändert; Bestätigung und Erinnerungsfreigabe zurückgesetzt',actor:auditActor(request),details:{before:{role:p.recipientRole,name:p.recipientName,address:p.recipientAddress},after:{role:recipientRole,name:recipientName,address:recipientAddress}}});
   }
  }else if(action==='reminders'){
   const signedOn=clean(b.signedOn,10),email=clean(b.reminderEmail,240),phone=clean(b.reminderPhone,60);
   if(b.enabled===true&&(!validDay(signedOn)||signedOn>berlinToday()||!email||!phone))return fail('Bestätigungsdatum, E-Mail und Mobilnummer erforderlich.');
   await db.update(installmentAgreements).set({remindersEnabled:b.enabled===true,signedOn,reminderEmail:email,reminderPhone:phone,updatedAt:now}).where(eq(installmentAgreements.id,id));
  }else return fail('Ungültige Aktion.');
  await writeAuditLog({entityType:'installment',entityId:id,action,summary:'Ratenvereinbarung aktualisiert: '+action,actor:auditActor(request),details:{action}});
  return Response.json({ok:true});
 }catch{return fail('Ratenvereinbarung konnte nicht aktualisiert werden.',500)}
}
