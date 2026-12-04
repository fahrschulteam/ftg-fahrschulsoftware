import {calendarConflict} from "@/lib/calendar-conflict";
import {rawDb} from '@/db';
import {env} from 'cloudflare:workers';
import {isOfficeIdentity} from '@/lib/access-policy';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
 if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||''))return Response.json({error:'Bitte in der Verwaltung anmelden.'},{status:401,headers:{'Cache-Control':'no-store'}});
 try {
  const {id}=await params;
  const participants=await rawDb().prepare(`SELECT a.student_id AS studentId,s.first_name AS firstName,s.last_name AS lastName,s.student_no AS studentNo,
    EXISTS(SELECT 1 FROM student_events e WHERE e.appointment_id=a.id AND e.student_id=a.student_id) AS booked
    FROM mobile_attendance a LEFT JOIN students s ON s.id=a.student_id
    WHERE a.appointment_id=? AND a.status='durchgeführt'
    ORDER BY s.last_name COLLATE NOCASE,s.first_name COLLATE NOCASE,a.student_id`).bind(id).all();
  return Response.json({participants:participants.results},{headers:{'Cache-Control':'private, no-store'}});
 }catch{return Response.json({error:'Teilnehmerliste konnte nicht geladen werden.'},{status:500});}
}
export async function POST(request:Request,{params}:{params:Promise<{id:string}>},qr?:{tokenHash:string}) {
 try {
  const {id}=await params,body=await request.json() as {studentIds?:unknown};
  const ids=[...new Set(Array.isArray(body.studentIds)?body.studentIds.filter((v):v is string=>typeof v==='string'&&v.length>0&&v.length<100):[])];
  if(!ids.length||ids.length>100)return Response.json({error:'Bitte 1 bis 100 Teilnehmer auswählen.'},{status:400});
  const db=rawDb();
  const a=await db.prepare('SELECT * FROM appointments WHERE id=?').bind(id).first<Record<string,string>>();
  if(!a||!['theorie','kurs'].includes(a.type)||!['geplant','bestätigt','durchgeführt'].includes(a.status))return Response.json({error:'Dieser Unterricht kann nicht abgeschlossen werden.'},{status:409});
  const valid=await db.prepare("SELECT COUNT(*) AS n FROM students WHERE id IN (SELECT value FROM json_each(?)) AND status<>'archiviert'").bind(JSON.stringify(ids)).first<{n:number}>();
  if(valid?.n!==ids.length)return Response.json({error:'Teilnehmer fehlen oder sind archiviert.'},{status:400});
  const minutes=(v:string)=>Number(v.slice(0,2))*60+Number(v.slice(3,5));
  const duration=minutes(a.end_time)-minutes(a.start_time);
  if(!Number.isFinite(duration)||duration<=0)return Response.json({error:'Bitte zuerst die Unterrichtszeit vervollständigen.'},{status:400});
  const collision=await calendarConflict({id,appointmentDate:a.appointment_date,startTime:a.start_time,endTime:a.end_time,instructor:a.instructor,vehicle:a.vehicle,studentId:a.student_id,status:a.status},ids);if(collision)return Response.json({error:collision},{status:409});
  const locked=await db.prepare("SELECT student_id FROM mobile_attendance WHERE appointment_id=? AND (status<>'geplant' OR signed_at<>'') AND student_id IN (SELECT value FROM json_each(?)) AND status<>'durchgeführt'").bind(id,JSON.stringify(ids)).first();
  if(locked)return Response.json({error:'Eine dokumentierte Fehlzeit kann nicht in eine Teilnahme umgewandelt werden.'},{status:409});
  const now=new Date().toISOString(),kind=a.type==='theorie'?(a.theory_kind==='spezialstoff'?'theorie_zusatzstoff':'theorie_grundstoff'):(a.course_part==='praxis'?'gruppenfahrt':'kurs');
  const batch=qr ? [
   db.prepare("UPDATE lesson_qr_sessions SET first_scanned_at=CASE WHEN first_scanned_at='' THEN ? ELSE first_scanned_at END,expires_at=CASE WHEN expires_at='' THEN ? ELSE expires_at END WHERE appointment_id=? AND (expires_at='' OR expires_at>?) AND EXISTS(SELECT 1 FROM lesson_qr_tokens WHERE token_hash=? AND appointment_id=? AND expires_at>?)").bind(now,new Date(Date.now()+15*60000).toISOString(),id,now,qr.tokenHash,id,now),
   db.prepare("UPDATE appointments SET status=NULL WHERE id=? AND changes()<>1").bind(id),
   db.prepare("UPDATE appointments SET status='durchgeführt',updated_at=? WHERE id=? AND status IN ('geplant','bestätigt','durchgeführt') AND appointment_date=? AND start_time=? AND end_time=? AND title=? AND instructor=?").bind(now,id,a.appointment_date,a.start_time,a.end_time,a.title,a.instructor)
  ] : [db.prepare("UPDATE appointments SET status='durchgeführt',updated_at=? WHERE id=? AND updated_at=? AND status=?").bind(now,id,a.updated_at,a.status)];
  // The guard aborts the entire batch if a concurrent edit changed the lesson.
  batch.push(db.prepare("UPDATE appointments SET status=NULL WHERE id=? AND changes()<>1").bind(id));
  for(const studentId of ids){
   const attendanceId=id+':'+studentId;
   batch.push(db.prepare("INSERT INTO mobile_attendance(id,appointment_id,student_id,status) VALUES(?,?,?,'durchgeführt') ON CONFLICT(appointment_id,student_id) DO UPDATE SET status='durchgeführt' WHERE mobile_attendance.status='geplant' AND mobile_attendance.signed_at=''").bind(attendanceId,id,studentId));
   batch.push(db.prepare("INSERT INTO student_events(id,student_id,appointment_id,kind,event_date,quantity,duration_minutes,topic,instructor,vehicle,note) SELECT ?,?,?, ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM mobile_attendance WHERE id=? AND status='durchgeführt') ON CONFLICT(appointment_id) DO NOTHING").bind('attendance:'+attendanceId,studentId,attendanceId,kind,a.appointment_date,kind === "gruppenfahrt" ? duration / 45 : Math.max(1,Math.round(duration/(a.type==='theorie'?90:45))),duration,a.title,a.instructor,a.vehicle,a.note,attendanceId));
   batch.push(db.prepare("UPDATE students SET data=json_set(CASE WHEN json_valid(data) THEN data ELSE '{}' END,?,?),updated_at=? WHERE id=?").bind('$.eventClasses."attendance:'+attendanceId+'"',a.type==='theorie'&&a.theory_kind!=='spezialstoff'?'gemeinsam':a.license_class,now,studentId));
  }
  await db.batch(batch);
  return Response.json({ok:true});
 }catch{return Response.json({error:'Teilnahmen konnten nicht gespeichert werden. Bitte den Termin aktualisieren und erneut versuchen.'},{status:409});}
}
