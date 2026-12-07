import {UserError, validateData} from './receipt';

type ReceiptRow={id:string;owner:string;filename:string;mime:string;data:string;status:string;revision:number};
export function bookingDetails(row:ReceiptRow,raw:Record<string,unknown>){
  const data=validateData(JSON.parse(row.data),true);
  if(row.status!=='confirmed')throw new UserError('Bitte zuerst die Belegangaben prüfen und bestätigen.',409);
  if(raw.revision!==row.revision)throw new UserError('Der Beleg wurde geändert. Bitte neu laden.',409);
  const reimbursement=raw.cashSource==='reimbursement';
  if(data.currency!=='EUR'||(!reimbursement&&data.payment!=='cash'))throw new UserError('Nur in EUR bar bezahlte Belege oder bar erstattete Auslagen können ins Kassenbuch übernommen werden.');
  if(raw.businessCash!==true)throw new UserError('Bitte bestätigen, dass das Geld aus der betrieblichen Bargeldkasse genommen wurde.');
  const entryDate=String(raw.entryDate||'');
  validateData({...data,date:entryDate},true);
  if(entryDate>new Date().toISOString().slice(0,10))throw new UserError('Eine Kassenbewegung darf nicht in der Zukunft liegen.');
  const account=String(raw.account||'').trim(),contraAccount=String(raw.contraAccount||'').trim();
  if((account&&!/^\d{4,8}$/.test(account))||(contraAccount&&!/^\d{4,8}$/.test(contraAccount))||(account&&account===contraAccount))throw new UserError('Konten bitte als Kontonummern (4–8 Ziffern) eintragen oder leer lassen; die Kanzlei kontiert dann.');
  const taxRate=Number(raw.taxRate);
  if(raw.taxRate===''||raw.taxRate===undefined||![0,7,19].includes(taxRate))throw new UserError('Bitte den Umsatzsteuersatz bewusst auswählen.');
  const amountCents=Math.round(Number(data.gross)*100),vatCents=Math.round(Number(data.vat||0)*100);
  if(taxRate>0&&!data.vat)throw new UserError('Ohne ausgewiesene Umsatzsteuer bitte die steuerliche Zuordnung prüfen.');
  if(Math.abs(vatCents-Math.round(amountCents*taxRate/(100+taxRate)))>2)throw new UserError('Steuerbetrag und Steuersatz passen nicht zusammen. Bei gemischten Steuersätzen bitte eine Aufteilung im Kassenbuch vornehmen.');
  return {data,entryDate,account,contraAccount,taxRate,amountCents,reimbursement,payee:String(raw.payee||'').trim().slice(0,60)};
}

export async function bookReceipt(db:D1Database,row:ReceiptRow,raw:Record<string,unknown>){
  const cashId='beleg-'+row.id;
  const existing=await db.prepare('SELECT id FROM cash_entries WHERE id=?').bind(cashId).first();
  if(existing)return {cashEntryId:cashId,alreadyBooked:true};
  const b=bookingDetails(row,raw);
  const cash=await db.prepare('SELECT entry_date,kind,amount_cents,status FROM cash_entries ORDER BY entry_date,entry_no').all<{entry_date:string;kind:string;amount_cents:number;status:string}>();
  if(cash.results.some(e=>e.status==='festgeschrieben'&&e.entry_date>=b.entryDate))throw new UserError('Dieser Zeitraum ist bereits festgeschrieben. Bitte die Kassenführung prüfen.',409);
  const movements=[...cash.results,{entry_date:b.entryDate,kind:'ausgabe',amount_cents:b.amountCents,status:'offen'}].sort((a,c)=>a.entry_date.localeCompare(c.entry_date));
  let balance=0;for(const e of movements){balance+=e.kind==='einnahme'?e.amount_cents:-e.amount_cents;if(balance<0)throw new UserError('Die Übernahme würde einen negativen Kassenbestand ergeben oder die Kasse ist bereits negativ. Bitte zuerst den tatsächlichen Kassenbestand und die Einnahmen prüfen.');}
  const note=JSON.stringify({movementType:b.reimbursement?'auslagenerstattung':'barausgabe',payee:b.payee,receiptObjectKey:row.id,receiptFileName:row.filename,receiptContentType:row.mime,sourceReceiptId:row.id,note:b.data.notes});
  const results=await db.batch([
    db.prepare(`INSERT INTO cash_entries(id,entry_no,entry_date,kind,amount_cents,tax_rate,account,contra_account,receipt_no,description,note,status,locked_at)
      SELECT ?,COALESCE((SELECT MAX(entry_no) FROM cash_entries),0)+1,?,'ausgabe',?,?,?,?,?,?,?,'offen',''
      FROM ftg_receipts WHERE id=? AND owner=? AND revision=? AND status='confirmed'
      AND (SELECT COUNT(*) FROM cash_entries)=?
      AND NOT EXISTS(SELECT 1 FROM cash_entries WHERE status='festgeschrieben' AND entry_date>=?)
      AND NOT EXISTS(SELECT 1 FROM cash_entries WHERE id=?)`)
      .bind(cashId,b.entryDate,b.amountCents,b.taxRate,b.account,b.contraAccount,b.data.receiptNumber.slice(0,40),(b.reimbursement?`Auslagenerstattung ${b.payee||'Mitarbeiter'} · ${b.data.merchant} · ${b.data.category}`:b.data.merchant+' · '+b.data.category).slice(0,120),note,row.id,row.owner,row.revision,cash.results.length,b.entryDate,cashId),
    db.prepare("UPDATE ftg_receipts SET status='booked',revision=revision+1 WHERE id=? AND owner=? AND status='confirmed' AND EXISTS(SELECT 1 FROM cash_entries WHERE id=?)").bind(row.id,row.owner,cashId),
    db.prepare("INSERT OR IGNORE INTO ftg_receipt_events(id,receipt_id,owner,action,data,created_at) SELECT ?,id,owner,'booked',?,? FROM ftg_receipts WHERE id=? AND status='booked'").bind(cashId,JSON.stringify({cashEntryId:cashId}),new Date().toISOString(),row.id)
  ]);
  if(!results[0].meta.changes&&!await db.prepare('SELECT id FROM cash_entries WHERE id=?').bind(cashId).first())throw new UserError('Die Kasse wurde zwischenzeitlich geändert. Bitte erneut versuchen.',409);
  return {cashEntryId:cashId};
}
