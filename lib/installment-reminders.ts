import {officeKey,parseOfficeCase} from './rate-office';
import {env} from 'cloudflare:workers';
import {eq} from 'drizzle-orm';
import {getDb} from '@/db';
import {appSettings,communicationMessages,installmentAgreements,installmentSchedule,students,invoices,installmentAgreementInvoices} from '@/db/schema';
import {allocateRates,berlinToday,installmentPaidTotal} from './installment-control';
import {sendBrevoMail} from './brevo-mail';
import {submitBrevoSms} from './brevo-sms';
import {smsPhone} from './appointment-sms-format';

export async function runInstallmentReminders(dryRun=false, now=new Date(), onlyAgreementId?:string) {
  const today=berlinToday(now),db=getDb();
  const [plans,schedules,pupils,bills,links]=await Promise.all([db.select().from(installmentAgreements),db.select().from(installmentSchedule),db.select().from(students),db.select().from(invoices),db.select().from(installmentAgreementInvoices)]);
  let due=0,accepted=0,blocked=0,alreadyProcessed=0;
  for(const plan of plans) {
    if((onlyAgreementId&&plan.id!==onlyAgreementId)||plan.status!=='aktiv'||!plan.remindersEnabled||!plan.signedOn)continue;
    const invoiceIds=links.filter(l=>l.agreementId===plan.id).map(l=>l.invoiceId);if(plan.invoiceId)invoiceIds.push(plan.invoiceId);
    if(plan.basis!=='vorauszahlung'&&invoiceIds.some(id=>!bills.some(b=>b.id===id&&!['storniert','entwurf'].includes(b.status)))){blocked++;continue;}
    const pupil=pupils.find(s=>s.id===plan.studentId);if(!pupil){blocked++;continue;}
    const paid=await installmentPaidTotal(plan),rows=allocateRates(schedules.filter(s=>s.agreementId===plan.id),paid,today);
    for(const rate of rows) {
      const days=Math.floor((Date.parse(today)-Date.parse(rate.dueDate))/86400000);
      if(days<5||rate.paidCents>=rate.amountCents)continue;
      due++;
      if(plan.paymentCheckedThrough<today||!env.BREVO_API_KEY||!env.BREVO_SENDER_EMAIL||!smsPhone(plan.reminderPhone)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(plan.reminderEmail)){blocked++;continue;}
      if(dryRun)continue;
      for(const channel of ['email','sms'] as const) {
        const key=`rate-reminder:${rate.id}:${rate.revision?rate.revision+':':''}${channel}`,id=crypto.randomUUID(),stamp=new Date().toISOString();
        const amount=((rate.amountCents-rate.paidCents)/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
        const date=new Date(rate.dueDate+'T12:00:00Z').toLocaleDateString('de-DE',{timeZone:'Europe/Berlin'});
        const subject='Zahlungserinnerung zu Ihrer Ratenvereinbarung';
        const text=channel==='email'?`Guten Tag ${plan.recipientName||pupil.firstName+' '+pupil.lastName},\n\nfür die am ${date} fällige Rate Ihrer Ratenvereinbarung (Schülernummer ${pupil.studentNo}) ist nach unserem geprüften Zahlungsstand noch ein Betrag von ${amount} offen.\n\nBitte prüfen Sie die Zahlung und überweisen Sie den offenen Betrag mit Ihrer Schülernummer als Verwendungszweck. Falls Sie inzwischen bezahlt haben oder Rückfragen bestehen, melden Sie sich bitte bei uns.\n\nVielen Dank\nFahrschulteam Thorsten Gels\n0591 51403 · lingen@fahrschulteam.info`:`FTG: Für Ihre Rate vom ${date} (Schülernr. ${pupil.studentNo}) fehlt laut geprüftem Stand noch eine Zahlung. Bitte prüfen. Rückfragen: 0591 51403.`;
        // Claim before recording and sending. Uncertain sends are never replayed.
        const claimed=await db.insert(appSettings).values({key,value:JSON.stringify({status:'sending',messageId:id}),updatedAt:stamp}).onConflictDoNothing().returning({key:appSettings.key});
        if(!claimed.length){alreadyProcessed++;continue;}
        try {
          await db.insert(communicationMessages).values({id,studentId:plan.studentId,channel,direction:'ausgehend',recipient:channel==='email'?plan.reminderEmail:plan.reminderPhone,subject,body:text,status:'unklar',relatedContractId:'rate:'+plan.id,createdAt:stamp,updatedAt:stamp});
        }catch{await db.update(appSettings).set({value:JSON.stringify({status:'blocked',reason:'Verlauf konnte nicht angelegt werden.'})}).where(eq(appSettings.key,key));blocked++;continue;}
        let status='unklar',providerMessageId='',error='Versand nicht eindeutig bestätigt; vor Wiederholung beim Anbieter prüfen.';
        try {
          // Recheck after claiming: a pause or recorded payment must stop dispatch.
          const [fresh]=await db.select().from(installmentAgreements).where(eq(installmentAgreements.id,plan.id));
          const freshPaid=fresh?await installmentPaidTotal(fresh):Infinity;
          const freshSchedule=await db.select().from(installmentSchedule).where(eq(installmentSchedule.agreementId,plan.id));
          const freshRate=allocateRates(freshSchedule,freshPaid,today).find(s=>s.id===rate.id);
          const [officeRecord]=await db.select().from(appSettings).where(eq(appSettings.key,officeKey(rate)));
          const officeAction=parseOfficeCase(officeRecord?.value).events.at(-1)?.action;
          if(officeAction||!fresh||fresh.status!=='aktiv'||!fresh.remindersEnabled||fresh.paymentCheckedThrough<today||!freshRate||freshRate.revision!==rate.revision||freshRate.dueDate!==rate.dueDate||freshRate.paidCents>=freshRate.amountCents){status='gestoppt';error='Durch Zahlung, Pause oder geänderte Freigabe gestoppt.';}
          else if(channel==='email'){const result=await sendBrevoMail({toEmail:plan.reminderEmail,toName:plan.recipientName||pupil.firstName+' '+pupil.lastName,subject,text,tags:['ftg-ratenzahlung']});if(result.messageId){providerMessageId=result.messageId;status='versendet';error='';}}
          else {const response=await submitBrevoSms(plan.reminderPhone,text,'ftg-ratenzahlung');if(!response.ok){status='fehlgeschlagen';error='SMS vom Anbieter abgelehnt. Freigabe, Absender und Guthaben prüfen.';}else{const result=await response.json() as {messageId?:string|number};if(result.messageId!=null){providerMessageId=String(result.messageId);status='versendet';error='';}}}
        }catch{/* An ambiguous network failure must not trigger an automatic resend. */}
        await db.update(communicationMessages).set({status,providerMessageId,sentAt:status==='versendet'?stamp:'',updatedAt:new Date().toISOString()}).where(eq(communicationMessages.id,id));
        await db.update(appSettings).set({value:JSON.stringify({status,error,providerMessageId,messageId:id}),updatedAt:new Date().toISOString()}).where(eq(appSettings.key,key));
        if(status==='versendet')accepted++;else blocked++;
      }
    }
  }
  return {today,dryRun,due,accepted,blocked,alreadyProcessed};
}
