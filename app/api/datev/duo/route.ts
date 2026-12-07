import { datevGate } from '@/lib/datev-policy';
import { rawDb } from "@/db";
import { env } from "cloudflare:workers";
import { cashCsv, isExportableCash, isStudentCash, metadata, period, type CashRow } from "@/lib/datev-cash";
import { claimCashPackage } from "@/lib/datev-cash-store";
import { exportZip } from "@/lib/export-zip";
import {cashEvidencePdf} from '@/lib/cash-evidence-pdf';
type Package = {id:string;package_no:string;period_from:string;period_to:string;cash_name:string;expected_count:number;total_cents:number;status:string;object_key:string;sha256:string;snapshot:string;created_at:string;confirmed_at:string;confirmation:string};
const error=(message:string,status=400)=>Response.json({error:message},{status});
const enc=new TextEncoder();
async function rows(from:string,to:string) { return (await rawDb().prepare("SELECT c.* FROM cash_entries c WHERE entry_date>=? AND entry_date<=? AND datev_status NOT IN ('übertragen','vorbereitet') AND NOT EXISTS(SELECT 1 FROM datev_cash_items i WHERE i.cash_id=c.id) ORDER BY entry_date,entry_no").bind(from,to).all<CashRow>()).results.filter(isExportableCash); }
export async function GET(request:Request) {
  try {
    const url=new URL(request.url),id=url.searchParams.get("id");
    if(id){
      const denied=await datevGate('cashTransfer');if(denied)return denied;
      const p=await rawDb().prepare("SELECT * FROM datev_cash_packages WHERE id=?").bind(id).first<Package>();
      if(!p)return error("Paket nicht gefunden.",404);
      const zip=url.searchParams.get("file")==="zip";
      const object=await env.DOCUMENTS.get(p.object_key+(zip?".zip":".csv"));
      if(!object)return error("Die gespeicherte Datei ist nicht verfügbar. Bitte keine neue Übergabe erzeugen; Paketnummer zur Klärung verwenden.",503);
      return new Response(object.body,{headers:{"content-type":zip?"application/zip":"text/csv; charset=utf-8","content-disposition":`attachment; filename="${p.package_no}.${zip?"zip":"csv"}"`,"cache-control":"private, no-store"}});
    }
    const from=url.searchParams.get("from")||"",to=url.searchParams.get("to")||"";period(from,to);
    const [available,packages,legacy]=await Promise.all([rows(from,to),rawDb().prepare("SELECT id,package_no,period_from,period_to,cash_name,expected_count,total_cents,status,sha256,created_at,confirmed_at,confirmation FROM datev_cash_packages ORDER BY created_at DESC LIMIT 100").all(),rawDb().prepare("SELECT COUNT(*) AS count FROM cash_entries c WHERE datev_status='übertragen' AND NOT EXISTS(SELECT 1 FROM datev_cash_items i WHERE i.cash_id=c.id)").first<{count:number}>()]);
    return Response.json({entries:available.map(r=>({id:r.id,date:r.entry_date,receiptNo:r.receipt_no||`FTG-K-${r.entry_no}`,description:r.description,amountCents:r.kind==="ausgabe"?-r.amount_cents:r.amount_cents,hasOriginal:!!metadata(r).receiptObjectKey})),packages:packages.results,legacyCount:legacy?.count||0},{headers:{"cache-control":"no-store"}});
  } catch(e){return error((e as Error).message||"Übergaben konnten nicht geladen werden.",500);}
}
export async function POST(request:Request) {
  const denied=await datevGate('cashTransfer');if(denied)return denied;
  let key="";let committed=false;
  try {
    const body=await request.json() as {id?:string;from?:string;to?:string;cashName?:string};
    const from=body.from||"",to=body.to||"",cashName=String(body.cashName||"").trim();period(from,to);
    if(!body.id||!/^[a-f0-9-]{36}$/.test(body.id)||!cashName||cashName.length>100)return error("Paketkennung und Name der DATEV-Zielkasse sind erforderlich.");
    const previous=await rawDb().prepare("SELECT id,period_from,period_to,cash_name FROM datev_cash_packages WHERE id=?").bind(body.id).first<Package>();
    if(previous){if(previous.period_from!==from||previous.period_to!==to||previous.cash_name!==cashName)return error("Diese Paketkennung gehört zu einer anderen Auswahl.",409);return Response.json({ok:true,id:previous.id});}
    const selected=await rows(from,to);
    if(!selected.length)return error("Keine neuen Kassenbewegungen in diesem Zeitraum.");
    if(selected.length>200)return error("Bitte einen kürzeren Zeitraum mit höchstens 200 Kassenbewegungen wählen.");
    const packageNo=`FTG-KASSE-${from.slice(0,7)}-${body.id}`;
    const csv=cashCsv(selected,from,to,packageNo),csvBytes=enc.encode(csv);
    const sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",csvBytes)),b=>b.toString(16).padStart(2,"0")).join("");
    const files:{name:string;bytes:Uint8Array}[]=[{name:packageNo+".csv",bytes:csvBytes}];
    const missing:string[]=[];let byteCount=csvBytes.length;
    for(const row of selected){
      const m=metadata(row);
      if(m.receiptObjectKey){const objectKey=String(m.receiptObjectKey),clean=!objectKey.includes("/")?await env.DOCUMENTS.get(objectKey+"/clean"):null,original=clean||await env.DOCUMENTS.get(objectKey);if(clean)m.receiptContentType="image/jpeg";if(!original)throw new Error(`Originalbeleg für K-${row.entry_no} fehlt. Bitte zuerst klären.`);const bytes=new Uint8Array(await original.arrayBuffer());byteCount+=bytes.length;if(byteCount>40*1024*1024)throw new Error("Belegpaket größer als 40 MB. Bitte Zeitraum verkleinern.");const extension=String(m.receiptContentType||original.httpMetadata?.contentType)==="application/pdf"?"pdf":String(m.receiptContentType||original.httpMetadata?.contentType)==="image/png"?"png":String(m.receiptContentType||original.httpMetadata?.contentType)==="image/webp"?"webp":"jpg";files.push({name:`Belege/K-${row.entry_no}.${extension}`,bytes});}
      else missing.push(row.receipt_no||`FTG-K-${row.entry_no}`);
    }
    // Internal evidence, not a fabricated signed original receipt or tax invoice.
    const studentRows=selected.filter(isStudentCash);if(studentRows.length)files.push({name:"Zahlungsnachweise.pdf",bytes:await cashEvidencePdf(studentRows)});
    const snapshot=JSON.stringify({packageNo,cashName,from,to,sha256,missingOriginalReceipts:missing,entries:selected},null,2);
    files.push({name:"Kontrollliste.json",bytes:enc.encode(snapshot)},{name:"Anleitung.txt",bytes:enc.encode(`Ziel: DATEV Unternehmen online / Kassenbuch online\nKasse: ${cashName}\nZeitraum: ${from} bis ${to}\nPaket: ${packageNo}\n\nZIP entpacken. Nur die CSV über Kassenübersicht > Optionen > Kassenbewegungen importieren im passenden Monat importieren. Kontrollsumme und Anzahl mit FTG vergleichen. Vorhandene Originale unter Belege gesondert über Belege online hochladen und zuordnen; diese ZIP ist KEIN DATEV-XML-Importpaket. Zahlungsnachweise.pdf enthält interne Nachweise, keine unterzeichneten Originalquittungen.\n\nWICHTIG: DATEV prüft diesen Import NICHT auf Duplikate. Dieselbe CSV niemals zweimal importieren. Bei Unsicherheit zuerst in DATEV prüfen. Danach in FTG den erfolgreichen Import bestätigen.\n\nOptionalfelder für Steuern und Gegenkonto sind bewusst leer. Zahlungszuordnung/Anzahlungen mit der Kanzlei abstimmen; Einnahmen nicht nochmals als Erlös buchen, wenn die Rechnung bereits gebucht wurde.\n\nOhne gespeichertes Original: ${missing.join(", ")||"keine"}\nOffizielle Anleitung: https://wissensplattform.apps.datev.de/help/document/1002367`)});
    const zip=exportZip(files);key=`datev-cash/${body.id}/${crypto.randomUUID()}`;
    await env.DOCUMENTS.put(key+".csv",csvBytes);await env.DOCUMENTS.put(key+".zip",zip);
    await claimCashPackage(rawDb(),{id:body.id,packageNo,from,to,cashName,objectKey:key,sha256,actor:request.headers.get("oai-authenticated-user-email")||"Büro",snapshot},selected);committed=true;
    return Response.json({ok:true,id:body.id,missingOriginalReceipts:missing},{status:201});
  }catch(e){console.error("DATEV cash package",e);return error("Paket konnte nicht erstellt werden: "+(e as Error).message,409);}
  finally{if(key&&!committed){
    // A lost database response can follow a successful commit. Never delete its files.
    try{const saved=await rawDb().prepare("SELECT id FROM datev_cash_packages WHERE object_key=?").bind(key).first();if(!saved)await env.DOCUMENTS.delete([key+".csv",key+".zip"]);}catch{/* Retain artifacts when commit outcome is uncertain. */}
  }}
}
export async function PATCH(request:Request){
  const denied=await datevGate('cashTransfer');if(denied)return denied;
  try{const b=await request.json() as {id?:string;confirmation?:string;confirmed?:boolean};const note=String(b.confirmation||"").trim();if(!b.id||b.confirmed!==true||note.length<5||note.length>500)return error("Erfolgreichen Import ausdrücklich bestätigen und eine Referenz oder Notiz angeben.");
    const p=await rawDb().prepare("SELECT * FROM datev_cash_packages WHERE id=?").bind(b.id).first<Package>();if(!p)return error("Paket nicht gefunden.",404);if(p.status==="imported")return Response.json({ok:true});
    await rawDb().batch([rawDb().prepare("UPDATE datev_cash_packages SET status='imported',confirmed_at=?,confirmed_by=?,confirmation=? WHERE id=? AND status='prepared'").bind(new Date().toISOString(),request.headers.get("oai-authenticated-user-email")||"Büro",note,b.id),rawDb().prepare("UPDATE cash_entries SET datev_status='übertragen' WHERE id IN (SELECT cash_id FROM datev_cash_items WHERE package_id=?) AND EXISTS(SELECT 1 FROM datev_cash_packages WHERE id=? AND status='imported')").bind(b.id,b.id)]);return Response.json({ok:true});
  }catch{return error("Importbestätigung konnte nicht gespeichert werden.",500);}
}
