import {env} from 'cloudflare:workers';
import {and,asc,eq,ne,lt,or,like} from 'drizzle-orm';
import {getDb} from '@/db';
import {communicationMessages as messages} from '@/db/schema';
import {smsPhone} from './appointment-sms-format';
export function confirmedDelivery(events:unknown,messageId:string,recipient:string):string{
 if(!Array.isArray(events))return '';
 const found=events.filter(e=>e&&e.event==='delivered'&&e.messageId===messageId&&typeof e.email==='string'&&e.email.toLowerCase()===recipient.toLowerCase()&&typeof e.date==='string'&&Number.isFinite(Date.parse(e.date))).map(e=>new Date(e.date).toISOString()).sort();
 return found[0]||'';
}
export function confirmedSmsDelivery(events:unknown,messageId:string,recipient:string):string{
 if(!Array.isArray(events)||!smsPhone(recipient))return '';
 const found=events.filter(e=>e&&e.event==='delivered'&&String(e.messageId)===messageId&&typeof e.phoneNumber==='string'&&smsPhone(e.phoneNumber)===smsPhone(recipient)&&typeof e.date==='string'&&Number.isFinite(Date.parse(e.date))).map(e=>new Date(e.date).toISOString()).sort();
 return found[0]||'';
}
export async function refreshDeliveryStatus(studentId?:string,rateOnly=false){
 if(!env.BREVO_API_KEY)return;
 const db=getDb(),now=new Date().toISOString(),cutoff=new Date(Date.now()-300000).toISOString();
 const rows=await db.select().from(messages).where(and(or(eq(messages.channel,'email'),eq(messages.channel,'sms')),eq(messages.status,'versendet'),ne(messages.providerMessageId,''),eq(messages.deliveredAt,''),or(eq(messages.deliveryCheckedAt,''),lt(messages.deliveryCheckedAt,cutoff)),studentId?eq(messages.studentId,studentId):undefined,rateOnly?like(messages.relatedContractId,'rate:%'):undefined)).orderBy(asc(messages.deliveryCheckedAt)).limit(10);
 await Promise.all(rows.map(async row=>{
  const claimed=await db.update(messages).set({deliveryCheckedAt:now}).where(and(eq(messages.id,row.id),eq(messages.deliveryCheckedAt,row.deliveryCheckedAt))).returning({id:messages.id});if(!claimed.length)return;
  try{
   const sms=row.channel==='sms';
   const query=new URLSearchParams(sms?{phoneNumber:smsPhone(row.recipient)||row.recipient,event:'delivered',days:'90',limit:'100'}:{messageId:row.providerMessageId,email:row.recipient,event:'delivered',days:'90',limit:'50'});
   // SMS has no message-ID query parameter. Match it AND the recipient locally.
   const response=await fetch('https://api.brevo.com/v3/'+(sms?'transactionalSMS':'smtp')+'/statistics/events?'+query,{headers:{'api-key':env.BREVO_API_KEY!},signal:AbortSignal.timeout(5000)});
   if(!response.ok)return;
   const result=await response.json() as {events?:unknown};const deliveredAt=(sms?confirmedSmsDelivery:confirmedDelivery)(result.events,row.providerMessageId,row.recipient);
   if(deliveredAt)await db.update(messages).set({deliveredAt}).where(and(eq(messages.id,row.id),eq(messages.providerMessageId,row.providerMessageId),eq(messages.deliveredAt,'')));
  }catch{/* Keep unconfirmed; never infer delivery from a timeout or missing event. */}
 }));
}
