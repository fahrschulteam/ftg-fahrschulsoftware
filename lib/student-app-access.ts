import {submitBrevoSms} from './brevo-sms';
import {env} from 'cloudflare:workers';
import {rawDb} from '@/db';
import {portalOrigin,hashSecret,randomSecret} from '@/lib/portal-auth';
import {smsPhone,smsNeedsUnicode} from '@/lib/appointment-sms-format';
import QRCode from 'qrcode';
export async function readStudentAccess(id:string){
 const db=rawDb();const student=await db.prepare("SELECT id,first_name AS firstName,last_name AS lastName,student_no AS studentNo,phone FROM students WHERE id=? AND status<>'archiviert'").bind(id).first();
 if(!student)throw Error('Fahrschüler nicht gefunden oder archiviert.');
 const last=await db.prepare('SELECT channel,status,created_at AS createdAt FROM portal_invitations WHERE student_id=? ORDER BY created_at DESC LIMIT 1').bind(id).first();
 return {student,last,enabled:env.STUDENT_PORTAL_ENABLED==='true'};
}
export async function sendStudentAccess(id:string,body:Record<string,unknown>,actor:string){
 if(env.STUDENT_PORTAL_ENABLED!=='true')throw Error('Der persönliche Schülerzugang ist noch nicht freigeschaltet.');
 const channel=String(body.channel);if(!['sms','qr'].includes(channel))throw Error('Bitte SMS oder Zugangs-QR-Code auswählen.');
 const requestId=String(body.requestId||'');if(!/^[a-f0-9-]{36}$/.test(requestId))throw Error('Bitte den Versand erneut öffnen.');
 const db=rawDb();const student=await db.prepare("SELECT id,first_name,last_name,phone,email FROM students WHERE id=? AND status<>'archiviert'").bind(id).first<{id:string;first_name:string;last_name:string;phone:string;email:string}>();
 if(!student)throw Error('Fahrschüler nicht gefunden oder archiviert.');
 if(typeof body.phone!=='string'||typeof body.expectedPhone!=='string')throw Error('Bitte Mobilnummer prüfen.');
 const phone=body.phone.trim().slice(0,40),normalized=phone?smsPhone(phone):null;
 if(phone&&!normalized||channel==='sms'&&!normalized)throw Error('Bitte eine gültige Mobilnummer eingeben, z. B. 0171 1234567.');
 if(channel==='sms'&&!env.BREVO_API_KEY)throw Error('SMS-Versand ist noch nicht eingerichtet. Alternativ den Zugangs-QR-Code anzeigen.');
 const now=new Date().toISOString();const claimKey='student-access:'+id;
 const claim=await db.prepare("INSERT INTO app_settings(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at WHERE app_settings.updated_at<? AND json_extract(app_settings.value,'$.requestId')<>? RETURNING key").bind(claimKey,JSON.stringify({requestId,status:'pending'}),now,new Date(Date.now()-60000).toISOString(),requestId).first();
 if(!claim)throw Error('Dieser Zugang wurde gerade erstellt oder der Versand läuft. Bitte eine Minute warten.');
 let invitationId='';let smsSubmitted=false;
 try{
  if(student.phone!==body.expectedPhone)throw Error('Die Mobilnummer wurde inzwischen geändert. Bitte den Fahrschüler erneut auswählen.');
  if(phone!==student.phone){
   await db.batch([db.prepare('UPDATE students SET phone=?,updated_at=? WHERE id=? AND phone=?').bind(phone,now,id,student.phone),db.prepare('UPDATE students SET phone=NULL WHERE id=? AND changes()<>1').bind(id),db.prepare('INSERT INTO audit_logs(id,entity_type,entity_id,action,summary,details,actor,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),'student',id,'phone_changed','Mobilnummer für den App-Zugang korrigiert',JSON.stringify({oldPhone:student.phone,newPhone:phone}),actor,now)]);
  }
  invitationId=crypto.randomUUID();const token=randomSecret();const url=portalOrigin()+'/zugang#'+token;const expiresAt=new Date(Date.now()+14*86400000).toISOString();
  await db.prepare('INSERT INTO portal_invitations(id,student_id,token_hash,email,channel,status,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(invitationId,id,await hashSecret(token),student.email,channel,channel==='qr'?'prepared':'sent',expiresAt,now).run();
  if(channel==='qr')return {ok:true,status:'prepared',phone,expiresAt,qr:await QRCode.toDataURL(url,{width:420,margin:3,errorCorrectionLevel:'M'}),message:'Persönlichen Zugangs-QR-Code vom Fahrschüler scannen lassen.'};
  const content=`Hallo ${student.first_name.slice(0,24)}, hier ist dein persoenlicher Zugang zur FTG-Fahrschueler-App: ${url} Link auf deinem eigenen Handy oeffnen und Zugang aktivieren.`;
  let response:Response;
  try{smsSubmitted=true;response=await submitBrevoSms(normalized!, content, 'ftg-app-zugang');}
  catch{return {ok:true,status:'unknown',phone,message:'Mobilnummer gespeichert. SMS-Versand nicht eindeutig bestätigt. Bitte in Brevo prüfen, bevor erneut gesendet wird.'};}
  if(!response.ok){await db.prepare("UPDATE portal_invitations SET status='failed' WHERE id=?").bind(invitationId).run();return {ok:true,status:'failed',phone,message:'Mobilnummer gespeichert. SMS nicht gesendet. Bitte SMS-Freigabe und Guthaben in Brevo prüfen oder einen Zugangs-QR-Code anzeigen.'};}
  const result=await response.json() as {messageId?:string|number};
  if(result.messageId===undefined)return {ok:true,status:'unknown',phone,message:'Mobilnummer gespeichert. SMS-Versand nicht eindeutig bestätigt. Bitte in Brevo prüfen.'};
  await db.prepare('UPDATE portal_invitations SET message_id=? WHERE id=?').bind(String(result.messageId),invitationId).run();
  await db.prepare('INSERT INTO audit_logs(id,entity_type,entity_id,action,summary,details,actor,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),'student',id,'app_access_sms','App-Zugang an SMS-Versanddienst übergeben',JSON.stringify({phone,invitationId}),actor,now).run();
  return {ok:true,status:'accepted',phone,message:'Mobilnummer gespeichert. App-Zugang an den SMS-Versanddienst übergeben. Das bestätigt noch nicht den Empfang am Handy.'};
 }catch(e){if(invitationId&&!smsSubmitted)await db.prepare("UPDATE portal_invitations SET status='failed' WHERE id=?").bind(invitationId).run();throw e;}
}
