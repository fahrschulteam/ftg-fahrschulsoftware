import {slotClass,slotDuration,type ExamSlot} from '@/lib/exam-slots';
import {resolvePrice} from '@/lib/pricing';
import { rawDb, getDb } from '@/db';
import { eq, asc } from 'drizzle-orm';
import { examPlans, examPlanCandidates } from '@/db/schema';

export const examToday=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
export function examFailure(error:unknown){const text=String(error)+(error instanceof Error?String(error.cause||''):'');return Response.json({error:text.includes('exam_slot')?'Der Prüfungsplatz ist belegt oder wurde geändert. Bitte aktualisieren.':text.includes('exam_capacity')?'Alle verfügbaren Theorieplätze sind belegt. Bitte aktualisieren.':text.includes('exam_minutes')?'Das Minutenkontingent reicht nicht aus.':text.includes('exam_type_locked')?'Die Prüfungsart kann nach der ersten Zuordnung nicht geändert werden.':text.includes('exam_closed')?'Die Planung ist abgeschlossen oder nicht mehr verfügbar.':text.includes('UNIQUE')?'Dieser Fahrschüler ist bereits gebucht. Bitte aktualisieren.':text.includes('Failed query')?'Die Planung wurde inzwischen geändert. Bitte aktualisieren.':error instanceof Error?error.message:'Prüfungsplanung konnte nicht gespeichert werden.'},{status:409});}
export function examMinute(time:string){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Bitte eine gültige Startzeit angeben.');return Number(time.slice(0,2))*60+Number(time.slice(3));}
export function examTime(minutes:number){if(minutes<0||minutes>=1440)throw Error('Die Prüfungen müssen am selben Tag enden.');return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');}
export const examDuration=slotDuration;
export async function bookExam(planId:string,rawIds:unknown,slotId?:string){
 const ids=Array.from(new Set(Array.isArray(rawIds)?rawIds.filter((id):id is string=>typeof id==='string'&&id.length<=80):[]));
 if(!ids.length||ids.length>100)throw Error('Bitte 1 bis 100 Fahrschüler auswählen.');
 const db=rawDb();const plan=await db.prepare('SELECT * FROM exam_plans WHERE id=?').bind(planId).first<any>();
 if(plan?.exam_type==='theoretisch'&&plan.status!=='abgeschlossen')return bookTheory(plan,ids,{});
 if(!plan||plan.exam_type!=='praktisch'||plan.status==='abgeschlossen')throw Error('Diese Planung ist nicht mehr buchbar.');
 if(JSON.parse(plan.slots||'[]').length)return bookSlots(plan,ids,slotId);
 const statements=[];let skipped=0;
 for(const id of ids){
  const student=await db.prepare('SELECT id,license_class,data,status FROM students WHERE id=?').bind(id).first<any>();
  if(!student||student.status==='archiviert')throw Error('Fahrschüler nicht verfügbar.');
  let classes:string[]=[];try{classes=JSON.parse(student.data||'{}').licenseClasses||[];}catch{}
  if(plan.license_class!=='alle'&&student.license_class!==plan.license_class&&!classes.includes(plan.license_class))throw Error('Die Fahrerlaubnisklasse passt nicht zum Prüfungstermin.');
  if(await db.prepare('SELECT id FROM exam_plan_candidates WHERE plan_id=? AND student_id=?').bind(planId,id).first()){skipped++;continue;}
  const duration=plan.exam_type==='praktisch'?examDuration(plan.license_class==='alle'?student.license_class:plan.license_class):0;
  if(plan.exam_type==='praktisch'&&(!plan.capacity_minutes||!plan.start_time))throw Error('Bitte zuerst das Minutenkontingent und die erste Startzeit speichern.');
  const now=new Date().toISOString(), candidateId=crypto.randomUUID(); const price=await resolvePrice(plan.license_class==='alle'?student.license_class:plan.license_class,'praxispruefung',id,examToday());
  // Each INSERT sees preceding inserts in the same atomic batch. Database triggers enforce the shared quota.
  statements.push(db.prepare(`INSERT INTO exam_plan_candidates(id,plan_id,student_id,license_class,position,start_time,duration_minutes,instructor,vehicle,start_odometer,end_odometer,exam_result,created_at,updated_at)
   SELECT ?,p.id,s.id,CASE WHEN p.license_class='alle' THEN s.license_class ELSE p.license_class END,
   (SELECT COALESCE(MAX(position),0)+1 FROM exam_plan_candidates WHERE plan_id=p.id),
   CASE WHEN p.exam_type='praktisch' THEN COALESCE((SELECT strftime('%H:%M',start_time,'+'||duration_minutes||' minutes') FROM exam_plan_candidates WHERE plan_id=p.id ORDER BY position DESC LIMIT 1),p.start_time) ELSE '' END,
   ?,?,'',0,0,'ausstehend',?,? FROM exam_plans p JOIN students s ON s.id=?
   WHERE p.id=? AND p.status!='abgeschlossen' AND s.status!='archiviert'
   AND p.exam_type='praktisch'`)
   .bind(candidateId,duration,'',now,now,id,planId));
  statements.push(db.prepare(`INSERT INTO service_entries(id,student_id,kind,description,service_date,quantity,unit_price_cents,tax_rate,status,source,note,created_at,updated_at)
   SELECT ?,student_id,'praxispruefung','Vorstellung praktische Prüfung',?,1,?,?,'offen','Prüfungsplanung',?,?,? FROM exam_plan_candidates WHERE id=?`).bind('exam-fee-'+candidateId,examToday(),price.unitPriceCents,price.taxRate,price.note,now,now,candidateId));
 }
 if(!statements.length)return{ok:true,assigned:0,skipped};
 const results=await db.batch(statements);const assigned=results.reduce((n,r,index)=>n+(index%2===0?(r.meta.changes||0):0),0);
 if(!assigned)throw Error('Die Freigabe oder Schülerzuordnung wurde inzwischen geändert. Bitte aktualisieren.');
 return{ok:true,assigned,skipped:ids.length-assigned};
}
// Prüfauftrag vom Landkreis ist zurück, sobald die Prüfauftragsnummer in den Stammdaten steht.
export function examOrderReceived(data:unknown){return Boolean(String((data as Record<string,unknown>)?.applicationNo||'').trim());}

// Theorieprüfung buchen (Büro und Fahrlehrer-App). Die Platzzahl prüft zusätzlich der Datenbank-Trigger.
export async function bookTheory(plan:any,ids:string[],opts:{requireExamOrder?:boolean;bookedBy?:string}){
 const db=rawDb();const statements=[];let skipped=0;const missing:string[]=[];
 if(plan.exam_date<examToday())throw Error('Dieser Prüfungstag liegt in der Vergangenheit.');
 const taken=(await db.prepare('SELECT COUNT(*) AS n FROM exam_plan_candidates WHERE plan_id=?').bind(plan.id).first<{n:number}>())?.n??0;
 for(const id of ids){
  const s=await db.prepare('SELECT id,first_name,last_name,license_class,data,status FROM students WHERE id=?').bind(id).first<any>();
  if(!s||s.status==='archiviert')throw Error('Fahrschüler nicht verfügbar.');
  let data:Record<string,unknown>={};try{data=JSON.parse(s.data||'{}')}catch{}
  if(opts.requireExamOrder&&!examOrderReceived(data)){missing.push(`${s.first_name} ${s.last_name}`);continue;}
  if(await db.prepare('SELECT id FROM exam_plan_candidates WHERE plan_id=? AND student_id=?').bind(plan.id,id).first()){skipped++;continue;}
  const licenseClass=plan.license_class==='alle'?s.license_class:plan.license_class;
  const now=new Date().toISOString(),candidateId=crypto.randomUUID();const price=await resolvePrice(licenseClass,'theoriepruefung',id,examToday());
  statements.push(db.prepare(`INSERT INTO exam_plan_candidates(id,plan_id,student_id,license_class,position,start_time,duration_minutes,instructor,vehicle,start_odometer,end_odometer,exam_result,created_at,updated_at)
   VALUES (?,?,?,?,(SELECT COALESCE(MAX(position),0)+1 FROM exam_plan_candidates WHERE plan_id=?),?,0,?,'',0,0,'ausstehend',?,?)`).bind(candidateId,plan.id,id,licenseClass,plan.id,plan.start_time||'',opts.bookedBy||'',now,now));
  statements.push(db.prepare(`INSERT INTO service_entries(id,student_id,kind,description,service_date,quantity,unit_price_cents,tax_rate,status,source,note,created_at,updated_at)
   VALUES (?,?,'theoriepruefung','Vorstellung Theorieprüfung',?,1,?,?,'offen','Prüfungsplanung',?,?,?)`).bind('exam-fee-'+candidateId,id,examToday(),price.unitPriceCents,price.taxRate,price.note,now,now));
 }
 if(missing.length)throw Error(`Prüfauftrag fehlt noch bei: ${missing.join(', ')}. Eintragen geht erst, wenn der Antrag vom Landkreis zurück ist (Prüfauftragsnummer in den Stammdaten).`);
 if(taken+statements.length/2>plan.capacity)throw Error(`Nicht genug freie Plätze: noch ${Math.max(0,plan.capacity-taken)} frei.`);
 if(!statements.length)return{ok:true,assigned:0,skipped};
 await db.batch(statements);
 return{ok:true,assigned:statements.length/2,skipped};
}

export async function driverExamPlans(driver:{id:string;name:string}){
 const db=rawDb();const plans=(await db.prepare(`SELECT p.id,p.exam_type AS examType,p.title,p.exam_date AS examDate,p.start_time AS startTime,p.location,p.license_class AS licenseClass,p.capacity,p.capacity_minutes AS capacityMinutes,p.status,p.published,p.slots,
 (SELECT COUNT(*) FROM exam_plan_candidates c WHERE c.plan_id=p.id) AS occupied,
 (SELECT COALESCE(SUM(duration_minutes),0) FROM exam_plan_candidates c WHERE c.plan_id=p.id) AS usedMinutes
 FROM exam_plans p WHERE p.exam_type IN ('praktisch','theoretisch') AND p.status!='abgeschlossen' AND p.exam_date>=? ORDER BY p.exam_date,p.start_time`).bind(examToday()).all()).results; /* Fahrlehrer sehen alle kommenden Prüfungstage, auch vor der Freigabe */
 const candidates=(await db.prepare(`SELECT c.id,c.plan_id AS planId,c.slot_id AS slotId,c.student_id AS studentId,c.license_class AS licenseClass,c.position,c.start_time AS startTime,c.duration_minutes AS durationMinutes,c.instructor,c.vehicle,c.exam_result AS examResult,
 CASE WHEN c.instructor=? OR EXISTS(SELECT 1 FROM student_instructors si WHERE si.staff_id=? AND si.student_id=c.student_id) THEN s.last_name||', '||s.first_name ELSE '' END AS studentName,
 CASE WHEN c.instructor=? THEN 1 ELSE 0 END AS ownInstructor
 FROM exam_plan_candidates c JOIN exam_plans p ON p.id=c.plan_id JOIN students s ON s.id=c.student_id
 WHERE p.exam_type IN ('praktisch','theoretisch') AND p.status!='abgeschlossen' AND p.exam_date>=? AND (p.exam_type='praktisch' OR c.instructor=? OR EXISTS(SELECT 1 FROM student_instructors si WHERE si.staff_id=? AND si.student_id=c.student_id))
 ORDER BY c.plan_id,c.position`).bind(driver.name,driver.id,driver.name,examToday(),driver.name,driver.id).all()).results;
 // „mine“: Anzahl Prüfungen dieses Fahrlehrers am Tag (eingetragener Fahrlehrer oder am freien Platz vorgesehen)
 return{plans:plans.map((p:any)=>{let slots:Array<{id:string;instructor?:string}>=[];try{slots=JSON.parse(p.slots||'[]')}catch{}
  const own=candidates.filter((c:any)=>c.planId===p.id);const bySlot=new Map(own.filter((c:any)=>c.slotId).map((c:any)=>[c.slotId,c]));
  const mine=p.exam_type==='theoretisch'||p.examType==='theoretisch'?own.length:slots.filter(s=>{const c:any=bySlot.get(s.id);return c?c.instructor===driver.name:(s.instructor||'')===driver.name;}).length+own.filter((c:any)=>(!c.slotId||!slots.some(s=>s.id===c.slotId))&&c.instructor===driver.name).length;
  return {...p,slots:slots.map(s=>({...s,mine:(s.instructor||'')===driver.name})),mine};}),candidates};
}
export async function scheduleExam(planId:string,order:unknown){
 const db=getDb();const [plan]=await db.select().from(examPlans).where(eq(examPlans.id,planId));if(!plan||plan.examType!=='praktisch')throw Error('Praktische Prüfungsplanung nicht gefunden.');
 if(JSON.parse(plan.slots||'[]').length)throw Error('Die Zeitfolge wird unter Prüfungsplätze automatisch berechnet.');
 const rows=await db.select().from(examPlanCandidates).where(eq(examPlanCandidates.planId,planId)).orderBy(asc(examPlanCandidates.position));
 if(rows.some(r=>r.appointmentId))throw Error('Übernommene Termine bitte im Verwaltungskalender bearbeiten.');
 const ids=Array.isArray(order)?order:rows.map(r=>r.id);if(ids.length!==rows.length||new Set(ids).size!==rows.length||ids.some(id=>!rows.some(r=>r.id===id)))throw Error('Die Kandidatenliste wurde geändert. Bitte aktualisieren.');
 let time=examMinute(plan.startTime);const total=rows.reduce((n,r)=>n+r.durationMinutes,0);if(!plan.capacityMinutes||total>plan.capacityMinutes)throw Error('Das Minutenkontingent reicht nicht aus.');examTime(time+total);
 const statements=ids.map((id,index)=>{const row=rows.find(r=>r.id===id)!;const start=examTime(time);time+=row.durationMinutes;return rawDb().prepare('UPDATE exam_plan_candidates SET position=?,start_time=?,updated_at=? WHERE id=? AND plan_id=? AND appointment_id IS NULL').bind(index+1,start,new Date().toISOString(),id,planId);});
 if(statements.length)await rawDb().batch(statements);return{ok:true};
}

export function validateExamList(plan:{startTime:string;capacityMinutes:number},rows:Array<{startTime:string;durationMinutes:number;instructor:string;vehicle:string}>){
 const first=examMinute(plan.startTime);if(!plan.capacityMinutes)throw Error('Bitte das Minutenkontingent festlegen.');
 const sorted=[...rows].sort((a,b)=>a.startTime.localeCompare(b.startTime));let previousEnd=first;
 for(const row of sorted){const start=examMinute(row.startTime);if(!row.instructor)throw Error('Bitte für jede praktische Prüfung einen Fahrlehrer festlegen.');if(!row.durationMinutes||start<previousEnd||start+row.durationMinutes>first+plan.capacityMinutes)throw Error('Die Prüfungszeiten überschneiden sich oder liegen außerhalb des Minutenkontingents.');previousEnd=start+row.durationMinutes;}
}

async function bookSlots(plan:any,ids:string[],requested?:string){
 const db=rawDb(),slots=JSON.parse(plan.slots) as ExamSlot[];
 if(requested&&ids.length!==1)throw Error('Für einen bestimmten Platz bitte genau einen Schüler auswählen.');
 const occupied=(await db.prepare('SELECT slot_id,student_id FROM exam_plan_candidates WHERE plan_id=?').bind(plan.id).all()).results as Array<{slot_id:string;student_id:string}>;
 const used=new Set(occupied.map(c=>c.slot_id)),writes=[];let skipped=0;
 for(const id of ids){
  if(occupied.some(c=>c.student_id===id)){skipped++;continue;}
  const student=await db.prepare('SELECT * FROM students WHERE id=?').bind(id).first<any>();if(!student||student.status==='archiviert')throw Error('Fahrschüler nicht verfügbar.');
  let classes:string[]=[student.license_class];try{const saved=JSON.parse(student.data||'{}').licenseClasses;if(Array.isArray(saved))classes.push(...saved);}catch{}
  const slot=slots.find(s=>!used.has(s.id)&&(!requested||s.id===requested)&&classes.includes(slotClass(s.licenseClass)));
  if(!slot)throw Error('Kein freier Prüfungsplatz mit passender Klasse verfügbar.');used.add(slot.id);
  const candidateId=crypto.randomUUID(),now=new Date().toISOString(),price=await resolvePrice(slotClass(slot.licenseClass),'praxispruefung',id,examToday());
  writes.push(db.prepare(`INSERT INTO exam_plan_candidates(id,plan_id,slot_id,student_id,license_class,position,start_time,duration_minutes,instructor,vehicle,exam_result,created_at,updated_at) SELECT ?,id,?,?,?,?,?,?,COALESCE(NULLIF(?,''),(SELECT st.first_name||' '||st.last_name FROM student_instructors si JOIN staff_members st ON st.id=si.staff_id WHERE si.student_id=? AND st.status='aktiv' AND st.role='Fahrlehrer' ORDER BY si.is_primary DESC,si.created_at LIMIT 1),(SELECT a.instructor FROM appointments a WHERE a.student_id=? AND a.type='fahrstunde' AND a.status!='abgesagt' AND a.instructor!='' ORDER BY a.appointment_date DESC,a.start_time DESC LIMIT 1),''),'','ausstehend',?,? FROM exam_plans WHERE id=? AND status!='abgeschlossen'`).bind(candidateId,slot.id,id,slotClass(slot.licenseClass),slots.indexOf(slot)+1,slot.startTime,slot.durationMinutes,slot.instructor||'',id,id,now,now,plan.id)); /* Fahrlehrer: am Platz vorgegeben, sonst zugeordneter Fahrlehrer, sonst Fahrlehrer der letzten Fahrstunde */
  writes.push(db.prepare(`INSERT INTO service_entries(id,student_id,kind,description,service_date,quantity,unit_price_cents,tax_rate,status,source,note,created_at,updated_at) SELECT ?,student_id,'praxispruefung','Vorstellung praktische Prüfung',?,1,?,?,'offen','Prüfungsplanung',?,?,? FROM exam_plan_candidates WHERE id=?`).bind('exam-fee-'+candidateId,examToday(),price.unitPriceCents,price.taxRate,price.note,now,now,candidateId));
 }
 let assigned=0;if(writes.length){const results=await db.batch(writes);assigned=results.reduce((n,r,i)=>n+(i%2===0?(r.meta.changes||0):0),0);if(!assigned)throw Error('Die Planung wurde inzwischen geschlossen.');}return{ok:true,assigned,skipped};
}
