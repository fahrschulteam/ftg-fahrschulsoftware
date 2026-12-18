import { env } from 'cloudflare:workers';
import QRCode from 'qrcode';
import { portalDb, officeRequest, portalOrigin, randomSecret, hashSecret, privateHeaders } from '@/lib/portal-auth';
import { invitationHtml, invitationText } from '@/lib/portal-invitation';
import { mailHeader } from '@/lib/mail-logo';
type Context = {params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context) {
  if(!officeRequest(request)) return Response.json({error:'Nicht berechtigt.'},{status:403});
  try {const {id}=await params; const result=await portalDb().prepare('SELECT id,email,channel,status,created_at AS createdAt,expires_at AS expiresAt,used_at AS usedAt FROM portal_invitations WHERE student_id=? ORDER BY created_at DESC LIMIT 10').bind(id).all();
    return Response.json({invitations:result.results,enabled:env.STUDENT_PORTAL_ENABLED==='true'},{headers:privateHeaders});
  }catch{return Response.json({error:'Einladungen konnten nicht geladen werden.'},{status:503});}
}
export async function DELETE(request:Request,{params}:Context) {
  if(!officeRequest(request)) return Response.json({error:'Nicht berechtigt.'},{status:403});
  try {const {id}=await params;const db=portalDb();await db.batch([db.prepare("UPDATE portal_invitations SET status='revoked' WHERE student_id=?").bind(id),db.prepare('DELETE FROM portal_sessions WHERE student_id=?').bind(id)]);return Response.json({ok:true},{headers:privateHeaders});}
  catch{return Response.json({error:'Zugang konnte nicht gesperrt werden.'},{status:503});}
}
export async function POST(request:Request,{params}:Context) {
  if(!officeRequest(request)) return Response.json({error:'Nicht berechtigt.'},{status:403});
  if(env.STUDENT_PORTAL_ENABLED!=='true') return Response.json({error:'Der externe Schülerzugang wird noch freigeschaltet. Bitte noch keine Einladung versenden.'},{status:409});
  let invitationId='';
  try {
    const {id}=await params;const {channel}=await request.json() as {channel:string};
    if(!['email','whatsapp'].includes(channel)) return Response.json({error:'Versandart fehlt.'},{status:400});
    const db=portalDb();const student=await db.prepare('SELECT first_name,email,phone,status FROM students WHERE id=?').bind(id).first<{first_name:string;email:string;phone:string;status:string}>();
    if(!student || student.status==='archiviert') return Response.json({error:'Nur aktive Schüler können eingeladen werden.'},{status:400});
    if(channel==='email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.email)) return Response.json({error:'Bitte zuerst eine gültige E-Mail-Adresse in den Stammdaten hinterlegen.'},{status:400});
    if(channel==='email' && (!env.BREVO_API_KEY||!env.BREVO_SENDER_EMAIL)) return Response.json({error:'E-Mail-Versand ist noch nicht eingerichtet.'},{status:503});
    const recent=await db.prepare("SELECT id FROM portal_invitations WHERE student_id=? AND created_at>? AND status IN ('pending','sent','prepared') LIMIT 1").bind(id,new Date(Date.now()-60000).toISOString()).first();
    if(recent) return Response.json({error:'Bitte warte eine Minute, bevor du erneut eine Einladung erstellst.'},{status:429});
    invitationId=crypto.randomUUID();const token=randomSecret();const now=new Date().toISOString();const expiresAt=new Date(Date.now()+14*86400000).toISOString();
    const url=`${portalOrigin()}/zugang#${token}`;
    const qr=await QRCode.toDataURL(url,{width:420,margin:3,errorCorrectionLevel:'M'});
    await db.prepare('INSERT INTO portal_invitations(id,student_id,token_hash,email,channel,status,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(invitationId,id,await hashSecret(token),student.email,channel,'pending',expiresAt,now).run();
    let messageId='';
    if(channel==='email') {
      const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':env.BREVO_API_KEY!,'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),body:JSON.stringify({sender:{email:env.BREVO_SENDER_EMAIL,name:env.BREVO_SENDER_NAME||'Fahrschulteam'},to:[{email:student.email,name:student.first_name}],subject:'Dein persönlicher Zugang zur Fahrschüler-App',htmlContent:invitationHtml(student.first_name,url,mailHeader('<span style="color:#c51d2a;font-size:14px;font-weight:700">Fahrschulteam Thorsten Gels</span>')),textContent:invitationText(student.first_name,url),attachment:[{name:'Fahrschueler-App-QR.png',content:qr.split(',')[1]}],tags:['fahrschueler-einladung']})});
      if(!response.ok) throw Error('Mail provider rejected request');
      const result=await response.json() as {messageId?:string};messageId=result.messageId||'';
    }
    await db.batch([db.prepare('UPDATE portal_invitations SET status=?,message_id=? WHERE id=?').bind(channel==='email'?'sent':'prepared',messageId,invitationId),db.prepare("UPDATE portal_invitations SET status='revoked' WHERE student_id=? AND id!=? AND status IN ('sent','prepared') AND created_at<=?").bind(id,invitationId,now)]);
    return Response.json({ok:true,channel,expiresAt,...(channel==='whatsapp'?{url,qr,text:invitationText(student.first_name,url)}:{})},{headers:privateHeaders});
  } catch {
    if(invitationId) {try{await portalDb().prepare("UPDATE portal_invitations SET status='failed' WHERE id=?").bind(invitationId).run();}catch{}}
    return Response.json({error:'Die Einladung konnte nicht fertiggestellt werden. Bitte später erneut versuchen. Bereits aktive Zugänge bleiben bestehen.'},{status:502,headers:privateHeaders});
  }
}
