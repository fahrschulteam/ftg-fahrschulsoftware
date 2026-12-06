import {emptyData, sniffMime, UserError} from './receipt';

export const receiptCookie='ftg_receipt_device';
export const receiptJson=(body:unknown,status=200,headers:Record<string,string>={})=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...headers}});
export async function receiptHash(value:string|ArrayBuffer){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof value==='string'?new TextEncoder().encode(value):value)),b=>b.toString(16).padStart(2,'0')).join('');}
export const receiptSecret=()=>crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
export function receiptSessionCookie(token:string){return `${receiptCookie}=${token}; Path=/api/receipt-mobile; HttpOnly; Secure; SameSite=Strict; Max-Age=${token?31536000:0}`;}
export function receiptSameOrigin(request:Request){if(!['GET','HEAD'].includes(request.method)&&(request.headers.get('origin')!==new URL(request.url).origin||request.headers.get('sec-fetch-site')==='cross-site'))throw new UserError('Bitte direkt in der Beleg-App ausführen.',403);}
type Person={staff_id:string;first_name:string;last_name:string};
const eligible="EXISTS (SELECT 1 FROM receipt_access a JOIN staff_members s ON s.id=a.staff_id WHERE a.staff_id=? AND a.enabled=1 AND s.status='aktiv')";
export async function receiptDevice(db:D1Database,request:Request):Promise<Person>{
 const token=request.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(receiptCookie+'='))?.slice(receiptCookie.length+1)||'';
 if(!/^[a-f0-9]{64}$/.test(token))throw new UserError('Bitte das Handy mit einem neuen QR-Code aus den Einstellungen verbinden.',401);
 const person=await db.prepare("SELECT d.staff_id,s.first_name,s.last_name FROM receipt_devices d JOIN receipt_access a ON a.staff_id=d.staff_id JOIN staff_members s ON s.id=d.staff_id WHERE d.token_hash=? AND a.enabled=1 AND s.status='aktiv'").bind(await receiptHash(token)).first<Person>();
 if(!person)throw new UserError('Dieser Fotozugang ist nicht mehr freigegeben. Bitte die Verwaltung ansprechen.',401);return person;
}
export async function receiptDriverDevice(db:D1Database,request:Request):Promise<Person>{
 const token=request.headers.get('authorization')?.replace(/^Bearer\s+/i,'').trim()||'';
 if(!/^[a-f0-9]{64}$/.test(token))throw new UserError('Fahrlehrer-App nicht verbunden.',401);
 const person=await db.prepare("SELECT d.staff_id,s.first_name,s.last_name FROM mobile_devices d JOIN staff_members s ON s.id=d.staff_id JOIN receipt_access a ON a.staff_id=d.staff_id WHERE d.token_hash=? AND s.status='aktiv' AND s.role='Fahrlehrer' AND a.enabled=1").bind(await receiptHash(token)).first<Person>();
 if(!person)throw new UserError('Bitte den Fotozugang unter Einstellungen → Gerätezuordnung für diesen Fahrlehrer freischalten.',401);return person;
}
export async function createReceiptPairing(db:D1Database,staffId:string){
 const code=receiptSecret(),expiresAt=new Date(Date.now()+10*60_000).toISOString();
 const results=await db.batch([db.prepare('DELETE FROM receipt_pairings WHERE staff_id=?').bind(staffId),db.prepare(`INSERT INTO receipt_pairings(code_hash,staff_id,expires_at) SELECT ?,?,? WHERE ${eligible}`).bind(await receiptHash(code),staffId,expiresAt,staffId)]);
 if(!results[1].meta.changes)throw new UserError('Bitte den aktiven Mitarbeiter zuerst freischalten.',409);return{code,expiresAt};
}
export async function connectReceiptDevice(db:D1Database,code:unknown,name:unknown){
 if(typeof code!=='string'||!/^[a-f0-9]{64}$/.test(code))throw new UserError('Der Verbindungscode ist ungültig.',410);
 const codeHash=await receiptHash(code),now=new Date().toISOString();
 const token=receiptSecret(),tokenHash=await receiptHash(token);
 // The pairing is consumed atomically by deleting it only when this exact device was inserted.
 const results=await db.batch([
  db.prepare(`INSERT INTO receipt_devices(token_hash,staff_id,name,created_at) SELECT ?,p.staff_id,?,? FROM receipt_pairings p JOIN receipt_access a ON a.staff_id=p.staff_id JOIN staff_members s ON s.id=p.staff_id WHERE p.code_hash=? AND p.used_at='' AND p.expires_at>? AND a.enabled=1 AND s.status='aktiv'`).bind(tokenHash,typeof name==='string'?name.trim().slice(0,80)||'Handy':'Handy',now,codeHash,now),
  db.prepare('DELETE FROM receipt_pairings WHERE code_hash=? AND EXISTS (SELECT 1 FROM receipt_devices WHERE token_hash=?)').bind(codeHash,tokenHash),
 ]);
 if(!results[0].meta.changes)throw new UserError('Der QR-Code ist abgelaufen, bereits verwendet oder nicht mehr freigegeben.',410);return token;
}
export async function setReceiptAccess(db:D1Database,staffId:string,enabled:boolean){
 const staff=await db.prepare('SELECT id FROM staff_members WHERE id=?').bind(staffId).first();if(!staff)throw new UserError('Mitarbeiter nicht gefunden.',404);
 await db.batch([db.prepare('INSERT INTO receipt_access(staff_id,enabled,updated_at) VALUES(?,?,?) ON CONFLICT(staff_id) DO UPDATE SET enabled=excluded.enabled,updated_at=excluded.updated_at').bind(staffId,enabled?1:0,new Date().toISOString()),db.prepare('DELETE FROM receipt_pairings WHERE staff_id=?').bind(staffId),db.prepare('DELETE FROM receipt_devices WHERE staff_id=?').bind(staffId)]);
}
export async function submitEmployeeReceipt(db:D1Database,bucket:R2Bucket,person:Person,file:File,original?:File){
 if(!(file instanceof File)||!file.size||file.size>10*1024*1024)throw new UserError('Bitte einen Beleg mit höchstens 10 MB auswählen.',413);
 const bytes=await file.arrayBuffer(),mime=sniffMime(new Uint8Array(bytes)),sha=await receiptHash(bytes);
 const id=crypto.randomUUID(),submissionId=crypto.randomUUID(),now=new Date().toISOString(),filename=file.name.replace(/[\r\n\x00-\x1f]/g,'').slice(0,200)||'Beleg';
 // Store under a new object key first. On a concurrent duplicate, keep the existing receipt.
 const sourceKey='employee-originals/'+submissionId;
 let receiptId:string|undefined,keptSource=false;
 try{
  await bucket.put(id,bytes,{httpMetadata:{contentType:mime}});
  /* Unbearbeitetes Handyfoto als Original sichern, wenn die App den Beleg bereinigt hat */
  if(original){const ob=await original.arrayBuffer();await bucket.put(sourceKey,ob,{httpMetadata:{contentType:sniffMime(new Uint8Array(ob))}});}else await bucket.put(sourceKey,bytes,{httpMetadata:{contentType:mime}});
  const results=await db.batch([
   db.prepare(`INSERT INTO ftg_receipts(id,owner,filename,mime,sha,data,created_at) SELECT ?,'office',?,?,?,?,? WHERE ${eligible} ON CONFLICT(owner,sha) DO NOTHING`).bind(id,filename,mime,sha,JSON.stringify(emptyData),now,person.staff_id),
   db.prepare(`INSERT INTO receipt_submissions(id,receipt_id,staff_id,submitted_by,filename,created_at,source_key,source_mime,source_sha) SELECT ?,r.id,?,?,?,?,?,?,? FROM ftg_receipts r WHERE r.owner='office' AND r.sha=? AND ${eligible} ON CONFLICT(receipt_id,staff_id) DO NOTHING`).bind(submissionId,person.staff_id,`${person.first_name} ${person.last_name}`.trim(),filename,now,sourceKey,mime,sha,sha,person.staff_id),
   db.prepare("INSERT INTO ftg_receipt_events(id,receipt_id,owner,action,data,created_at) SELECT ?,receipt_id,'office','employee_uploaded',?,? FROM receipt_submissions WHERE id=?").bind(crypto.randomUUID(),JSON.stringify({staffId:person.staff_id,filename,sha}),now,submissionId),
   db.prepare('SELECT r.id FROM ftg_receipts r JOIN receipt_submissions s ON s.receipt_id=r.id WHERE r.owner=? AND r.sha=? AND s.staff_id=?').bind('office',sha,person.staff_id),
  ]);
  receiptId=(results[3].results[0] as {id?:string}|undefined)?.id;
  keptSource=!!results[1].meta.changes;
  if(!receiptId)throw new UserError('Der Fotozugang wurde inzwischen deaktiviert. Der Beleg wurde nicht eingereicht.',403);
  return {id:receiptId,duplicate:!results[1].meta.changes};
 }finally{if(receiptId!==id)await bucket.delete(id);if(!keptSource)await bucket.delete(sourceKey);}
}
export function receiptFailure(e:unknown){return receiptJson({error:e instanceof UserError?e.message:'Das hat nicht funktioniert. Bitte erneut versuchen.'},e instanceof UserError?e.status:500);}
