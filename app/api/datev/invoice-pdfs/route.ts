import { env } from 'cloudflare:workers';
import { getDb, rawDb } from '@/db';
import { invoices } from '@/db/schema';
import { inArray } from 'drizzle-orm';
import { invoiceDocument } from '@/lib/invoice-document';
import { exportZip } from '@/lib/export-zip';
import { auditActor } from '@/lib/audit-log';
import { invoiceXml, documentXml, datevDocumentGuid } from '@/lib/datev-invoice-xml';
import { readInvoiceIssuer } from '@/lib/invoice-issuer';
type Package={id:string;package_no:string;period_from:string;period_to:string;object_key:string;sha256:string;invoice_count:number;total_cents:number;status:string;created_at:string;created_by:string;confirmed_at:string;confirmed_by:string;confirmation:string};
const failure=(error:string,status=400)=>Response.json({error},{status});
const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
function range(from:string,to:string){if(!validDate(from)||!validDate(to)||from>to)throw Error('Bitte einen gültigen Zeitraum wählen.');}
const csv=(s:unknown)=>'"'+String(s??'').replaceAll('"','""')+'"';
export async function GET(request:Request){
 try{
  const u=new URL(request.url),id=u.searchParams.get('id'),db=rawDb();
  if(id){const p=await db.prepare('SELECT * FROM datev_pdf_packages WHERE id=?').bind(id).first<Package>();if(!p)return failure('Paket nicht gefunden.',404);
   if(u.searchParams.get('file')==='control'){const rows=await db.prepare('SELECT invoice_no,gross_cents FROM datev_pdf_items WHERE package_id=? ORDER BY invoice_no').bind(id).all<{invoice_no:string;gross_cents:number}>();return new Response('\uFEFFPaket;Rechnungsnummer;Bruttobetrag EUR\r\n'+rows.results.map(r=>[p.package_no,r.invoice_no,(r.gross_cents/100).toFixed(2).replace('.',',')].map(csv).join(';')).join('\r\n'),{headers:{'content-type':'text/csv; charset=utf-8','content-disposition':`attachment; filename="${p.package_no}-Kontrollliste.csv"`,'cache-control':'private, no-store'}});}
   const file=await env.DOCUMENTS.get(p.object_key);if(!file)return failure('Gespeichertes Paket nicht verfügbar. Bitte Paketnummer zur Klärung verwenden.',503);return new Response(file.body,{headers:{'content-type':'application/zip','content-disposition':`attachment; filename="${p.package_no}.zip"`,'cache-control':'private, no-store','x-content-type-options':'nosniff'}});}
  const from=u.searchParams.get('from')||'',to=u.searchParams.get('to')||'';range(from,to);
  const [rows,packages,errors]=await Promise.all([
   db.prepare("SELECT i.id,i.invoice_no,i.recipient,i.issue_date,i.gross_amount_cents,i.status,i.document_type,i.related_invoice_id,p.package_no,p.created_at AS exported_at,p.confirmed_at,p.status AS pdf_status FROM invoices i LEFT JOIN datev_pdf_items x ON x.invoice_id=i.id LEFT JOIN datev_pdf_packages p ON p.id=x.package_id WHERE i.issue_date>=? AND i.issue_date<=? AND i.status<>'entwurf' ORDER BY i.issue_date,i.invoice_no LIMIT 501").bind(from,to).all(),
   db.prepare('SELECT id,format,package_no,period_from,period_to,invoice_count,total_cents,status,created_at,created_by,confirmed_at,confirmed_by,confirmation FROM datev_pdf_packages ORDER BY created_at DESC LIMIT 100').all(),
   db.prepare("SELECT a.id,a.entity_id,a.summary,a.created_at,EXISTS(SELECT 1 FROM datev_pdf_packages p WHERE p.id=a.entity_id) AS resolved FROM audit_logs a WHERE a.entity_type='datev' AND a.action='Belegexport fehlgeschlagen' ORDER BY a.created_at DESC LIMIT 30").all()]);
  return Response.json({invoices:rows.results,packages:packages.results,errors:errors.results},{headers:{'cache-control':'no-store'}});
 }catch(e){return failure((e as Error).message||'Belegexport nicht verfügbar.',503);}
}
export async function POST(request:Request){
 let objectKey='',attemptId='';
 try{
  const b=await request.json() as {id?:string;from?:string;to?:string;invoiceIds?:string[];format?:string};const id=b.id||'',from=b.from||'',to=b.to||'',format=b.format==='pdf'?'pdf':'xml';attemptId=id;range(from,to);
  if(!/^[a-f0-9-]{36}$/.test(id)||!Array.isArray(b.invoiceIds)||!b.invoiceIds.length||b.invoiceIds.length>100||b.invoiceIds.some(x=>typeof x!=='string'))return failure('Bitte 1 bis 100 Rechnungen auswählen.');
  const ids=[...new Set(b.invoiceIds)].sort();if(ids.length!==b.invoiceIds.length)return failure('Rechnungen wurden doppelt ausgewählt.');const db=rawDb();
  const old=await db.prepare('SELECT * FROM datev_pdf_packages WHERE id=?').bind(id).first<Package & {format:string}>();
  if(old){const entries=await db.prepare('SELECT invoice_id FROM datev_pdf_items WHERE package_id=? ORDER BY invoice_id').bind(id).all<{invoice_id:string}>();if(old.format!==format||old.period_from!==from||old.period_to!==to||JSON.stringify(entries.results.map(x=>x.invoice_id))!==JSON.stringify(ids))return failure('Paketkennung gehört zu einer anderen Auswahl.',409);return Response.json({id,packageNo:old.package_no,alreadyExported:true});}
  const rows=await getDb().select().from(invoices).where(inArray(invoices.id,ids));
  if(rows.length!==ids.length||rows.some(i=>i.status==='entwurf'||i.issueDate<from||i.issueDate>to))return failure('Auswahl enthält Entwürfe, fehlende Rechnungen oder Belege außerhalb des Zeitraums.',409);
  const claimed=await db.prepare('SELECT invoice_id FROM datev_pdf_items WHERE invoice_id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids)).all();if(claimed.results.length)return failure('Mindestens eine Rechnung ist bereits exportiert. Bitte das bestehende Paket erneut herunterladen.',409);
  const files:{name:string;bytes:Uint8Array}[]=[],control=['Rechnungsnummer;Datum;Empfänger;Bruttobetrag EUR;Rechnungsstatus'];let size=0;
  const encoder=new TextEncoder(),documents:{id:string;xmlFile:string;pdfFile:string}[]=[],issuer=format==='xml'?await readInvoiceIssuer():null;
  for(const i of rows){const name=`${i.invoiceNo.replace(/[^A-Za-z0-9_-]/g,'_')}_${i.id.replace(/[^A-Za-z0-9_-]/g,'_')}`;
   if(format==='xml'){
    const original=i.relatedInvoiceId?await db.prepare('SELECT invoice_no FROM invoices WHERE id=?').bind(i.relatedInvoiceId).first<{invoice_no:string}>():null;
    const xml=invoiceXml(i,issuer!,original?.invoice_no||'');files.push({name:name+'.xml',bytes:encoder.encode(xml)});documents.push({id:await datevDocumentGuid(i.id),xmlFile:name+'.xml',pdfFile:name+'.pdf'});
   }
   const bytes=await invoiceDocument({...i},new URL(request.url).origin);size+=bytes.byteLength;if(size>20*1024*1024)return failure('Paket größer als 20 MB. Bitte weniger Rechnungen auswählen.');files.push({name:name+'.pdf',bytes});control.push([i.invoiceNo,i.issueDate,i.recipient,(i.grossAmountCents/100).toFixed(2).replace('.',','),i.status].map(csv).join(';'));
  }
  if(format==='xml'){
   const settings=await db.prepare("SELECT value FROM app_settings WHERE key='datev_export_settings'").first<{value:string}>();let config={};try{config=JSON.parse(settings?.value||'{}');}catch{}
   files.push({name:'document.xml',bytes:encoder.encode(documentXml(documents,new Date().toISOString(),config))});
  }
  const packageNo=`FTG-BELEGE-${from}-${id}`;if(format==='pdf')files.push({name:'Kontrollliste.csv',bytes:encoder.encode('\uFEFF'+control.join('\r\n'))},{name:'Anleitung.txt',bytes:encoder.encode('DATEV Light: Rechnungsbelege, keine Buchungssätze.\r\nXML-Paket: ZIP unverändert über DATEV Belegtransfer in das vereinbarte Ausgangsrechnungsverzeichnis mit XML-Verarbeitung übertragen. Nur-PDF-Paket: entpacken und PDFs in Belege online hochladen. XML-Import mit Kanzlei zuerst testen. Nicht zusätzlich die enthaltenen PDFs separat hochladen. Kontrollliste und Anleitung sind keine DATEV-Importdateien.\r\nAnzahl, Rechnungsnummern und Beträge in DATEV abgleichen. Erst danach in FTG die Übernahme bestätigen.\r\nStornierte Originale und Stornobelege sind als solche zu prüfen. Eine erneute Paketdatei nicht ungeprüft nochmals importieren.\r\nPaket: '+packageNo)});
  const zip=exportZip(files),hash=await crypto.subtle.digest('SHA-256',zip.buffer as ArrayBuffer),sha=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  objectKey=`datev-invoice-pdfs/${id}/${crypto.randomUUID()}.zip`;await env.DOCUMENTS.put(objectKey,zip,{httpMetadata:{contentType:'application/zip'}});
  const now=new Date().toISOString(),actor=auditActor(request);const statements=[db.prepare("INSERT INTO datev_pdf_packages(format,id,package_no,period_from,period_to,object_key,sha256,invoice_count,total_cents,status,created_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,'exported',?,?)").bind(format,id,packageNo,from,to,objectKey,sha,rows.length,rows.reduce((n,i)=>n+i.grossAmountCents,0),now,actor)];
  for(const i of rows)statements.push(db.prepare("INSERT INTO datev_pdf_items(invoice_id,package_id,invoice_no,gross_cents) SELECT ?,CASE WHEN EXISTS(SELECT 1 FROM invoices WHERE id=? AND invoice_no=? AND status=? AND updated_at=? AND items=? AND gross_amount_cents=? AND recipient=? AND recipient_address=? AND issue_date=? AND due_date=? AND service_date=?) THEN ? ELSE NULL END,?,?").bind(i.id,i.id,i.invoiceNo,i.status,i.updatedAt,i.items,i.grossAmountCents,i.recipient,i.recipientAddress,i.issueDate,i.dueDate,i.serviceDate,id,i.invoiceNo,i.grossAmountCents));
  statements.push(db.prepare('INSERT INTO audit_logs(id,entity_type,entity_id,action,summary,details,actor,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),'datev',id,'PDF exportiert',`${packageNo}: ${rows.length} Rechnungs-PDFs bereitgestellt.`,JSON.stringify({invoiceIds:ids,sha256:sha}),actor,now));
  await db.batch(statements);objectKey='';return Response.json({id,packageNo},{status:201});
 }catch(e){if(objectKey){try{await env.DOCUMENTS.delete(objectKey);}catch{}}const message=(e instanceof Error?e.message:'Belegexport fehlgeschlagen').slice(0,500);try{await rawDb().prepare('INSERT INTO audit_logs(id,entity_type,entity_id,action,summary,details,actor,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),'datev',attemptId.slice(0,100),'Belegexport fehlgeschlagen',message,'{}',auditActor(request),new Date().toISOString()).run();}catch{}return failure(message.includes('constraint')||message.includes('SQL')?'Zeitgleiche Änderung oder bereits exportierter Beleg. Bitte Liste aktualisieren.':message,409);}
}
export async function PATCH(request:Request){
 try{const b=await request.json() as {id?:string;confirmed?:boolean;confirmation?:string};if(!b.id||b.confirmed!==true||typeof b.confirmation!=='string'||b.confirmation.trim().length<10)return failure('Übernahme in DATEV prüfen, bestätigen und Prüfnotiz eintragen.');const now=new Date().toISOString(),actor=auditActor(request),db=rawDb();
 const p=await db.prepare('SELECT id FROM datev_pdf_packages WHERE id=?').bind(b.id).first();if(!p)return failure('Paket nicht gefunden.',404);
 await db.batch([db.prepare("UPDATE datev_pdf_packages SET status='confirmed',confirmed_at=?,confirmed_by=?,confirmation=? WHERE id=? AND status='exported'").bind(now,actor,b.confirmation.trim().slice(0,500),b.id),db.prepare("INSERT INTO audit_logs(id,entity_type,entity_id,action,summary,details,actor,created_at) SELECT ?,?,?,?,?,?,?,? WHERE changes()=1").bind(crypto.randomUUID(),'datev',b.id,'PDF-Übernahme bestätigt','Übernahme der Rechnungsbelege in DATEV manuell bestätigt.',JSON.stringify({note:b.confirmation.trim().slice(0,500)}),actor,now)]);
 return Response.json({ok:true});}catch{return failure('Bestätigung nicht gespeichert.',503);}
}
