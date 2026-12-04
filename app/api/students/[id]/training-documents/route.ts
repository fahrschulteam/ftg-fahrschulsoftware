import { rawDb } from '@/db';
import { cleanDocumentValues, documentApplies, documentErrors, trainingDocumentTitles } from '@/lib/training-documents';

export async function PUT(request:Request,{params}:{params:Promise<{id:string}>}){
 try{
  const {id}=await params,body=await request.json() as {type:string;values:unknown;final?:boolean};
  if(!Object.hasOwn(trainingDocumentTitles,body.type))return Response.json({error:'Unbekanntes Dokument.'},{status:400});
  const db=rawDb(),student=await db.prepare('SELECT license_class,data FROM students WHERE id=?').bind(id).first<{license_class:string;data:string}>();
  if(!student)return Response.json({error:'Schüler nicht gefunden.'},{status:404});
  if(!documentApplies(body.type,{licenseClass:student.license_class,data:JSON.parse(student.data)}))return Response.json({error:'Dieses Dokument passt nicht zu den erfassten Klassen / Schlüsselzahlen.'},{status:400});
  const values=cleanDocumentValues(body.type,body.values),errors=documentErrors(body.type,values,body.final===true);
  if(errors.length)return Response.json({error:errors.join(' ')},{status:400});
  const shared=Object.fromEntries(Object.entries(values).filter(([k,v])=>['firstName','lastName','birthDate','birthPlace','street','city','licenseNumber','licenseIssued','guardian'].includes(k)&&v));
  // Update only this document, preserving all other pupil data and instructor links.
  await db.prepare("UPDATE students SET data=json_set(data,?,json(?),'$.trainingDocumentProfile',json_patch(coalesce(json_extract(data,'$.trainingDocumentProfile'),'{}'),json(?))),updated_at=? WHERE id=?").bind('$.trainingDocuments.'+body.type,JSON.stringify(values),JSON.stringify(shared),new Date().toISOString(),id).run();
  return Response.json({values});
 }catch(e){return Response.json({error:e instanceof Error&&/Formularangabe/.test(e.message)?e.message:'Formular konnte nicht gespeichert werden.'},{status:400})}
}
