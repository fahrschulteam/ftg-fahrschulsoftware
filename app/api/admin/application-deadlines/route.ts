// Übernahme der TÜV-Fristabläufe aus Fahrschuloffice („Ausbildungsstände“).
// Je Zeile: Schülernummer aus Fahrschuloffice, Klasse, Fristablauf. Daraus wird die Antragsabgabe (Fristablauf − 1 Jahr) je Klasse gesetzt.
// Bereits im Programm eingetragene Antragsdaten werden nicht überschrieben.
import {rawDb} from '@/db';
import {auditActor,writeAuditLog} from '@/lib/audit-log';
import {studentClasses} from '@/lib/class-training';
import {submissionFromDeadline,validDay} from '@/lib/application-deadline';
type Row={nr:string;klasse:string;fristablauf:string};
const deDay=(v:string)=>{const m=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(v.trim());return m?`${m[3]}-${m[2]}-${m[1]}`:v.trim();};
export async function POST(request:Request){
 try{
  const body=await request.json() as {rows?:unknown;apply?:boolean};
  const rows=(Array.isArray(body.rows)?body.rows:[]).slice(0,5000) as Row[];
  if(!rows.length)return Response.json({error:'Die Datei enthält keine Zeilen mit Fristablauf.'},{status:400});
  const db=rawDb(),list=(await db.prepare("SELECT id,student_no,first_name,last_name,license_class,data FROM students").all<{id:string;student_no:string;first_name:string;last_name:string;license_class:string;data:string}>()).results;
  const bySource=new Map<string,typeof list[number]>();
  for(const s of list){let d:Record<string,unknown>={};try{d=JSON.parse(s.data||'{}')}catch{}const src=String(d.legacySourceId??'')||(/^ALT-(\d+)$/.exec(s.student_no)?.[1]??'');if(src)bySource.set(String(Number(src)),s);}
  const report={updated:0,alreadySet:0,notFound:[] as string[],classMissing:[] as string[],invalid:[] as string[],changes:[] as {studentNo:string;name:string;licenseClass:string;submittedAt:string;deadline:string}[]};
  const patches=new Map<string,Record<string,Record<string,string>>>();
  for(const r of rows){
   const nr=String(r.nr||'').replace(/\D/g,''),cls=String(r.klasse||'').trim(),deadline=deDay(String(r.fristablauf||''));
   if(!nr||!cls||!validDay(deadline)){report.invalid.push(`${r.nr||'?'} ${cls}`);continue;}
   const s=bySource.get(String(Number(nr)));if(!s){report.notFound.push(`${nr} ${cls}`);continue;}
   let d:Record<string,unknown>={};try{d=JSON.parse(s.data||'{}')}catch{}
   const classes=studentClasses({licenseClass:s.license_class,data:d});const match=classes.find(c=>c.toUpperCase()===cls.toUpperCase());
   if(!match){report.classMissing.push(`${s.student_no} ${s.last_name}, ${s.first_name}: Klasse ${cls}`);continue;}
   const own=((d.classTraining||{}) as Record<string,Record<string,string>>)[match]||{};
   if(own.applicationSubmittedAt){report.alreadySet++;continue;}
   const submittedAt=submissionFromDeadline(deadline);
   const patch=patches.get(s.id)||{};patch[match]={applicationSubmittedAt:submittedAt,deadline,deadlineSource:'Fahrschuloffice'};patches.set(s.id,patch);
   report.changes.push({studentNo:s.student_no,name:`${s.last_name}, ${s.first_name}`,licenseClass:match,submittedAt,deadline});report.updated++;
  }
  if(body.apply===true&&patches.size){
   const now=new Date().toISOString(),stmts=[];
   // Ganze classTraining-Struktur je Schüler setzen (auch Klassen mit Sonderzeichen wie „BGQ-PV“); nur wenn die Akte seit dem Lesen unverändert ist.
   for(const [id,patch] of patches){const s=list.find(x=>x.id===id)!;let d:Record<string,unknown>={};try{d=JSON.parse(s.data||'{}')}catch{}const all={...((d.classTraining||{}) as Record<string,Record<string,string>>)};for(const [c,fields] of Object.entries(patch))all[c]={...(all[c]||{}),...fields};
    stmts.push(db.prepare("UPDATE students SET data=json_set(data,'$.classTraining',json(?)),updated_at=? WHERE id=? AND data=?").bind(JSON.stringify(all),now,id,s.data));}
   for(let i=0;i<stmts.length;i+=50)await db.batch(stmts.slice(i,i+50));
   await writeAuditLog({entityType:'students',entityId:'application-deadlines',action:'import',summary:`TÜV-Fristabläufe aus Fahrschuloffice übernommen: ${report.updated} Ausbildungen`,actor:auditActor(request)});
  }
  return Response.json({...report,applied:body.apply===true});
 }catch{return Response.json({error:'Die Fristabläufe konnten nicht verarbeitet werden.'},{status:500});}
}
