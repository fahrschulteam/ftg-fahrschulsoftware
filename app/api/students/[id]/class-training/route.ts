import {syncTrainingCompletion} from '@/lib/training-completion';
import {rawDb} from '@/db';
import {classFields,studentClasses} from '@/lib/class-training';
import {deadlineFromSubmission} from '@/lib/application-deadline';
export async function PUT(request:Request,{params}:{params:Promise<{id:string}>}){
 try{const {id}=await params,body=await request.json() as {licenseClass:string;fields:Record<string,unknown>};const db=rawDb(),s=await db.prepare('SELECT license_class,data FROM students WHERE id=?').bind(id).first<{license_class:string;data:string}>();if(!s)return Response.json({error:'Schüler nicht gefunden.'},{status:404});if(!studentClasses({licenseClass:s.license_class,data:JSON.parse(s.data)}).includes(body.licenseClass))return Response.json({error:'Klasse ist nicht zugeordnet.'},{status:400});
 const fields=Object.fromEntries(Object.entries(body.fields||{}).filter(([k])=>k in classFields).map(([k,v])=>[k,String(v??'').trim().slice(0,200)]));
 const previous=JSON.parse(s.data||'{}').classTraining?.[body.licenseClass]||{};
 if(previous.trainingEndSource==='exam'){fields.trainingEnd=previous.trainingEnd;fields.completed='yes';}
 if(previous.priceListEffectiveFrom&&fields.priceListEffectiveFrom&&fields.priceListEffectiveFrom!==previous.priceListEffectiveFrom)return Response.json({error:'Eine bereits zugeordnete Preisliste darf nur über eine unterschriebene Preisänderungsvereinbarung gewechselt werden.'},{status:409});
 for(const key of ['trainingStart','trainingEnd','deadline','priceListEffectiveFrom','applicationSubmittedAt']){const v=fields[key];if(v&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))))return Response.json({error:'Bitte gültige Datumsangaben eintragen.'},{status:400})}
 // Fristablauf (TÜV) wird immer aus der Antragsabgabe berechnet: ein Jahr.
 if('applicationSubmittedAt' in fields&&(fields.applicationSubmittedAt||previous.applicationSubmittedAt)){if(fields.applicationSubmittedAt&&fields.applicationSubmittedAt>new Date().toISOString().slice(0,10))return Response.json({error:'Die Antragsabgabe kann nicht in der Zukunft liegen.'},{status:400});fields.deadline=deadlineFromSubmission(fields.applicationSubmittedAt);}
 if(fields.trainingStart&&fields.trainingEnd&&fields.trainingEnd<fields.trainingStart)return Response.json({error:'Das Ende liegt vor dem Beginn.'},{status:400});
 await db.prepare('UPDATE students SET data=json_set(data,?,json(?)),updated_at=? WHERE id=?').bind('$.classTraining.'+body.licenseClass,JSON.stringify({...previous,...fields}),new Date().toISOString(),id).run();await syncTrainingCompletion(id);return Response.json({ok:true});
 }catch{return Response.json({error:'Ausbildungsdaten konnten nicht gespeichert werden.'},{status:500})}
}
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
 try{const {id}=await params,body=await request.json() as {eventId:string;licenseClass:string};const db=rawDb(),s=await db.prepare('SELECT license_class,data FROM students WHERE id=?').bind(id).first<{license_class:string;data:string}>();if(!s)return Response.json({error:'Schüler nicht gefunden.'},{status:404});const e=await db.prepare('SELECT kind FROM student_events WHERE id=? AND student_id=?').bind(body.eventId,id).first<{kind:string}>();if(!e)return Response.json({error:'Eintrag nicht gefunden.'},{status:404});if(!studentClasses({licenseClass:s.license_class,data:JSON.parse(s.data)}).includes(body.licenseClass)&&!(body.licenseClass==='gemeinsam'&&e.kind==='theorie_grundstoff'))return Response.json({error:'Klasse nicht zugeordnet.'},{status:400});await db.prepare('UPDATE students SET data=json_set(data,?,?),updated_at=? WHERE id=?').bind('$.eventClasses.'+body.eventId,body.licenseClass,new Date().toISOString(),id).run();await syncTrainingCompletion(id);return Response.json({ok:true});}catch{return Response.json({error:'Zuordnung konnte nicht gespeichert werden.'},{status:500})}
}
