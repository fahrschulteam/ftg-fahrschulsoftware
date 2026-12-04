import {eq} from 'drizzle-orm';
import {getDb,rawDb} from '@/db';
import {dunningCases,dunningLetters,communicationMessages} from '@/db/schema';
import {dunningOverview,dunningStages,letterText,type DunningSnapshot} from '@/lib/dunning';
import {berlinToday,validDay} from '@/lib/installment-dates';
import {readInvoiceIssuer} from '@/lib/invoice-issuer';
import {writeAuditLog,auditActor} from '@/lib/audit-log';
import {sendBrevoMail} from '@/lib/brevo-mail';
const clean=(x:unknown,max=500)=>typeof x==='string'?x.trim().slice(0,max):'';
const fail=(error:string,status=400)=>Response.json({error},{status});
export async function GET(request:Request){try{
 const id=new URL(request.url).searchParams.get('id');if(id){const [letter]=await getDb().select().from(dunningLetters).where(eq(dunningLetters.id,id));if(!letter)return fail('Schreiben nicht gefunden.',404);const snapshot=JSON.parse(letter.snapshot) as DunningSnapshot;const {rows,today}=await dunningOverview(),row=rows.find(r=>r.id===letter.invoiceId);const current=Boolean(row&&row.checked&&row.attention&&row.token===snapshot.token&&!row.planId&&!row.state?.disputed&&(!row.state?.holdUntil||row.state.holdUntil<today)&&letter.deadline>today);const printAllowed=letter.status==='sent'||letter.status==='prepared'&&current;return Response.json({letter:{...letter,snapshot},printAllowed,printBlockedReason:printAllowed?'':'Vor aktuellem Versand Zahlungsstand, Betrag, Antwortfrist und Freigaben prüfen. Im Mahnvorgang gegebenenfalls den Entwurf verwerfen und neu vorbereiten.'})}
 const data=await dunningOverview();return Response.json({...data,rows:data.rows.map(({token,...r})=>r)},{headers:{'cache-control':'no-store'}});
}catch{return fail('Mahnwesen konnte nicht geladen werden.',500)}}
export async function POST(request:Request){try{
 const b=await request.json() as Record<string,unknown>,action=clean(b.action),invoiceId=clean(b.invoiceId,80),{rows,today}=await dunningOverview(),row=rows.find(i=>i.id===invoiceId),db=getDb(),now=new Date().toISOString();
 if(!row)return fail('Rechnung nicht gefunden.',404);
 if(action==='check'){
  await db.insert(dunningCases).values({invoiceId,checkedOn:today,checkedToken:row.token,updatedAt:now}).onConflictDoUpdate({target:dunningCases.invoiceId,set:{checkedOn:today,checkedToken:row.token,updatedAt:now}});
 }else if(action==='hold'){
  const holdUntil=clean(b.holdUntil,10),holdReason=clean(b.reason,1000),disputed=b.disputed===true;
  if((holdUntil||disputed)&&!holdReason)return fail('Bitte Grund der Zahlungspause oder Klärung dokumentieren.');
  if(holdUntil&&(!validDay(holdUntil)||holdUntil<today))return fail('Zahlungspause bis heute oder später wählen.');
  await db.insert(dunningCases).values({invoiceId,holdUntil,holdReason,disputed,updatedAt:now}).onConflictDoUpdate({target:dunningCases.invoiceId,set:{holdUntil,holdReason,disputed,checkedOn:'',checkedToken:'',updatedAt:now}});
 }else if(action==='prepare'){
  if(row.blocked)return fail(row.blocked,409);if(!row.checked)return fail('Bitte zuerst den heutigen Zahlungsstand nach Bankabgleich bestätigen.',409);
  const stage=clean(b.stage),deadline=clean(b.deadline,10),id=clean(b.id,80);if(!/^[\w-]{8,80}$/.test(id)||!dunningStages[stage]||stage!==row.nextStage)return fail('Die nächste vorgeschlagene Stufe wählen.');if(!validDay(deadline)||deadline<=today)return fail('Antwortfrist muss nach heute liegen.');
  if(!row.recipient.trim()||!row.recipientAddress.trim())return fail('Rechnungsempfänger und Anschrift sind unvollständig.');
  const issuer=await readInvoiceIssuer();if(!issuer.iban)return fail('Bitte zuerst die Bankverbindung der Fahrschule in den Rechnungsangaben hinterlegen.');
  const a={invoiceId,invoiceNo:row.invoiceNo,studentName:row.studentName,recipient:row.recipient,recipientAddress:row.recipientAddress,invoiceDate:row.issueDate,originalDueDate:row.dueDate,grossCents:row.grossAmountCents,paidCents:row.paidCents,openCents:row.openCents,stage,deadline,createdOn:today,token:row.token,issuer};
  const snapshot:DunningSnapshot={...a,subject:`${dunningStages[stage]} zur Rechnung ${row.invoiceNo}`,text:letterText(a)};
  await db.insert(dunningLetters).values({id,invoiceId,stage,deadline,snapshot:JSON.stringify(snapshot),recipientEmail:clean(b.recipientEmail,240),createdAt:now,updatedAt:now});
  await writeAuditLog({entityType:'dunning',entityId:id,action:'prepared',summary:snapshot.subject,actor:auditActor(request),details:{invoiceId,openCents:row.openCents,deadline}});return Response.json({ok:true,id},{status:201});
 }else if(['email','record','void','resolve-not-sent'].includes(action)){
  const id=clean(b.id,80),[l]=await db.select().from(dunningLetters).where(eq(dunningLetters.id,id));if(!l||l.invoiceId!==invoiceId)return fail('Schreiben nicht gefunden.',404);const a=JSON.parse(l.snapshot) as DunningSnapshot;
  if(l.status==='sending'&&Date.now()-Date.parse(l.updatedAt)<300000)return fail('Versand läuft noch. Bei unklarem Ergebnis nach fünf Minuten beim Versanddienst prüfen.',409);
  if(action==='resolve-not-sent'){
   const note=clean(b.note,1000);if(!['unclear','sending'].includes(l.status)||b.confirm!==true||note.length<10)return fail('Unklaren Versand zuerst beim Versanddienst prüfen und das Ergebnis mit Nachweis dokumentieren.');
   const resolved=await rawDb().prepare("UPDATE dunning_letters SET status='void',delivery_note=?,updated_at=? WHERE id=? AND status=? AND updated_at=?").bind('Manuell geprüft: nicht versendet. '+note,now,id,l.status,l.updatedAt).run();if(!resolved.meta.changes)return fail('Versandstatus wurde inzwischen geändert. Bitte Verlauf aktualisieren.',409);
  }else if(action==='void'){if(l.status!=='prepared')return fail('Nur noch nicht versendete Entwürfe können verworfen werden.',409);const result=await rawDb().prepare("UPDATE dunning_letters SET status='void',updated_at=? WHERE id=? AND status='prepared'").bind(now,id).run();if(!result.meta.changes)return fail('Der Versand wurde bereits gestartet. Bitte Verlauf prüfen.',409);}
  else{
   if(!['prepared',...(action==='record'?['unclear','sending']:[])].includes(l.status))return fail('Schreiben ist bereits bearbeitet. Kein erneuter Versand.',409);
   if(row.token!==a.token||!row.checked)return fail('Zahlungsstand oder Rechnung geändert bzw. heute nicht geprüft. Entwurf prüfen und gegebenenfalls neu erstellen.',409);
   if(row.planId||row.state?.disputed||(row.state?.holdUntil&&row.state.holdUntil>=today)||!row.attention)return fail('Versand wegen Zahlung, Ratenplan, Pause oder Klärung gesperrt.',409);
   if(action==='record'){
    const sentOn=clean(b.sentOn,10),note=clean(b.note,1000);if(!validDay(sentOn)||sentOn<a.createdOn||sentOn>today||!note)return fail('Tatsächliches Versanddatum und Versandweg / Nachweis ergänzen.');await db.update(dunningLetters).set({status:'sent',sentOn,deliveryNote:note,updatedAt:now}).where(eq(dunningLetters.id,id));
   }else{
    const email=clean(b.recipientEmail,240);if(b.confirm!==true||!/^\S+@\S+\.\S+$/.test(email))return fail('Empfängeradresse prüfen und Versand ausdrücklich bestätigen.');if(a.deadline<=today)return fail('Antwortfrist ist abgelaufen. Neues Schreiben mit neuer Frist vorbereiten.',409);
    const claim=await rawDb().prepare("UPDATE dunning_letters SET status='sending',recipient_email=?,updated_at=? WHERE id=? AND status='prepared' AND EXISTS(SELECT 1 FROM dunning_cases c WHERE c.invoice_id=dunning_letters.invoice_id AND c.checked_on=? AND c.checked_token=? AND c.disputed=0 AND (c.hold_until='' OR c.hold_until<?)) AND EXISTS(SELECT 1 FROM invoices i WHERE i.id=dunning_letters.invoice_id AND i.updated_at=? AND i.status=? AND i.gross_amount_cents=? AND COALESCE((SELECT SUM(p.amount_cents) FROM payment_allocations p WHERE p.invoice_id=i.id),0)=?) AND NOT EXISTS(SELECT 1 FROM installment_agreements p WHERE p.student_id=? AND p.status IN ('aktiv','pausiert'))").bind(email,now,id,today,row.token,today,row.updatedAt,row.status,row.grossAmountCents,row.paidCents,row.studentId).run();if(!claim.meta.changes)return fail('Versand bereits gestartet. Bitte Verlauf prüfen.',409);
    let providerMessageId='';try{const sent=await sendBrevoMail({toEmail:email,toName:a.recipient,subject:a.subject,text:a.text,tags:['ftg-mahnwesen']});if(!sent.messageId)throw Error('Unbestätigter Versand');providerMessageId=sent.messageId;}catch{
     await db.update(dunningLetters).set({status:'unclear',deliveryNote:'Versand nicht eindeutig bestätigt; vor weiteren Schritten im Versanddienst prüfen.',updatedAt:now}).where(eq(dunningLetters.id,id));return fail('Versand unklar. Nicht erneut senden; im Versanddienst prüfen und Ergebnis dokumentieren.',502);
    }
    await db.batch([db.update(dunningLetters).set({status:'sent',sentOn:today,providerMessageId,deliveryNote:'E-Mail vom Versanddienst angenommen; kein Zugangsnachweis.',updatedAt:now}).where(eq(dunningLetters.id,id)),db.insert(communicationMessages).values({id:crypto.randomUUID(),studentId:row.studentId,channel:'email',direction:'ausgehend',recipient:email,subject:a.subject,body:a.text,status:'versendet',providerMessageId,relatedInvoiceId:invoiceId,sentAt:now,createdAt:now,updatedAt:now})]);
   }
  }
 }else return fail('Ungültige Aktion.');
 await writeAuditLog({entityType:'dunning',entityId:invoiceId,action,summary:'Mahnwesen: '+action,actor:auditActor(request),details:{action,letterId:clean(b.id,80),...(action==='hold'?{before:row.state,after:{holdUntil:clean(b.holdUntil,10),reason:clean(b.reason,1000),disputed:b.disputed===true}}:{}),...(['record','resolve-not-sent'].includes(action)?{note:clean(b.note,1000),sentOn:clean(b.sentOn,10)}:{})}});return Response.json({ok:true});
}catch{return fail('Vorgang nicht gespeichert. Bitte Übersicht und Versandverlauf vor einer Wiederholung prüfen.',409)}}
