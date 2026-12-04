import { instructorLogbook } from './logbook-policy';
import { getDb, rawDb } from '@/db';
import { appointments, students, logbookDays, vehicleTrips, logbookCorrections, logbookCheckpoints } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import { contractStart } from './price-change';
import { resolvePrice } from './pricing';
import { serviceCategory, serviceQuantity } from './student-record';

// The appointment, training record, charge and vehicle record commit together.
export async function completeCalendarAppointment(a: typeof appointments.$inferSelect, expectedUpdatedAt: string, signature?:{attendanceId:string;studentSignature:string;snapshot:string;signedAt?:string}) {
  const policy = await instructorLogbook(a.instructor);
  if (!policy.enabled) a = {...a,startOdometer:0,endOdometer:0};
  const db=rawDb(), now=new Date().toISOString();
  const logbookStatements = [];
  if(policy.enabled && a.vehicle) {
    if(!Number.isSafeInteger(a.startOdometer)||!Number.isSafeInteger(a.endOdometer)||a.startOdometer<0||a.endOdometer<a.startOdometer) throw Error('Fahrtenbuch: Bitte gültige tatsächliche Kilometerstände eintragen.');
    const [day]=await getDb().select().from(logbookDays).where(and(eq(logbookDays.staffId,policy.staffId),eq(logbookDays.vehicle,a.vehicle),eq(logbookDays.tripDate,a.appointmentDate))).limit(1);
    if(!day || day.closedAt) throw Error('Fahrtenbuch: Bitte zuerst den Tagesbeginn für dieses Fahrzeug erfassen. Ein abgeschlossener Tag kann nicht automatisch ergänzt werden.');
    const points=await getDb().select().from(logbookCheckpoints).where(eq(logbookCheckpoints.dayId,day.id));
    const lastPause=points.filter(p=>p.type==='pause_start'||p.type==='pause_end').sort((x,y)=>x.recordedAt.localeCompare(y.recordedAt)).at(-1);
    if(lastPause?.type==='pause_start') throw Error('Fahrtenbuch: Bitte vor der Fahrstunde die Pause beenden.');
    const existing=await getDb().select().from(vehicleTrips).where(and(eq(vehicleTrips.vehicle,a.vehicle),eq(vehicleTrips.tripDate,a.appointmentDate)));
    const corrections=await getDb().select({c:logbookCorrections}).from(logbookCorrections).innerJoin(vehicleTrips,eq(logbookCorrections.tripId,vehicleTrips.id)).where(and(eq(vehicleTrips.vehicle,a.vehicle),eq(vehicleTrips.tripDate,a.appointmentDate)));
    const {effectiveTrips}=await import('./logbook-check');
    if(effectiveTrips(existing,corrections.map(r=>r.c)).some(t=>t.startOdometer<a.endOdometer&&t.endOdometer>a.startOdometer))throw Error('Fahrtenbuch: Diese Kilometer überschneiden sich mit einer bereits erfassten Fahrt.');
    logbookStatements.push(db.prepare("SELECT CASE WHEN EXISTS(SELECT 1 FROM app_settings WHERE key=? AND json_extract(value,'$.logbookEnabled')=1) AND EXISTS(SELECT 1 FROM logbook_days WHERE id=? AND closed_at='') AND (SELECT count(*) FROM vehicle_trips WHERE vehicle=? AND trip_date=?)=? AND (SELECT count(*) FROM logbook_checkpoints WHERE day_id=?)=? AND (SELECT count(*) FROM logbook_corrections c JOIN vehicle_trips t ON c.trip_id=t.id WHERE t.vehicle=? AND t.trip_date=?)=? THEN 1 ELSE json('logbook_conflict') END").bind(`mobile:${policy.staffId}`,day.id,a.vehicle,a.appointmentDate,existing.length,day.id,points.length,a.vehicle,a.appointmentDate,corrections.length));
  }

  const fields={type:a.type,title:a.title,student_id:a.studentId,appointment_date:a.appointmentDate,start_time:a.startTime,end_time:a.endTime,instructor:a.instructor,vehicle:a.vehicle,branch:a.branch,status:'durchgeführt',lesson_kind:a.lessonKind,license_class:a.licenseClass,theory_kind:a.theoryKind,course_part:a.coursePart,exam_kind:a.examKind,exam_result:a.examResult,start_odometer:a.startOdometer,end_odometer:a.endOdometer,note:a.note,pickup_type:a.pickupType,pickup_address:a.pickupAddress,updated_at:now};
  const batch=[db.prepare(`UPDATE appointments SET ${Object.keys(fields).map(k=>k+'=?').join(',')} WHERE id=? AND updated_at=? AND status<>'durchgeführt' AND NOT EXISTS(SELECT 1 FROM service_entries WHERE appointment_id=? AND status<>'offen')`).bind(...Object.values(fields),a.id,expectedUpdatedAt,a.id)];
  batch.push(db.prepare('UPDATE appointments SET status=NULL WHERE id=? AND changes()<>1').bind(a.id));
  batch.push(...logbookStatements);
  if(a.type==='fahrstunde') {
    if(!a.studentId)throw Error('Fahrschüler fehlt');
    const [student] = await getDb().select({data:students.data}).from(students).where(eq(students.id,a.studentId)).limit(1);
    const signed = student && contractStart(JSON.parse(student.data || '{}'));
    if (!signed || signed > a.appointmentDate) throw Error('Ausbildungsvertrag fehlt: Das Unterschriftsdatum muss vor der Fahrstunde erfasst sein.');
    const duration=Number(a.endTime.slice(0,2))*60+Number(a.endTime.slice(3))-Number(a.startTime.slice(0,2))*60-Number(a.startTime.slice(3));
    const price=await resolvePrice(a.licenseClass,serviceCategory(a.lessonKind)||'uebungsfahrt',a.studentId,a.appointmentDate,a.vehicle);
    const description=({uebungsfahrt:'Übungsfahrt',grundfahraufgabe:'Grundfahraufgaben',ueberland:'Überlandfahrt',autobahn:'Autobahnfahrt',dunkelheit:'Nachtfahrt',unterweisung:'Unterweisung',pruefungsfahrt:'Prüfungsfahrt',testfahrt:'Testfahrt',perfektionsfahrt:'Perfektionsfahrt',b197_schaltung:'B197 Schaltstunde',b197_test:'B197 Kompetenzfeststellung'} as Record<string,string>)[a.lessonKind]||a.lessonKind;
    const eventId='calendar:'+a.id;
    batch.push(db.prepare('INSERT INTO student_events(id,student_id,appointment_id,kind,event_date,quantity,duration_minutes,topic,instructor,vehicle,start_odometer,end_odometer,note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(appointment_id) DO UPDATE SET kind=excluded.kind,event_date=excluded.event_date,quantity=excluded.quantity,duration_minutes=excluded.duration_minutes,topic=excluded.topic,instructor=excluded.instructor,vehicle=excluded.vehicle,start_odometer=excluded.start_odometer,end_odometer=excluded.end_odometer,note=excluded.note').bind(eventId,a.studentId,a.id,a.lessonKind,a.appointmentDate,duration/45,duration,description,a.instructor,a.vehicle,a.startOdometer,a.endOdometer,a.note));
    batch.push(db.prepare("UPDATE students SET data=json_set(CASE WHEN json_valid(data) THEN data ELSE '{}' END,'$.eventClasses.'||json_quote((SELECT id FROM student_events WHERE appointment_id=?)),?),updated_at=? WHERE id=?").bind(a.id,a.licenseClass,now,a.studentId));
    batch.push(db.prepare("INSERT INTO service_entries(id,student_id,appointment_id,kind,description,service_date,quantity,unit_price_cents,tax_rate,status,source,note) VALUES(?,?,?,?,?,?,?,?,?,'offen','Fahrstunde',?) ON CONFLICT(appointment_id) DO UPDATE SET kind=excluded.kind,description=excluded.description,service_date=excluded.service_date,quantity=excluded.quantity,unit_price_cents=excluded.unit_price_cents,tax_rate=excluded.tax_rate,note=excluded.note WHERE service_entries.status='offen'").bind('calendar:'+a.id,a.studentId,a.id,a.lessonKind,description+' · '+duration+' Minuten',a.appointmentDate,serviceQuantity({kind:a.lessonKind,quantity:duration/45,durationMinutes:duration}),price.unitPriceCents,price.taxRate,price.note));
  }
  if(policy.enabled && a.vehicle && a.endOdometer>=a.startOdometer && a.endOdometer>=0) {
    batch.push(db.prepare("INSERT INTO vehicle_trips(id,appointment_id,vehicle,driver,staff_id,trip_date,start_time,end_time,start_odometer,end_odometer,category,purpose,source,note,locked_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(appointment_id) DO NOTHING").bind('calendar:'+a.id,a.id,a.vehicle,a.instructor,policy.staffId,a.appointmentDate,a.startTime,a.endTime,a.startOdometer,a.endOdometer,a.type==='fahrstunde'?'lehrfahrt':'dienstfahrt',a.type==='fahrstunde'?'Lehrfahrt':a.title,'Kalender',a.note,now,now));
    batch.push(db.prepare('UPDATE vehicles SET odometer=?,updated_at=? WHERE plate=? AND odometer<?').bind(a.endOdometer,now,a.vehicle,a.endOdometer));
  }
  if(signature){
    batch.push(db.prepare("UPDATE mobile_attendance SET status='durchgeführt',student_signature=?,instructor_signature='',signed_at=?,snapshot=? WHERE id=? AND signed_at='' AND status='geplant'").bind(signature.studentSignature,signature.signedAt||now,signature.snapshot,signature.attendanceId));
    batch.push(db.prepare('UPDATE appointments SET status=NULL WHERE id=? AND changes()<>1').bind(a.id));
  }
  await db.batch(batch);
}
