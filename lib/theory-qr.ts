import {rawDb} from '@/db';
import {hashSecret,randomSecret} from '@/lib/mobile-device-auth';
import {portalOrigin} from '@/lib/portal-auth';
import QRCode from 'qrcode';
export async function theoryQr(appointmentId:string,action:string,studentId?:string) {
 const db=rawDb();const a=await db.prepare('SELECT * FROM appointments WHERE id=?').bind(appointmentId).first<Record<string,string>>();
 if(!a||a.type!=='theorie'||!['geplant','bestätigt','durchgeführt'].includes(a.status))throw Error('Dieser Unterricht kann nicht für QR-Anwesenheit geöffnet werden.');
 if(action==='start'||action==='rotate'||action==='print') {
  const now=new Date().toISOString();
  if(action!=='rotate')await db.prepare('INSERT INTO lesson_qr_sessions(appointment_id) VALUES(?) ON CONFLICT(appointment_id) DO NOTHING').bind(appointmentId).run();
  const session=await db.prepare('SELECT expires_at FROM lesson_qr_sessions WHERE appointment_id=?').bind(appointmentId).first<{expires_at:string}>();
  if(!session)throw Error('Die Erfassung wurde beendet. Bitte QR-Code öffnen.');
  if(session?.expires_at&&session.expires_at<=now)throw Error('Die 15 Minuten sind abgelaufen. Bitte die Erfassung beenden und bei Bedarf neu öffnen.');
  const token=randomSecret();const expiresAt=new Date(action==='print'?Math.max(Date.now()+3*60*60*1000,new Date(a.appointment_date+'T23:59:59Z').getTime()+15*60000):Date.now()+60000).toISOString();
  await db.prepare('DELETE FROM lesson_qr_tokens WHERE expires_at<=?').bind(new Date().toISOString()).run();
  await db.prepare('INSERT INTO lesson_qr_tokens(token_hash,appointment_id,expires_at) VALUES(?,?,?)').bind(await hashSecret(token),appointmentId,expiresAt).run();
  const url=portalOrigin()+'/schueler#unterricht='+token;
  return {url,token,expiresAt,lesson:{title:a.title,date:a.appointment_date,start:a.start_time,end:a.end_time,branch:a.branch},qr:await QRCode.toDataURL(url,{width:600,margin:3,errorCorrectionLevel:'M'})};
 }
 if(action==='stop')await db.batch([db.prepare('DELETE FROM lesson_qr_tokens WHERE appointment_id=?').bind(appointmentId),db.prepare('DELETE FROM lesson_qr_sessions WHERE appointment_id=?').bind(appointmentId)]);
 if(action==='withdraw') {
  if(!studentId)throw Error('Fahrschüler fehlt.');
  const attendanceId=appointmentId+':'+studentId;
  const member=await db.prepare("SELECT id FROM mobile_attendance WHERE id=? AND signed_at='' AND status='durchgeführt'").bind(attendanceId).first();
  if(!member)throw Error('Diese Teilnahme kann hier nicht korrigiert werden.');
  await db.batch([db.prepare('DELETE FROM student_events WHERE appointment_id=?').bind(attendanceId),db.prepare("UPDATE mobile_attendance SET status='versäumt' WHERE id=? AND signed_at=''").bind(attendanceId)]);
 }
 const rows=await db.prepare("SELECT a.student_id AS id,s.first_name AS firstName,s.last_name AS lastName FROM mobile_attendance a JOIN students s ON s.id=a.student_id WHERE a.appointment_id=? AND a.status='durchgeführt' ORDER BY s.last_name,s.first_name").bind(appointmentId).all();
 const session=await db.prepare('SELECT first_scanned_at AS firstScannedAt,expires_at AS expiresAt FROM lesson_qr_sessions WHERE appointment_id=?').bind(appointmentId).first();
 return {participants:rows.results,session};
}
