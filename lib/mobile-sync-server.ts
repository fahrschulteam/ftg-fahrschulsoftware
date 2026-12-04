import { rawDb } from '@/db';
import { deviceFromRequest, hashSecret } from '@/lib/mobile-device-auth';

type Command = { id:string; path:string; method:string; body:Record<string,unknown>; capturedAt:string; expectedVersion?:string;expectedLogbookEnabled?:boolean };
type Receipt = {fingerprint:string;state:string;status:number;result:string;created_at:string};
export function offlineWriteAllowed(path:string,method:string,body:Record<string,unknown>) {
  return path==='/api/appointments'&&method==='POST' || /^\/api\/appointments\/[A-Za-z0-9_-]+$/.test(path)&&['PUT','DELETE'].includes(method)
    || path==='/api/staff-activities'&&method==='POST' || /^\/api\/staff-activities\/[A-Za-z0-9_-]+$/.test(path)&&['PUT','DELETE'].includes(method)
    || path==='/api/mobile/attendance'&&['POST','PUT'].includes(method)
    || path==='/api/mobile/preferences'&&method==='PUT'
    || path==='/api/logbook'&&method==='POST'
    || /^\/api\/students\/[^/]+\/diagram$/.test(path)&&method==='POST'&&['count','note'].includes(String(body.action));
}
// Reserve once before invoking existing authorization and business rules. An
// interrupted server execution is held for review, never blindly executed twice.
export async function syncMobileCommand(request:Request,execute:(request:Request,capturedAt?:string,expectedVersion?:string)=>Promise<Response>) {
  const device=await deviceFromRequest(request);
  if(!device)return Response.json({error:'Gerätezuordnung widerrufen. Die lokalen Vorgänge bleiben erhalten.'},{status:401});
  const db=rawDb();
  const staff=await db.prepare("SELECT id FROM staff_members WHERE id=? AND status='aktiv' AND role='Fahrlehrer'").bind(device.staffId).first();
  if(!staff)return Response.json({error:'Fahrlehrer-Zuordnung nicht mehr gültig.'},{status:403});
  const command=await request.json() as Command;
  if(!command||!/^[-a-zA-Z0-9_]{8,80}$/.test(command.id)||typeof command.path!=='string'||!command.body||typeof command.body!=='object'||Array.isArray(command.body)||!offlineWriteAllowed(command.path,command.method,command.body))return Response.json({error:'Dieser Vorgang benötigt eine Online-Verbindung.'},{status:400});
  const captured=Date.parse(command.capturedAt);
  if(!Number.isFinite(captured)||captured>Date.now()+300000)return Response.json({error:'Ungültige Erfassungszeit. Bitte die Uhrzeit des Geräts prüfen.'},{status:400});
  const key=`${device.id}:${command.id}`,fingerprint=await hashSecret(JSON.stringify(command));
  const previous=()=>db.prepare('SELECT fingerprint,state,status,result,created_at FROM mobile_sync_receipts WHERE key=?').bind(key).first<Receipt>();
  const replay=(row:Receipt)=>row.fingerprint!==fingerprint?Response.json({error:'Anfragekennung wurde bereits für andere Daten verwendet.'},{status:409}):row.state==='done'?Response.json(JSON.parse(row.result),{status:row.status}):Date.now()-Date.parse(row.created_at)<120000?Response.json({syncPending:true},{status:202}):Response.json({error:'Die Übertragung wurde unterbrochen. Bitte im Büro prüfen, ob der Vorgang bereits übernommen wurde. Die lokalen Daten bleiben erhalten.',uncertain:true},{status:409});
  const before=await previous();if(before)return replay(before);
  const reservation=await db.prepare("INSERT INTO mobile_sync_receipts(key,device_id,request_id,fingerprint,state,created_at) VALUES(?,?,?,?,'processing',?) ON CONFLICT(key) DO NOTHING").bind(key,device.id,command.id,fingerprint,new Date().toISOString()).run();
  if(!reservation.meta.changes)return replay((await previous())!);
  let result:Record<string,unknown>,status:number;
  try {
    let expected=command.expectedVersion;
    if(expected?.startsWith('local-version:')){
      const predecessor=await db.prepare("SELECT result,status FROM mobile_sync_receipts WHERE device_id=? AND request_id=? AND state='done'").bind(device.id,expected.slice(14)).first<{result:string;status:number}>();
      if(!predecessor||predecessor.status>=400)throw Error('Ein vorheriger lokaler Vorgang muss zuerst übertragen und geprüft werden.');
      expected=(JSON.parse(predecessor.result) as {syncVersion?:string}).syncVersion;
    }
    const appointment=command.path.match(/^\/api\/appointments\/([A-Za-z0-9_-]+)$/)?.[1] || (command.path==='/api/mobile/attendance'?String(command.body.appointmentId||''):undefined);
    const activity=command.path.match(/^\/api\/staff-activities\/([A-Za-z0-9_-]+)$/)?.[1];
    if(appointment||activity){
      const row=await db.prepare(appointment?'SELECT updated_at FROM appointments WHERE id=?':'SELECT updated_at FROM staff_activities WHERE id=?').bind(appointment||activity).first<{updated_at:string}>();
      if(!expected||!row||row.updated_at!==expected)throw Error('Dieser Termin oder Eintrag wurde inzwischen geändert. Bitte die lokalen Angaben mit dem Büro vergleichen.');
    }
    if(command.expectedLogbookEnabled!==undefined){const row=await db.prepare('SELECT value FROM app_settings WHERE key=?').bind(`mobile:${device.staffId}`).first<{value:string}>();if((JSON.parse(row?.value||'{}').logbookEnabled===true)!==command.expectedLogbookEnabled)throw Error('Die Fahrtenbuch-Einstellung wurde inzwischen geändert. Bitte die erfassten Fahrtangaben mit dem Büro vergleichen.');}
    if(command.path==='/api/mobile/preferences'){
      const row=await db.prepare('SELECT value FROM app_settings WHERE key=?').bind(`mobile:${device.staffId}`).first<{value:string}>();
      const version=await hashSecret(row?.value||'{}');
      if(!expected||version!==expected)throw Error('Die Einstellungen wurden inzwischen geändert. Bitte den aktuellen Stand vergleichen.');
    }
    const target=new URL('/api/mobile/driver',request.url);target.searchParams.set('path',command.path);
    const response=await execute(new Request(target,{method:command.method,headers:{authorization:request.headers.get('authorization')||'','content-type':'application/json'},...(command.method==='DELETE'?{}:{body:JSON.stringify(command.body)})}),new Date(captured).toISOString(),expected);
    result=await response.json() as Record<string,unknown>;status=response.status;
    if(status>=500){status=409;result={error:'Die Übernahme konnte nicht eindeutig bestätigt werden. Bitte im Büro prüfen. Die lokalen Angaben bleiben erhalten.',uncertain:true};}
    if(status<400){
      const entity=String(result.id||appointment||activity||'');
      if(entity&&(command.path.startsWith('/api/appointments')||command.path==='/api/mobile/attendance'||command.path.startsWith('/api/staff-activities'))){
        const row=await db.prepare(command.path.startsWith('/api/staff-activities')?'SELECT updated_at FROM staff_activities WHERE id=?':'SELECT updated_at FROM appointments WHERE id=?').bind(entity).first<{updated_at:string}>();
        result.syncVersion=row?.updated_at||'';
      }
      if(command.expectedLogbookEnabled!==undefined){const row=await db.prepare('SELECT value FROM app_settings WHERE key=?').bind(`mobile:${device.staffId}`).first<{value:string}>();if((JSON.parse(row?.value||'{}').logbookEnabled===true)!==command.expectedLogbookEnabled)throw Error('Die Fahrtenbuch-Einstellung wurde inzwischen geändert. Bitte die erfassten Fahrtangaben mit dem Büro vergleichen.');}
    if(command.path==='/api/mobile/preferences'){
        const row=await db.prepare('SELECT value FROM app_settings WHERE key=?').bind(`mobile:${device.staffId}`).first<{value:string}>();result.syncVersion=await hashSecret(row?.value||'{}');result.preferences=JSON.parse(row?.value||'{}');
      }
      if(command.path.endsWith('/diagram')){
        const studentId=decodeURIComponent(command.path.split('/')[3]);
        if(command.body.action==='count')result.syncCount=(await db.prepare('SELECT count FROM training_diagram_counters WHERE student_id=? AND profile=? AND item_key=?').bind(studentId,command.body.profile,command.body.itemKey).first<{count:number}>())?.count||0;
        else result.syncNote=await db.prepare('SELECT note,revision FROM training_diagram_notes WHERE student_id=? AND profile=?').bind(studentId,command.body.profile).first();
      }
    }
  }catch(error){status=409;result={error:(error as Error).message};}
  await db.prepare("UPDATE mobile_sync_receipts SET state='done',status=?,result=? WHERE key=?").bind(status,JSON.stringify(result),key).run();
  return Response.json(result,{status});
}
