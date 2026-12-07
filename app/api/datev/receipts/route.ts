import {env} from 'cloudflare:workers';
import {headers} from 'next/headers';
import {isOfficeIdentity} from '@/lib/access-policy';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {exportZip} from '@/lib/export-zip';
import {receiptDatevAt,receiptDatevColumn,recordReceiptDatev} from '@/lib/receipt-datev-status';
import {UserError} from '@/lib/receipt';
import {datevDocumentGuid} from '@/lib/datev-invoice-xml';

// Belegbüro → DATEV Unternehmen online (Belege online, Rechnungseingang).
// Ins FTG-Kassenbuch gebuchte Barbelege (Status booked) laufen über die Kassenübergabe und sind hier ausgeschlossen.
// Es werden nur Belegbilder übergeben (document.xml, Belegtyp 1 = Rechnungseingang), keine Buchungssätze.
export const dynamic='force-dynamic';
type Row={id:string;filename:string;mime:string;sha:string;status:string;data:string;created_at:string;revision:number;submitted_by:string|null;datev_event:string|null};
type Pack={id:string;packageNo:string;format:'xml'|'files';from:string;to:string;ids:string[];count:number;totalCents:number;createdAt:string;createdBy:string;status:'prepared'|'confirmed'|'cancelled';confirmedAt?:string;confirmedBy?:string;confirmation?:string};
const PREFIX='receipt-datev-package:';
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const validDay=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const xml=(v:unknown)=>String(v??'').replace(/[^\u0009\u000A\u000D -퟿-�]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const ext:Record<string,string>={'image/jpeg':'jpg','image/png':'png','application/pdf':'pdf'};
function runtime(){const e=env as unknown as {DB?:D1Database;DOCUMENTS?:R2Bucket;FTG_ADMIN_EMAILS?:string};if(!e.DB||!e.DOCUMENTS)throw new UserError('Die Belegablage ist noch nicht verfügbar.',503);return {db:e.DB,bucket:e.DOCUMENTS};}
function parse(r:Row){let d:Record<string,string>={};try{d=JSON.parse(r.data);}catch{/* leere Angaben */}const gross=Math.round(Number(String(d.gross||'0').replace(',','.'))*100)||0;return {id:r.id,merchant:String(d.merchant||''),date:String(d.date||''),receiptNumber:String(d.receiptNumber||''),grossCents:gross,category:String(d.category||''),payment:String(d.payment||''),mime:r.mime,status:r.status,revision:r.revision,submittedBy:r.submitted_by||'',datevAt:receiptDatevAt(r.datev_event,r.sha)};}
async function packages(db:D1Database){const rows=(await db.prepare('SELECT value FROM app_settings WHERE key LIKE ? ORDER BY key').bind(PREFIX+'%').all<{value:string}>()).results;return rows.map(r=>{try{return JSON.parse(r.value) as Pack;}catch{return null;}}).filter((p):p is Pack=>!!p).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));}
async function receipts(db:D1Database){const rows=(await db.prepare(`SELECT r.id,r.filename,r.mime,r.sha,r.status,r.data,r.created_at,r.revision,${receiptDatevColumn},(SELECT group_concat(s.submitted_by, ', ') FROM receipt_submissions s WHERE s.receipt_id=r.id) AS submitted_by FROM ftg_receipts r WHERE r.owner='office' AND r.status='confirmed' ORDER BY r.created_at DESC LIMIT 3000`).all<Row>()).results;return rows.map(parse);}
const safe=(s:string)=>s.normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/ß/g,'ss').replace(/[^A-Za-z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'Beleg';
function documentXml(files:{guid:string;name:string}[],createdAt:string){
 return `<?xml version="1.0" encoding="UTF-8"?><archive xmlns="http://xml.datev.de/bedi/tps/document/v06.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" version="6.0" generatingSystem="FTG Fahrschulverwaltung"><header><date>${createdAt.slice(0,19)}</date><description>FTG Belegbuero Eingangsbelege</description></header><content>${files.map(f=>`<document guid="${f.guid}" type="1"><extension xsi:type="File" name="${xml(f.name)}"/></document>`).join('')}</content></archive>`;
}

async function handle(request:Request){try{
 const user=await getChatGPTUser();if(!user||!isOfficeIdentity(await headers(),(env as unknown as {FTG_ADMIN_EMAILS?:string}).FTG_ADMIN_EMAILS||''))return json({error:'Bitte zuerst anmelden.'},401);
 const origin=request.headers.get('origin');if(request.method!=='GET'&&origin&&origin!==new URL(request.url).origin)return json({error:'Anfrage von fremder Seite abgelehnt.'},403);
 const {db,bucket}=runtime(),url=new URL(request.url);
 if(request.method==='GET'){
  const id=url.searchParams.get('id');
  if(id){const p=(await packages(db)).find(x=>x.id===id);if(!p)throw new UserError('Paket nicht gefunden.',404);const object=await bucket.get(`datev-receipts/${p.id}.zip`);if(!object)throw new UserError('Paketdatei nicht gefunden.',404);return new Response(object.body,{headers:{'content-type':'application/zip','content-disposition':`attachment; filename="${p.packageNo}.zip"`,'cache-control':'private, no-store'}});}
  const from=url.searchParams.get('from'),to=url.searchParams.get('to');if(!validDay(from)||!validDay(to)||from>to)throw new UserError('Bitte einen gültigen Zeitraum wählen.');
  const packs=await packages(db),used=new Map<string,Pack>();for(const p of packs)if(p.status!=='cancelled')for(const rid of p.ids)used.set(rid,p);
  const allRows=await receipts(db),missingDate=allRows.filter(r=>!r.date&&!r.datevAt).length;const list=allRows.filter(r=>r.date>=from&&r.date<=to).map(r=>({...r,packageNo:used.get(r.id)?.packageNo||''})).sort((a,b)=>a.date.localeCompare(b.date));
  return json({receipts:list,packages:packs.slice(0,50),missingDate});
 }
 const body=await request.json() as Record<string,unknown>;const actor=user.email||'';
 if(request.method==='POST'){
  const from=body.from,to=body.to,format=body.format==='files'?'files':'xml';if(!validDay(from)||!validDay(to)||from>to)throw new UserError('Bitte einen gültigen Zeitraum wählen.');
  const ids=Array.isArray(body.ids)?body.ids.filter((x):x is string=>typeof x==='string'):[];if(!ids.length||ids.length>100)throw new UserError('Bitte 1 bis 100 Belege auswählen.');
  const packs=await packages(db),used=new Set(packs.filter(p=>p.status!=='cancelled').flatMap(p=>p.ids));
  const all=new Map((await receipts(db)).map(r=>[r.id,r]));const chosen=ids.map(id=>all.get(id));
  if(chosen.some(r=>!r))throw new UserError('Mindestens ein Beleg ist nicht mehr bestätigt. Bitte neu laden.',409);
  for(const r of chosen as NonNullable<typeof chosen[number]>[]){if(used.has(r.id))throw new UserError(`Beleg ${r.merchant||r.id} steckt bereits in einem Paket.`,409);if(r.datevAt)throw new UserError(`Beleg ${r.merchant||r.id} ist bereits als in DATEV übernommen bestätigt.`,409);if(!r.date||r.date<from||r.date>to)throw new UserError(`Beleg ${r.merchant||r.id} liegt nicht im gewählten Zeitraum.`,409);}
  const now=new Date().toISOString(),pid=crypto.randomUUID(),packageNo=`BELEGE-${now.slice(0,10).replaceAll('-','')}-${now.slice(11,16).replace(':','')}-${pid.slice(0,4).toUpperCase()}`;
  const enc=new TextEncoder(),files:{name:string;bytes:Uint8Array}[]=[],docs:{guid:string;name:string}[]=[],control=['Datum;Händler;Belegnummer;Betrag EUR;Kategorie;Eingereicht von;Datei'];let total=0;
  for(const r of chosen as NonNullable<typeof chosen[number]>[]){
   let object=await bucket.get(r.id+'/clean'),mime='image/jpeg';if(!object){object=await bucket.get(r.id);mime=r.mime;}
   if(!object)throw new UserError(`Belegdatei für ${r.merchant||r.id} fehlt.`,404);
   if(!ext[mime])throw new UserError(`Beleg ${r.merchant||r.id}: Dateityp ${mime} wird von DATEV nicht angenommen. Bitte im Belegbüro „Hintergrund entfernen“ ausführen (erzeugt ein JPG).`,409);
   const name=`${r.date}_${safe(r.merchant)}_${r.id.slice(0,8)}.${ext[mime]}`;files.push({name,bytes:new Uint8Array(await object.arrayBuffer())});docs.push({guid:await datevDocumentGuid(r.id),name});total+=r.grossCents;
   control.push([r.date,r.merchant,r.receiptNumber,(r.grossCents/100).toFixed(2).replace('.',','),r.category,r.submittedBy,name].map(v=>`"${String(v).replaceAll('"','""')}"`).join(';'));
  }
  if(format==='xml')files.unshift({name:'document.xml',bytes:enc.encode(documentXml(docs,now))});
  files.push({name:'Kontrollliste.csv',bytes:enc.encode('﻿'+control.join('\r\n'))},{name:'Anleitung.txt',bytes:enc.encode(`Paket: ${packageNo}\nZeitraum: ${from} bis ${to}\nBelege: ${docs.length}\nSumme: ${(total/100).toFixed(2).replace('.',',')} EUR\n\n${format==='xml'?'ZIP unverändert über DATEV Belegtransfer in das Verzeichnis für Rechnungseingang senden. Die document.xml kennzeichnet alle Belege als Rechnungseingang.':'ZIP entpacken und die Belegbilder in DATEV Belege online (Rechnungseingang) hochladen. Kontrollliste und Anleitung nicht hochladen.'}\nDanach in DATEV Anzahl und Beträge prüfen und in der FTG-Verwaltung die Übernahme bestätigen.\n`)});
  await bucket.put(`datev-receipts/${pid}.zip`,exportZip(files),{httpMetadata:{contentType:'application/zip'}});
  const pack:Pack={id:pid,packageNo,format,from,to,ids:(chosen as NonNullable<typeof chosen[number]>[]).map(r=>r.id),count:docs.length,totalCents:total,createdAt:now,createdBy:actor,status:'prepared'};
  await db.prepare('INSERT INTO app_settings(key,value,updated_at) VALUES (?,?,?)').bind(PREFIX+pid,JSON.stringify(pack),now).run();
  return json({ok:true,packageNo});
 }
 if(request.method==='PATCH'){
  const id=typeof body.id==='string'?body.id:'';const packs=await packages(db),p=packs.find(x=>x.id===id);if(!p)throw new UserError('Paket nicht gefunden.',404);if(p.status!=='prepared')throw new UserError('Dieses Paket ist bereits abgeschlossen.',409);
  if(body.action==='cancel'){p.status='cancelled';await db.prepare('UPDATE app_settings SET value=?,updated_at=? WHERE key=?').bind(JSON.stringify(p),new Date().toISOString(),PREFIX+p.id).run();await bucket.delete(`datev-receipts/${p.id}.zip`);return json({ok:true});}
  const note=typeof body.confirmation==='string'?body.confirmation.trim():'';if(body.confirmed!==true||note.length<10)throw new UserError('Bitte die Übernahme prüfen, bestätigen und eine Prüfnotiz (mindestens 10 Zeichen) eintragen.');
  const all=new Map((await receipts(db)).map(r=>[r.id,r]));
  for(const rid of p.ids){const r=all.get(rid);if(!r||r.datevAt)continue;await recordReceiptDatev(db,rid,{confirmed:true,received:true,revision:r.revision,reference:`${p.packageNo} · ${note}`.slice(0,160)},actor);}
  p.status='confirmed';p.confirmedAt=new Date().toISOString();p.confirmedBy=actor;p.confirmation=note.slice(0,500);
  await db.prepare('UPDATE app_settings SET value=?,updated_at=? WHERE key=?').bind(JSON.stringify(p),p.confirmedAt,PREFIX+p.id).run();
  return json({ok:true});
 }
 return json({error:'Methode nicht erlaubt.'},405);
}catch(e){if(e instanceof UserError)return json({error:e.message},e.status);console.error('datev receipts',e);return json({error:'Vorgang konnte nicht abgeschlossen werden. Bitte erneut versuchen.'},500);}}
export const GET=handle,POST=handle,PATCH=handle;
