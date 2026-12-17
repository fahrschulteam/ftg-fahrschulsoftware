import {rawDb} from '@/db';
import {vehicleConflict} from '@/lib/vehicle-calendar';
export async function calendarConflict(a:{id?:string;appointmentDate:string;startTime:string;endTime:string;instructor?:string;vehicle?:string;studentId?:string|null;status?:string},studentIds:string[]=[]){
 if(a.status==='abgesagt'||!a.startTime||!a.endTime)return '';
 const db=rawDb();
 const own= a.id ? await db.prepare("SELECT student_id FROM mobile_attendance WHERE appointment_id=? AND status<>'versäumt'").bind(a.id).all<{student_id:string}>():{results:[]};
 const ids=[...new Set([...studentIds,...own.results.map(r=>r.student_id),...(a.studentId?[a.studentId]:[])])];
 const row=await db.prepare(`SELECT b.*,s.first_name,s.last_name FROM appointments b LEFT JOIN students s ON s.id=b.student_id
 WHERE b.id<>? AND b.appointment_date=? AND b.status<>'abgesagt' AND b.start_time<? AND b.end_time>? AND
 ((?<>' ' AND ?<>'' AND b.instructor=?) OR (?<>'' AND b.vehicle=?) OR b.student_id IN(SELECT value FROM json_each(?)) OR EXISTS(SELECT 1 FROM mobile_attendance m WHERE m.appointment_id=b.id AND m.status<>'versäumt' AND m.student_id IN(SELECT value FROM json_each(?)))) LIMIT 1`)
 .bind(a.id||'',a.appointmentDate,a.endTime,a.startTime,a.instructor||'',a.instructor||'',a.instructor||'',a.vehicle||'',a.vehicle||'',JSON.stringify(ids),JSON.stringify(ids)).first<Record<string,string>>();
 if(!row)return await vehicleCalendarConflict(a);
 const who=a.instructor&&row.instructor===a.instructor?'Fahrlehrer '+a.instructor:a.vehicle&&row.vehicle===a.vehicle?'Fahrzeug '+a.vehicle:'Ein ausgewählter Fahrschüler';
 return `Kollision: ${who} ist am ${a.appointmentDate} von ${row.start_time} bis ${row.end_time} bereits für „${row.title||row.type}“ eingeplant.`;
}

// Fahrzeugkalender: Sperrzeiten und Fahrzeugbuchungen anderer Fahrlehrer blockieren Termine mit diesem Fahrzeug.
async function vehicleCalendarConflict(a:{appointmentDate:string;startTime:string;endTime:string;instructor?:string;vehicle?:string}){
 if(!a.vehicle)return '';
 try{
  const v=await rawDb().prepare('SELECT id FROM vehicles WHERE plate=?').bind(a.vehicle).first<{id:string}>();
  if(!v)return '';
  const msg=await vehicleConflict({vehicleId:v.id,date:a.appointmentDate,startTime:a.startTime,endTime:a.endTime,staffName:a.instructor||''});
  return msg?`Kollision: ${msg}`:'';
 }catch{return '';}
}
