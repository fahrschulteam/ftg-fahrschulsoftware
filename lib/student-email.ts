import {validateEmailAttachments,type EmailAttachment} from './email-attachments';
export type StudentEmailDraft={studentId:string;recipient:string;subject:string;body:string;confirmed:boolean;attachments?:EmailAttachment[]};
export function prepareStudentEmail(d:StudentEmailDraft){
 const recipient=d.recipient.trim(),subject=d.subject.trim(),body=d.body.trim();
 if(!d.studentId||!recipient||!subject||!body||!d.confirmed)throw Error('Empfänger, Betreff und Nachricht ergänzen und prüfen.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)||recipient.length>240||subject.length>240||body.length>8000)throw Error('E-Mail-Adresse oder Textlänge prüfen.');
 const attachments=validateEmailAttachments(d.attachments);
 return {...(attachments.length?{attachments}:{}),studentId:d.studentId,channel:'email',recipient,subject,body,status:'versendet'};
}
export async function submitStudentEmail(payload:ReturnType<typeof prepareStudentEmail>,send:typeof fetch=fetch){
 try{
  const response=await send('/api/communications',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  const result=await response.json() as {error?:string;message?:{status?:string;providerMessageId?:string}};
  if(response.ok&&result.message?.status==='versendet'&&result.message.providerMessageId)return {kind:'sent' as const,text:'An den Versanddienst übergeben. Die Zustellung ist damit noch nicht bestätigt.'};
  if([400,401,403,404,413].includes(response.status))return {kind:'rejected' as const,text:result.error||'Angaben prüfen. Die Nachricht wurde nicht versendet.'};
  return {kind:'unclear' as const,text:'Versand nicht eindeutig bestätigt. Vor einem erneuten Versand den Status beim Versanddienst prüfen.'};
 }catch{return {kind:'unclear' as const,text:'Versand nicht eindeutig bestätigt. Vor einem erneuten Versand den Status beim Versanddienst prüfen.'};}
}
