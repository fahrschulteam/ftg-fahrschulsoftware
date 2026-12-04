import type {DiagramPosition,DiagramMaterial} from './diagram-material';
import {getExamLanguage} from './exam-languages';
import { eq } from 'drizzle-orm';
import { getDb, rawDb } from '@/db';
import { students } from '@/db/schema';
import { studentClasses } from './class-training';
import { diagramKeys, profilesForClasses, type DiagramProfile } from './diagram-catalog';

export type DiagramEvent = {id:string;profile:DiagramProfile;itemKey:string;action:string;delta:number;beforeValue:string;afterValue:string;actor:string;createdAt:string};
export type DiagramData = {student:{id:string;name:string;studentNo:string;classes:string[];reportLanguage:string;firstName:string;lastName:string;email:string;phone:string};profiles:DiagramProfile[];counts:Partial<Record<DiagramProfile,Record<string,number>>>;notes:Partial<Record<DiagramProfile,{note:string;revision:number}>>;positions:DiagramPosition[];materials:Record<string,DiagramMaterial>;events:DiagramEvent[];historyCursor:{createdAt:string;id:string}|null};
export class DiagramError extends Error { constructor(message:string,public status=400){super(message);} }
async function studentContext(id:string) {
  const [row]=await getDb().select().from(students).where(eq(students.id,id)).limit(1);
  if(!row)throw new DiagramError('Fahrschüler wurde nicht gefunden.',404);
  const studentData=JSON.parse(row.data||'{}');
  const classes=studentClasses({licenseClass:row.licenseClass,data:studentData});
  return {student:{id,firstName:row.firstName,lastName:row.lastName,email:row.email,phone:row.phone,name:`${row.firstName} ${row.lastName}`,studentNo:row.studentNo,classes,reportLanguage:getExamLanguage(studentData.examLanguage)?.code||'de'},profiles:profilesForClasses(classes)};
}
export async function readDiagram(id:string,before?:{createdAt:string;id:string}):Promise<DiagramData> {
  const context=await studentContext(id),db=rawDb();
  const [counters,notes,history,positions,materials]=await Promise.all([
    db.prepare('SELECT profile,item_key,count FROM training_diagram_counters WHERE student_id=?').bind(id).all<{profile:DiagramProfile;item_key:string;count:number}>(),
    db.prepare('SELECT profile,note,revision FROM training_diagram_notes WHERE student_id=?').bind(id).all<{profile:DiagramProfile;note:string;revision:number}>(),
    (before?db.prepare('SELECT id,profile,item_key AS itemKey,action,delta,before_value AS beforeValue,after_value AS afterValue,actor,created_at AS createdAt FROM training_diagram_events WHERE student_id=? AND (created_at<? OR (created_at=? AND id<?)) ORDER BY created_at DESC,id DESC LIMIT 51').bind(id,before.createdAt,before.createdAt,before.id):db.prepare('SELECT id,profile,item_key AS itemKey,action,delta,before_value AS beforeValue,after_value AS afterValue,actor,created_at AS createdAt FROM training_diagram_events WHERE student_id=? ORDER BY created_at DESC,id DESC LIMIT 51').bind(id)).all<DiagramEvent>(),
    db.prepare('SELECT id,profile,section_id AS sectionId,label,archived FROM diagram_positions ORDER BY created_at,id').all<DiagramPosition>(),
    db.prepare('SELECT key,info,images,locations,videos,revision FROM diagram_materials').all<{key:string;info:string;images:string;locations:string;videos:string;revision:number}>()
  ]);
  const counts:DiagramData['counts']={},noteRows:DiagramData['notes']={};
  for(const row of counters.results)(counts[row.profile]??={})[row.item_key]=row.count;
  for(const row of notes.results)noteRows[row.profile]={note:row.note,revision:row.revision};
  const events=history.results.slice(0,50),last=events.at(-1);
  const materialRows=Object.fromEntries(materials.results.map(m=>[m.key,{...m,images:JSON.parse(m.images),locations:JSON.parse(m.locations),videos:JSON.parse(m.videos)}]));
  return {...context,positions:positions.results,materials:materialRows,counts,notes:noteRows,events,historyCursor:history.results.length>50&&last?{createdAt:last.createdAt,id:last.id}:null};
}
export async function writeDiagram(studentId:string,body:Record<string,unknown>,actor:{name:string;staffId?:string;capturedAt?:string}) {
  const context=await studentContext(studentId),db=rawDb(),profile=body.profile as DiagramProfile;
  if(!context.profiles.includes(profile))throw new DiagramError('Für diese Fahrerlaubnisklasse ist keine passende Diagrammkarte hinterlegt.');
  const id=typeof body.id==='string'?body.id:'';
  if(!/^[A-Za-z0-9_-]{8,80}$/.test(id))throw new DiagramError('Anfragekennung fehlt. Bitte erneut versuchen.');
  const isCount=body.action==='count';
  if(!isCount&&body.action!=='note')throw new DiagramError('Ungültige Aktion.');
  const key=isCount&&typeof body.itemKey==='string'?body.itemKey:'note';
  const positions=(await db.prepare('SELECT id,profile,section_id AS sectionId,label,archived FROM diagram_positions').all<DiagramPosition>()).results;
  if(isCount&&(!diagramKeys(profile,positions).includes(key)||![1,-1].includes(Number(body.delta))||typeof body.delta!=='number'))throw new DiagramError('Bitte einen gültigen Ausbildungsinhalt wählen.');
  const delta=isCount?Number(body.delta):0,note=typeof body.note==='string'?body.note.trim():'';
  if(!isCount&&(typeof body.note!=='string'||note.length>10000||!Number.isSafeInteger(body.revision)||Number(body.revision)<0))throw new DiagramError('Notiz oder Versionsstand ist ungültig.');
  const existing=()=>db.prepare('SELECT student_id,profile,item_key,action,delta,after_value,actor,staff_id FROM training_diagram_events WHERE id=?').bind(id).first<{student_id:string;profile:string;item_key:string;action:string;delta:number;after_value:string;actor:string;staff_id:string}>();
  const matches=(row:NonNullable<Awaited<ReturnType<typeof existing>>>)=>row.student_id===studentId&&row.profile===profile&&row.item_key===key&&row.action===body.action&&row.delta===delta&&row.actor===actor.name&&row.staff_id===(actor.staffId||'')&&(isCount||row.after_value===note);
  const previous=await existing();
  if(previous){if(matches(previous))return {ok:true};throw new DiagramError('Anfragekennung wurde bereits verwendet.',409);}
  const recordId=JSON.stringify([studentId,profile,...(isCount?[key]:[])]),now=actor.capturedAt||new Date().toISOString();
  const event= db.prepare(isCount?
    'INSERT INTO training_diagram_events(id,student_id,profile,item_key,action,delta,before_value,after_value,actor,staff_id,created_at) SELECT ?,?,?,?,?,?,CAST(count AS TEXT),CAST(count+? AS TEXT),?,?,? FROM training_diagram_counters WHERE id=?':
    'INSERT INTO training_diagram_events(id,student_id,profile,item_key,action,delta,before_value,after_value,actor,staff_id,created_at) SELECT ?,?,?,?,?,?,note,?,?,?,? FROM training_diagram_notes WHERE id=?').bind(id,studentId,profile,key,body.action as string,delta,isCount?delta:note,actor.name,actor.staffId||'',now,recordId);
  try {
    await db.batch(isCount?[
      db.prepare('INSERT INTO training_diagram_counters(id,student_id,profile,item_key,count) VALUES(?,?,?,?,0) ON CONFLICT(id) DO NOTHING').bind(recordId,studentId,profile,key),
      db.prepare("SELECT CASE WHEN (SELECT count+? FROM training_diagram_counters WHERE id=?) BETWEEN 0 AND 9999 THEN 1 ELSE json('diagram_count_range') END").bind(delta,recordId),event,
      db.prepare('UPDATE training_diagram_counters SET count=count+? WHERE id=?').bind(delta,recordId)
    ]:[
      db.prepare("INSERT INTO training_diagram_notes(id,student_id,profile,note,revision) VALUES(?,?,?,'',0) ON CONFLICT(id) DO NOTHING").bind(recordId,studentId,profile),
      db.prepare("SELECT CASE WHEN (SELECT revision FROM training_diagram_notes WHERE id=?)=? THEN 1 ELSE json('diagram_note_conflict') END").bind(recordId,body.revision as number),event,
      db.prepare('UPDATE training_diagram_notes SET note=?,revision=revision+1 WHERE id=?').bind(note,recordId)
    ]);
  } catch(e) {
    const duplicate=await existing();if(duplicate&&matches(duplicate))return {ok:true};
    if(isCount&&String(e).includes('malformed JSON'))throw new DiagramError('Der Zähler muss zwischen 0 und 9.999 liegen.',409);
    if(!isCount&&String(e).includes('malformed JSON'))throw new DiagramError('Die Notiz wurde inzwischen geändert. Bitte den aktuellen Stand vergleichen und erneut speichern.',409);
    throw new DiagramError('Änderung konnte nicht bestätigt werden. Bitte erneut versuchen.',503);
  }
  return {ok:true};
}
export function diagramFailure(error:unknown) { return Response.json({error:error instanceof DiagramError?error.message:'Diagrammkarte konnte nicht geladen werden. Bitte erneut versuchen.'},{status:error instanceof DiagramError?error.status:503}); }
