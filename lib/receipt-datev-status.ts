import {UserError} from './receipt';
export const receiptDatevColumn=`(SELECT json_object('action',e.action,'data',e.data,'at',e.created_at) FROM ftg_receipt_events e WHERE e.receipt_id=r.id AND e.owner='office' AND e.action IN ('datev_received','datev_corrected') ORDER BY e.rowid DESC LIMIT 1) AS datev_event`;
export function receiptDatevAt(raw:string|null|undefined,sha:string):string|null{
 try{const event=JSON.parse(raw||'null');if(event?.action!=='datev_received'||!Number.isFinite(Date.parse(event.at)))return null;const data=JSON.parse(event.data);return data.method==='manual'&&data.sha===sha&&typeof data.actor==='string'&&data.actor?event.at:null;}catch{return null;}
}
export async function recordReceiptDatev(db:D1Database,id:string,raw:Record<string,unknown>,actor:string){
 const row=await db.prepare(`SELECT r.*,${receiptDatevColumn} FROM ftg_receipts r WHERE r.id=? AND r.owner='office'`).bind(id).first<{id:string;status:string;revision:number;sha:string;datev_event:string|null}>();
 if(!row)throw new UserError('Beleg nicht gefunden.',404);
 if(!['confirmed','booked'].includes(row.status))throw new UserError('Bitte den Beleg zuerst prüfen und bestätigen.',409);
 if(raw.confirmed!==true||typeof raw.received!=='boolean')throw new UserError('Bitte die tatsächliche Übernahme bzw. Korrektur ausdrücklich bestätigen.');
 if(!Number.isInteger(raw.revision)||raw.revision!==row.revision)throw new UserError('Der Belegstatus wurde inzwischen geändert. Bitte neu laden.',409);
 if(!actor)throw new UserError('Bitte in der Verwaltung anmelden.',401);
 const received=!!receiptDatevAt(row.datev_event,row.sha);if(received===raw.received)return{already:true};
 const reference=typeof raw.reference==='string'?raw.reference.trim():'',reason=typeof raw.reason==='string'?raw.reason.trim():'';
 if(reference.length>160||reason.length>500)throw new UserError('Referenz oder Begründung ist zu lang.');
 if(!raw.received&&reason.length<5)throw new UserError('Bitte den Grund für die Korrektur eintragen.');
 const now=new Date().toISOString(),eventId=crypto.randomUUID(),action=raw.received?'datev_received':'datev_corrected';
 const data=JSON.stringify({method:'manual',actor,sha:row.sha,reference,reason,revision:row.revision+1});
 const results=await db.batch([
  db.prepare("INSERT INTO ftg_receipt_events(id,receipt_id,owner,action,data,created_at) SELECT ?,id,owner,?,?,? FROM ftg_receipts WHERE id=? AND owner='office' AND revision=? AND status IN ('confirmed','booked')").bind(eventId,action,data,now,id,row.revision),
  db.prepare("UPDATE ftg_receipts SET revision=revision+1 WHERE id=? AND owner='office' AND revision=? AND EXISTS(SELECT 1 FROM ftg_receipt_events WHERE id=?)").bind(id,row.revision,eventId),
 ]);
 if(!results[1].meta.changes)throw new UserError('Der Belegstatus wurde inzwischen geändert. Bitte neu laden.',409);return{already:false};
}
