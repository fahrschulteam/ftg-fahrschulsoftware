import {portalStudentId,privateHeaders,hashSecret} from '@/lib/portal-auth';
import {rawDb} from '@/db';
import {POST as completeAttendance} from '../../appointments/[id]/attendance/route';
export async function POST(request:Request) {
 try {
  const studentId=await portalStudentId(request);if(!studentId)return Response.json({error:'Bitte aktiviere zuerst deinen persönlichen Zugang zur Fahrschüler-App.'},{status:401,headers:privateHeaders});
  const {token}=await request.json() as {token?:unknown};if(typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token))return Response.json({error:'Bitte den Unterrichts-QR-Code scannen.'},{status:400,headers:privateHeaders});
  const a=await rawDb().prepare(`SELECT a.id,a.title,a.appointment_date AS date,a.start_time AS start,a.end_time AS end,a.branch FROM lesson_qr_tokens q JOIN appointments a ON a.id=q.appointment_id JOIN lesson_qr_sessions session ON session.appointment_id=a.id WHERE q.token_hash=? AND q.expires_at>? AND (session.expires_at='' OR session.expires_at>?) AND a.type='theorie' AND a.status IN ('geplant','bestätigt','durchgeführt')`).bind(await hashSecret(token),new Date().toISOString(),new Date().toISOString()).first<{id:string;title:string;date:string;start:string;end:string;branch:string}>();
  if(!a||a.date!==new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}))return Response.json({error:'Der QR-Code ist abgelaufen oder die Erfassung wurde beendet. Bitte den aktuellen Code scannen.'},{status:409,headers:privateHeaders});
  const result=await completeAttendance(new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify({studentIds:[studentId]})}),{params:Promise.resolve({id:a.id})},{tokenHash:await hashSecret(token)});
  if(!result.ok)return result;
  return Response.json({ok:true,lesson:a,message:'Deine Teilnahme ist gespeichert. Eine Unterschrift ist nicht nötig.'},{headers:privateHeaders});
 }catch{return Response.json({error:'Teilnahme konnte nicht gespeichert werden. Bitte erneut versuchen.'},{status:503,headers:privateHeaders});}
}
