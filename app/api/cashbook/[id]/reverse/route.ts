import { rawDb } from "@/db";
import { dateValid, metadata, type CashRow } from "@/lib/datev-cash";
import { refreshInvoicePaymentState } from "@/lib/payments";
import { auditActor, writeAuditLog } from "@/lib/audit-log";
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const {id}=await params,b=await request.json() as {reason?:string;date?:string;confirmed?:boolean};
    const reason=String(b.reason||"").trim(),date=String(b.date||"");
    if(b.confirmed!==true||reason.length<5||reason.length>250||!dateValid(date)||date>new Date().toLocaleDateString("sv-SE"))return Response.json({error:"Korrekturgrund und gültiges Datum sind erforderlich."},{status:400});
    const db=rawDb(),row=await db.prepare("SELECT * FROM cash_entries WHERE id=?").bind(id).first<CashRow>();
    if(!row||metadata(row).reversalOf||String(row.id).startsWith("storno:"))return Response.json({error:"Diese Buchung ist selbst eine Gegenbuchung und kann nicht erneut storniert werden."},{status:400});
    const counterKind=row.kind==="einnahme"?"ausgabe":"einnahme";
    if(date<row.entry_date)return Response.json({error:"Korrekturdatum darf nicht vor dem ursprünglichen Zahlungsdatum liegen."},{status:400});
    async function refreshAffected(){const linked=await db.prepare("SELECT DISTINCT invoice_id FROM payment_allocations WHERE bank_entry_id=?").bind('cash:'+id).all<{invoice_id:string}>();for(const p of linked.results)await refreshInvoicePaymentState(p.invoice_id);}
    const reverseId=`storno:${id}`,m=metadata(row),existing=await db.prepare("SELECT id FROM cash_entries WHERE id=?").bind(reverseId).first();
    if(existing){await refreshAffected();return Response.json({ok:true,alreadyReversed:true});}
    const note=JSON.stringify({...m,receiptObjectKey:undefined,receiptFileName:undefined,reversalOf:id,reason,correctedBy:request.headers.get("oai-authenticated-user-email")||"Büro",correctedAt:new Date().toISOString()});
    const statements=[db.prepare("INSERT INTO cash_entries(id,entry_no,entry_date,kind,amount_cents,tax_rate,account,contra_account,receipt_no,description,note,status,locked_at) SELECT ?,COALESCE((SELECT MAX(entry_no) FROM cash_entries),0)+1,?,?,amount_cents,tax_rate,account,contra_account,? ,?,?,'offen','' FROM cash_entries WHERE id=?").bind(reverseId,date,counterKind,`SK-${row.entry_no}`,`Storno K-${row.entry_no}: ${reason}`.slice(0,120),note,id),db.prepare("INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents,created_at) SELECT 'storno-source:'||?||':'||invoice_id,?,invoice_id,-SUM(amount_cents),? FROM payment_allocations WHERE bank_entry_id=? GROUP BY invoice_id HAVING SUM(amount_cents)>0").bind(id,`cash:${reverseId}`,new Date().toISOString(),`cash:${id}`)];
    await db.batch(statements);await refreshAffected();
    const reversal=await db.prepare("SELECT * FROM cash_entries WHERE id=?").bind(reverseId).first<CashRow>();
    await writeAuditLog({entityType:"cash",entityId:id,action:"storniert",summary:`Kassenbuchung K-${row.entry_no} wurde per Gegenbuchung korrigiert.`,actor:auditActor(request),details:{reason,before:row,after:reversal}});
    return Response.json({ok:true});
  }catch{return Response.json({error:"Korrektur konnte nicht abgeschlossen werden. Bitte prüfen und erneut versuchen; es wird kein zweites Storno erzeugt."},{status:409});}
}
