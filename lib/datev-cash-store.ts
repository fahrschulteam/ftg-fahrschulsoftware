import type { CashRow } from "./datev-cash";
export async function claimCashPackage(db:D1Database,p:{id:string;packageNo:string;from:string;to:string;cashName:string;objectKey:string;sha256:string;actor:string;snapshot:string},rows:CashRow[]) {
  const now=new Date().toISOString();
  const statements=[db.prepare("INSERT INTO datev_cash_packages(id,package_no,period_from,period_to,cash_name,expected_count,total_cents,status,object_key,sha256,snapshot,created_at,created_by) VALUES(?,?,?,?,?,?,?,'prepared',?,?,?,?,?)")
    .bind(p.id,p.packageNo,p.from,p.to,p.cashName,rows.length,rows.reduce((n,r)=>n+(r.kind==="ausgabe"?-r.amount_cents:r.amount_cents),0),p.objectKey,p.sha256,p.snapshot,now,p.actor)];
  for(const r of rows)statements.push(db.prepare("INSERT INTO datev_cash_items(cash_id,package_id) SELECT id,? FROM cash_entries WHERE id=? AND amount_cents=? AND entry_date=? AND kind=? AND note=? AND receipt_no=? AND description=? AND datev_status=? AND datev_status NOT IN ('übertragen','vorbereitet')")
    .bind(p.id,r.id,r.amount_cents,r.entry_date,r.kind,r.note,r.receipt_no,r.description,r.datev_status));
  // CHECK constraint aborts the entire D1 batch if any source changed while preparing.
  statements.push(db.prepare("UPDATE datev_cash_packages SET verified=CASE WHEN (SELECT COUNT(*) FROM datev_cash_items WHERE package_id=?)=expected_count THEN 1 ELSE -1 END WHERE id=?").bind(p.id,p.id));
  statements.push(db.prepare("UPDATE cash_entries SET datev_status='vorbereitet',datev_export_run_id=? WHERE id IN (SELECT cash_id FROM datev_cash_items WHERE package_id=?)").bind(p.id,p.id));
  await db.batch(statements);
}
