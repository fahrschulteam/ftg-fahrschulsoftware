import {env} from 'cloudflare:workers';
import {headers} from 'next/headers';
import {isOfficeIdentity} from '@/lib/access-policy';
import {bookReceipt} from '@/lib/book-receipt';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {emptyData,validateData,UserError,sniffMime,extractReceipt} from '@/lib/receipt';
import {serverKey} from '@/lib/server-key';
import {receiptDatevAt,receiptDatevColumn,recordReceiptDatev} from '@/lib/receipt-datev-status';
import {scanColumn,scanSummary,readScanRow,releaseScanPaper,changeScanPaper,verifiedScanArchive,currentScanPolicy,minimumScanRetention} from '@/lib/receipt-scanning';
export const dynamic='force-dynamic';
type Row={id:string;owner:string;filename:string;mime:string;sha:string;status:string;data:string;created_at:string;revision:number;submitted_by?:string;datev_event?:string|null;scan_event?:string|null;active_scan_policy?:string};
function runtime(){const e=env as unknown as {DB?:D1Database;DOCUMENTS?:R2Bucket;OPENAI_API_KEY?:string;OPENAI_API_KEY_ENCRYPTED?:string;OPENAI_KEY_WRAPPING_SECRET?:string};if(!e.DB||!e.DOCUMENTS)throw new UserError('Die Belegablage wird noch vorbereitet. Bitte später erneut versuchen.',503);return {db:e.DB,bucket:e.DOCUMENTS,keyEnv:e};}
function view(r:Row){return {...JSON.parse(r.data),id:r.id,filename:r.filename,mime:r.mime,status:r.status,createdAt:r.created_at,revision:r.revision,submittedBy:r.submitted_by||'',datevAt:receiptDatevAt(r.datev_event,r.sha),scan:scanSummary(r)};}
function json(value:unknown,status=200){return Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
async function handle(request:Request){try{
 const user=await getChatGPTUser();if(!user||!isOfficeIdentity(await headers(),env.FTG_ADMIN_EMAILS||''))return json({error:'Bitte zuerst anmelden.'},401);
 const origin=request.headers.get('origin');if(request.method!=='GET'&&origin&&origin!==new URL(request.url).origin)return json({error:'Anfrage von fremder Seite abgelehnt.'},403);
 const {db,bucket,keyEnv}=runtime();const owner='office';const parts=new URL(request.url).pathname.split('/').filter(Boolean).slice(2);const [id,action]=parts;
 if(!id&&request.method==='GET'){const rows=await db.prepare(`SELECT r.*, ${receiptDatevColumn},${scanColumn}, (SELECT group_concat(s.submitted_by, ', ') FROM receipt_submissions s WHERE s.receipt_id=r.id) AS submitted_by FROM ftg_receipts r WHERE r.owner=? ORDER BY r.created_at DESC LIMIT 1000`).bind(owner).all<Row>();return json({receipts:rows.results.map(view)});}
 if(!id&&request.method==='POST'){
  if(Number(request.headers.get('content-length'))>22*1024*1024)throw new UserError('Der Beleg darf höchstens 10 MB groß sein.',413);
  const form=await request.formData();const file=form.get('file');if(!(file instanceof File)||!file.size||file.size>10*1024*1024)throw new UserError('Bitte einen Beleg bis 10 MB auswählen.');
  const imported=form.get('metadata');const initial=typeof imported==='string'?validateData(JSON.parse(imported)):emptyData;
  const bytes=await file.arrayBuffer(),mime=sniffMime(new Uint8Array(bytes));const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  const existing=await db.prepare('SELECT * FROM ftg_receipts WHERE owner=? AND sha=?').bind(owner,sha).first<Row>();if(existing)return json({receipt:view(existing),duplicate:true});
  const rid=crypto.randomUUID(),filename=file.name.replace(/[\r\n\x00-\x1f]/g,'').slice(0,200)||'Beleg',now=new Date().toISOString();
  await bucket.put(rid,bytes,{httpMetadata:{contentType:mime}});
  /* Unbearbeitetes Handyfoto zusätzlich aufbewahren, wenn die App den Beleg automatisch bereinigt hat */
  const originalPhoto=form.get('original');if(originalPhoto instanceof File&&originalPhoto.size&&originalPhoto.size<=10*1024*1024){const ob=await originalPhoto.arrayBuffer();await bucket.put(rid+'/original',ob,{httpMetadata:{contentType:sniffMime(new Uint8Array(ob))}});}
  try{await db.batch([db.prepare('INSERT INTO ftg_receipts(id,owner,filename,mime,sha,data,created_at) VALUES(?,?,?,?,?,?,?)').bind(rid,owner,filename,mime,sha,JSON.stringify(initial),now),db.prepare('INSERT INTO ftg_receipt_events(id,receipt_id,owner,action,data,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),rid,owner,'uploaded',JSON.stringify({sha,filename}),now)]);}catch(error){await bucket.delete(rid);const race=await db.prepare('SELECT * FROM ftg_receipts WHERE owner=? AND sha=?').bind(owner,sha).first<Row>();if(race)return json({receipt:view(race),duplicate:true});throw error;}
  return json({receipt:view((await db.prepare(`SELECT r.*,${receiptDatevColumn},${scanColumn} FROM ftg_receipts r WHERE r.id=? AND r.owner=?`).bind(rid,owner).first<Row>())!)},201);
 }
 if(!id||!/^[a-z0-9-]{36}$/.test(id))throw new UserError('Beleg nicht gefunden.',404);
 const row=await db.prepare(`SELECT r.*,${receiptDatevColumn},${scanColumn} FROM ftg_receipts r WHERE r.id=? AND r.owner=?`).bind(id,owner).first<Row>();if(!row)throw new UserError('Beleg nicht gefunden.',404);
 if(action==='scanning'&&request.method==='GET'){const scanRow=await readScanRow(db,id),archives=await db.prepare('SELECT id,actor,created_at AS at FROM receipt_scan_archives WHERE receipt_id=? ORDER BY rowid DESC LIMIT 30').bind(id).all(),history=await db.prepare("SELECT action,created_at AS at,data FROM ftg_receipt_events WHERE receipt_id=? AND owner='office' AND action IN ('paper_released','paper_release_withdrawn','paper_destroyed') ORDER BY rowid DESC LIMIT 30").bind(id).all<{action:string;at:string;data:string}>();return json({policy:await currentScanPolicy(db),scan:scanSummary(scanRow),minimumRetention:minimumScanRetention(scanRow),archives:archives.results,history:history.results.map(e=>({action:e.action,at:e.at,actor:JSON.parse(e.data).actor,reason:JSON.parse(e.data).reason||''}))});}
 if(action==='scanning'&&request.method==='POST'){const raw=await request.json() as Record<string,unknown>,scanRow=await readScanRow(db,id);if(raw.action==='release')await releaseScanPaper(db,bucket,scanRow,raw,user.email);else await changeScanPaper(db,bucket,scanRow,raw,user.email);return json({scan:scanSummary(await readScanRow(db,id))});}
 if(action==='scan-archive'&&request.method==='GET'){const scan=scanSummary(await readScanRow(db,id)),archiveId=new URL(request.url).searchParams.get('archiveId')||scan.archiveId;if(!archiveId)throw new UserError('Noch kein Archivpaket vorhanden.',404);const zip=await verifiedScanArchive(db,bucket,archiveId,id);return new Response(zip,{headers:{'Content-Type':'application/zip','Content-Disposition':`attachment; filename="FTG-Scanarchiv-${id.slice(0,8)}.zip"`,'Cache-Control':'private, no-store'}});}
 if(action==='datev-status'&&request.method==='GET'){const events=await db.prepare("SELECT action,data,created_at AS at FROM ftg_receipt_events WHERE receipt_id=? AND owner=? AND action IN ('datev_received','datev_corrected') ORDER BY rowid DESC LIMIT 30").bind(id,owner).all<{action:string;data:string;at:string}>();return json({history:events.results.map(e=>({...e,data:JSON.parse(e.data)}))});}
 if(action==='datev-status'&&request.method==='POST'){const raw=await request.json() as Record<string,unknown>;await recordReceiptDatev(db,id,raw,user.email);return json({receipt:view((await db.prepare(`SELECT r.*,${receiptDatevColumn},${scanColumn} FROM ftg_receipts r WHERE r.id=? AND r.owner=?`).bind(id,owner).first<Row>())!)});}
 if(action==='file'&&request.method==='GET'){const variant=new URL(request.url).searchParams.get('variant');const key=variant==='clean'?id+'/clean':variant==='original'?id+'/original':id;let object=await bucket.get(key);if(!object&&variant==='original')object=await bucket.get(id);else if(!object&&variant)throw new UserError('Diese Fassung ist nicht vorhanden.',404);if(object&&variant)return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||'image/jpeg','Content-Disposition':'inline','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':'sandbox'}});if(!object)throw new UserError('Originaldatei nicht gefunden.',404);return new Response(object.body,{headers:{'Content-Type':row.mime,'Content-Disposition':`${new URL(request.url).searchParams.has('download')?'attachment':'inline'}; filename*=UTF-8''${encodeURIComponent(row.filename)}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox"}});}
 if(action==='clean'&&request.method==='POST'){
  /* Bereinigte Ansicht (Hintergrund entfernt) zusätzlich speichern. Die gespeicherte Belegdatei bleibt unverändert – auch bei geprüften Belegen. */
  const form=await request.formData();const file=form.get('file');if(!(file instanceof File)||!file.size||file.size>10*1024*1024)throw new UserError('Die bereinigte Ansicht darf höchstens 10 MB groß sein.');
  const bytes=await file.arrayBuffer(),mime=sniffMime(new Uint8Array(bytes));if(!mime.startsWith('image/'))throw new UserError('Bitte ein Bild senden.');
  await bucket.put(id+'/clean',bytes,{httpMetadata:{contentType:mime}});
  await db.prepare('INSERT INTO ftg_receipt_events(id,receipt_id,owner,action,data,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),id,owner,'cleaned_view',JSON.stringify({bytes:bytes.byteLength}),new Date().toISOString()).run();
  return json({cleaned:true});
 }
 if(action==='replace'&&request.method==='POST'){
  if(row.status!=='draft')throw new UserError('Nur ein ungeprüfter Entwurf kann neu zugeschnitten werden.',409);
  const form=await request.formData();const file=form.get('file');const revision=Number(form.get('revision'));if(revision!==row.revision)throw new UserError('Der Beleg wurde zwischenzeitlich geändert. Bitte neu laden.',409);
  if(!(file instanceof File)||!file.size||file.size>10*1024*1024)throw new UserError('Der zugeschnittene Beleg darf höchstens 10 MB groß sein.');
  const bytes=await file.arrayBuffer(),mime=sniffMime(new Uint8Array(bytes));const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  const duplicate=await db.prepare('SELECT id FROM ftg_receipts WHERE owner=? AND sha=? AND id<>?').bind(owner,sha,id).first<{id:string}>();if(duplicate)throw new UserError('Dieser zugeschnittene Beleg ist bereits vorhanden.',409);
  if(!await bucket.head(id+'/original')){const previous=await bucket.get(id);if(previous)await bucket.put(id+'/original',await previous.arrayBuffer(),{httpMetadata:{contentType:row.mime}});}
  const filename=file.name.replace(/[\r\n\x00-\x1f]/g,'').slice(0,200)||'Beleg.jpg',now=new Date().toISOString();await bucket.put(id,bytes,{httpMetadata:{contentType:mime}});
  const results=await db.batch([db.prepare('INSERT INTO ftg_receipt_events(id,receipt_id,owner,action,data,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),id,owner,'recropped',JSON.stringify({sha,filename}),now),db.prepare('UPDATE ftg_receipts SET filename=?,mime=?,sha=?,revision=revision+1 WHERE id=? AND owner=? AND revision=? AND status=?').bind(filename,mime,sha,id,owner,revision,'draft')]);
  if(!results[1].meta.changes)throw new UserError('Der Beleg wurde inzwischen geändert. Bitte neu laden.',409);return json({receipt:view((await db.prepare(`SELECT r.*,${receiptDatevColumn},${scanColumn} FROM ftg_receipts r WHERE r.id=? AND r.owner=?`).bind(id,owner).first<Row>())!)});
 }
 if(action==='book'&&request.method==='POST'){const row=await db.prepare("SELECT id,owner,filename,mime,data,status,revision FROM ftg_receipts WHERE id=? AND owner='office'").bind(id).first<{id:string;owner:string;filename:string;mime:string;data:string;status:string;revision:number}>();if(!row)throw new UserError('Beleg nicht gefunden.',404);const result=await bookReceipt(db,row,await request.json() as Record<string,unknown>);return json(result);}
 if(!action&&request.method==='DELETE'){
  if(row.status!=='draft')throw new UserError('Nur ein ungeprüfter Entwurf kann verworfen werden.',409);
  const raw=await request.json().catch(()=>({})) as {revision?:number};if(raw.revision!==row.revision)throw new UserError('Der Beleg wurde zwischenzeitlich geändert. Bitte neu laden.',409);
  const originals=await db.prepare('SELECT source_key FROM receipt_submissions WHERE receipt_id=?').bind(id).all<{source_key:string}>();
  const results=await db.batch([db.prepare('DELETE FROM receipt_submissions WHERE receipt_id=?').bind(id),db.prepare('DELETE FROM ftg_receipt_events WHERE receipt_id=? AND owner=?').bind(id,owner),db.prepare('DELETE FROM ftg_receipts WHERE id=? AND owner=? AND revision=? AND status=?').bind(id,owner,row.revision,'draft')]);
  if(!results[2].meta.changes)throw new UserError('Der Beleg wurde inzwischen geändert. Bitte neu laden.',409);
  await bucket.delete([id,id+'/original',id+'/clean']);for(const original of originals.results){if(original.source_key)await bucket.delete(original.source_key);}return json({deleted:true});
 }
 if(row.status==='booked')throw new UserError('Dieser Beleg ist bereits im Kassenbuch.',409);
 if(row.status==='confirmed')throw new UserError('Dieser Beleg ist bereits bestätigt und kann nicht überschrieben werden.',409);
 let data,status='draft',revision=row.revision,event='edited';
 if(action==='extract'&&request.method==='POST'){
  const key=await serverKey(keyEnv);
  if(!key)throw new UserError('Die automatische Erkennung ist noch nicht verbunden. Du kannst alle Angaben bereits manuell erfassen.',503);
  const previous=JSON.parse(row.data);if(previous.merchant||previous.gross||previous.date)throw new UserError('Dieser Entwurf enthält bereits Angaben. Bitte manuell weiterbearbeiten, damit nichts überschrieben wird.',409);
  const object=await bucket.get(id);if(!object)throw new UserError('Originaldatei nicht gefunden.',404);data=await extractReceipt(await object.arrayBuffer(),row.mime,row.filename,key);event='extracted';
 }else if(!action&&request.method==='PATCH'){
  const raw=await request.json() as Record<string,unknown>;if(raw.revision!==row.revision)throw new UserError('Der Beleg wurde zwischenzeitlich geändert. Bitte neu laden.',409);revision=raw.revision as number;data=validateData({...raw,warnings:JSON.parse(row.data).warnings},raw.confirm===true);status=raw.confirm===true?'confirmed':'draft';event=raw.confirm===true?'confirmed':'edited';
 }else throw new UserError('Aktion nicht verfügbar.',404);
 const serialized=JSON.stringify(data),now=new Date().toISOString();
 const results=await db.batch([db.prepare('INSERT INTO ftg_receipt_events(id,receipt_id,owner,action,data,created_at) SELECT ?,id,owner,?,?,? FROM ftg_receipts WHERE id=? AND owner=? AND revision=? AND status=?').bind(crypto.randomUUID(),event,serialized,now,id,owner,revision,'draft'),db.prepare('UPDATE ftg_receipts SET data=?,status=?,revision=revision+1 WHERE id=? AND owner=? AND revision=? AND status=?').bind(serialized,status,id,owner,revision,'draft')]);
 if(!results[1].meta.changes)throw new UserError('Der Beleg wurde inzwischen geändert. Bitte neu laden.',409);
 return json({receipt:view((await db.prepare(`SELECT r.*,${receiptDatevColumn},${scanColumn} FROM ftg_receipts r WHERE r.id=? AND r.owner=?`).bind(id,owner).first<Row>())!)});
 }catch(e){if(e instanceof UserError)return json({error:e.message},e.status);console.error('Receipt operation failed',{type:e instanceof Error?e.name:'unknown'});return json({error:'Speichern oder Laden war nicht möglich. Deine Eingaben bleiben erhalten. Bitte erneut versuchen.'},500);}}
export const GET=handle;export const POST=handle;export const PATCH=handle;export const DELETE=handle;
