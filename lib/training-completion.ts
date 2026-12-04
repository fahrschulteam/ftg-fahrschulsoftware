import {and,eq} from 'drizzle-orm';
import {getDb} from '@/db';
import {students,studentEvents,appointments,legacyTrainings,legacySnapshots} from '@/db/schema';
import {studentClasses,eventClass,type ClassEvent,type ClassStudent} from './class-training';
import {exportStudentFields} from './full-export';
import {legacyEvents} from './legacy-events';

export function completedClassData(student:ClassStudent,events:ClassEvent[]) {
 const previous=(student.data.classTraining||{}) as Record<string,Record<string,string>>;
 const next={...previous};
 for(const c of studentClasses(student)) {
  const old=previous[c]||{};
  const passed=events.filter(e=>e.kind==='pruefung_praxis'&&e.result==='bestanden'&&eventClass(e,student)===c).sort((a,b)=>a.eventDate.localeCompare(b.eventDate))[0];
  if(passed) next[c]={...old,...(old.trainingEndSource!=='exam'?{manualTrainingEnd:old.trainingEnd||'',manualCompleted:old.completed||''}:{}),trainingEnd:passed.eventDate,completed:'yes',trainingEndSource:'exam'};
  else if(old.trainingEndSource==='exam') {
   const {trainingEndSource,manualTrainingEnd,manualCompleted,...rest}=old;
   next[c]={...rest,trainingEnd:manualTrainingEnd||'',completed:manualCompleted||''};
  }
 }
 return next;
}
export async function syncTrainingCompletion(id:string) {
 const db=getDb();const [student]=await db.select().from(students).where(eq(students.id,id));if(!student)return;
 const data=JSON.parse(student.data||'{}');
 const patch:Record<string,unknown>={};
 if(data.legacySourceId&&!data.exportFieldsMappedVersion) {
  const [snapshot]=await db.select().from(legacySnapshots).where(and(eq(legacySnapshots.kind,'student'),eq(legacySnapshots.sourceKey,String(data.legacySourceId))));
  if(snapshot) {Object.assign(patch,exportStudentFields(JSON.parse(snapshot.payload),data),{exportFieldsMappedVersion:1});Object.assign(data,patch);}
 }

 const rows=await db.select({event:studentEvents,licenseClass:appointments.licenseClass}).from(studentEvents).leftJoin(appointments,eq(studentEvents.appointmentId,appointments.id)).where(and(eq(studentEvents.studentId,id),eq(studentEvents.kind,'pruefung_praxis')));
 const legacy=await db.select().from(legacyTrainings).where(eq(legacyTrainings.studentId,id));
 const classTraining=completedClassData({licenseClass:student.licenseClass,data},[...rows.map(r=>({...r.event,licenseClass:r.licenseClass||''})),...legacyEvents(legacy)]);
 if(JSON.stringify(classTraining)!==JSON.stringify(data.classTraining||{})) patch.classTraining=classTraining;
 if(Object.keys(patch).length) {
  const {sql}=await import('drizzle-orm');
  await db.update(students).set({data:sql`json_patch(${students.data}, json(${JSON.stringify(patch)}))`,updatedAt:new Date().toISOString()}).where(eq(students.id,id));
 }
}
