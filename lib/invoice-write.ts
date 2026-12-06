import { billingCutoffError } from './legacy-transition';
import { allocateCreditSql, settleReleasedInvoiceSql } from './credit-allocation';
import { rawDb } from '@/db';
import { discountItems, invoiceTotals, normalizeDiscounts, usedDiscounts } from './discounts';
import type { invoices, serviceEntries } from '@/db/schema';

export class InvoiceConflict extends Error {
  constructor(message?: string) { super(message || 'Leistungen oder Rechnungen wurden zwischenzeitlich geändert. Bitte die Übersicht aktualisieren. Es wurde kein neuer Entwurf aus diesem Vorgang gespeichert.'); }
}
export type InvoicePlan = {
  invoice: typeof invoices.$inferInsert;
  entries: (typeof serviceEntries.$inferSelect)[];
  blockExistingDraft?: boolean;
};

// D1 batch is one transaction. All eligibility checks happen inside the first
// INSERT, not in a preceding read. Every subsequent write depends on that INSERT.
// Thus concurrent requests cannot both claim a service, and any SQL error rolls
// back every invoice and assignment in this run.
export async function createInvoicesAtomically(plans: InvoicePlan[]) {
  if (!plans.length) return;
  const db = rawDb();
  for (const plan of plans) {
    const row = await db.prepare('SELECT data FROM students WHERE id=?').bind(plan.invoice.studentId).first<{data:string}>();
    if (!row) throw new InvoiceConflict();
    const studentData = JSON.parse(row.data||'{}');
    const error = billingCutoffError(studentData, plan.entries.length ? plan.entries.map(e=>e.serviceDate) : [plan.invoice.serviceDate||'']);
    if (error) throw new InvoiceConflict(error);
    // Vereinbarte Rabatte als eigene Rechnungszeilen ergänzen.
    const discounts = normalizeDiscounts(studentData.discounts);
    if (discounts.length && plan.entries.length) {
      const previous = (await db.prepare("SELECT items FROM invoices WHERE student_id=? AND status<>'storniert'").bind(plan.invoice.studentId).all<{items:string}>()).results.map(r => r.items);
      const extra = discountItems(discounts, plan.entries, usedDiscounts(previous), new Date().toISOString().slice(0,10));
      if (extra.length) {
        const base = (JSON.parse(plan.invoice.items || '[]') as Array<{quantity:number;unitPriceCents:number;taxRate:number;discountId?:string}>).filter(i => !i.discountId);
        const all = [...base, ...extra];
        plan.invoice.items = JSON.stringify(all);
        Object.assign(plan.invoice, invoiceTotals(all));
      }
    }
  }
  const entries = plans.flatMap(p => p.entries);
  if (new Set(entries.map(e => e.id)).size !== entries.length) throw new InvoiceConflict();
  if (plans.some(p => p.entries.some(e => e.studentId !== p.invoice.studentId))) throw new InvoiceConflict();
  const snapshots = JSON.stringify(entries.map(e => ({
    id: e.id, studentId: e.studentId, description: e.description,
    quantity: e.quantity, unitPriceCents: e.unitPriceCents, taxRate: e.taxRate,
    serviceDate: e.serviceDate, updatedAt: e.updatedAt,
  })));
  const blockedStudents = JSON.stringify(plans.filter(p => p.blockExistingDraft).map(p => p.invoice.studentId));
  const billingPlans = JSON.stringify(plans.map(p=>({studentId:p.invoice.studentId, dates:p.entries.length?p.entries.map(e=>e.serviceDate):[p.invoice.serviceDate||'']})));
  const firstId = plans[0].invoice.id;
  const gate = `
    (SELECT COUNT(*) FROM json_each(?) j JOIN service_entries s ON s.id=json_extract(j.value,'$.id')
     WHERE s.student_id=json_extract(j.value,'$.studentId') AND s.status='offen' AND s.invoice_id IS NULL
       AND s.description=json_extract(j.value,'$.description') AND s.quantity=json_extract(j.value,'$.quantity')
       AND s.unit_price_cents=json_extract(j.value,'$.unitPriceCents') AND s.tax_rate=json_extract(j.value,'$.taxRate')
       AND s.service_date=json_extract(j.value,'$.serviceDate') AND s.updated_at=json_extract(j.value,'$.updatedAt'))=?
    AND NOT EXISTS (SELECT 1 FROM json_each(?) p JOIN students st ON st.id=json_extract(p.value,'$.studentId')
      WHERE (COALESCE(json_extract(st.data,'$.legacySourceId'),'')<>'' AND COALESCE(json_extract(st.data,'$.legacyTransition.cutoff'),'')='')
       OR (COALESCE(json_extract(st.data,'$.legacyTransition.cutoff'),'')<>'' AND EXISTS(SELECT 1 FROM json_each(p.value,'$.dates') d WHERE d.value='' OR d.value<json_extract(st.data,'$.legacyTransition.cutoff'))))
    AND NOT EXISTS (SELECT 1 FROM invoices WHERE status='entwurf' AND student_id IN (SELECT value FROM json_each(?)))`;
  const statements: D1PreparedStatement[] = [];
  const invoiceStatementIndexes: number[] = [];
  for (const [index, plan] of plans.entries()) {
    const i = plan.invoice;
    const columns = ['id','invoice_no','student_id','recipient','recipient_address','issue_date','service_date','items','net_amount_cents','tax_amount_cents','gross_amount_cents','due_date','status','datev_status','notes','paid_at','created_at','updated_at'];
    const values = [i.id,i.invoiceNo,i.studentId,i.recipient ?? '',i.recipientAddress ?? '',i.issueDate ?? '',i.serviceDate ?? '',i.items ?? '[]',i.netAmountCents ?? 0,i.taxAmountCents ?? 0,i.grossAmountCents ?? 0,i.dueDate ?? '', 'entwurf','nicht_bereit',i.notes ?? '',i.paidAt ?? '',i.createdAt!,i.updatedAt!];
    // Allocate inside the write transaction, including concurrent invoice runs.
    const prefix = `RE-${(i.issueDate || i.createdAt || '').slice(0,4)}-`;
    values.splice(1, 1);
    const numberSql = `(SELECT ? || printf('%07d', COALESCE(MAX(CAST(substr(invoice_no,9) AS INTEGER)),0)+1) FROM invoices WHERE substr(invoice_no,1,8)=? AND length(substr(invoice_no,9))>=7 AND substr(invoice_no,9) NOT GLOB '*[^0-9]*')`;
    invoiceStatementIndexes.push(statements.length);
    statements.push(db.prepare(`INSERT INTO invoices (${columns.join(',')}) SELECT ${columns.map((_,n) => n === 1 ? numberSql : '?').join(',')} WHERE ${index === 0 ? gate : 'EXISTS (SELECT 1 FROM invoices WHERE id=?)'} RETURNING invoice_no`)
      .bind(values[0], prefix, prefix, ...values.slice(1), ...(index === 0 ? [snapshots, entries.length, billingPlans, blockedStudents] : [firstId])));
    if (plan.entries.length) statements.push(db.prepare(`UPDATE service_entries SET status='in_rechnung_gestellt', invoice_id=?, updated_at=?
      WHERE id IN (SELECT value FROM json_each(?)) AND EXISTS (SELECT 1 FROM invoices WHERE id=?)`)
      .bind(i.id, i.updatedAt!, JSON.stringify(plan.entries.map(e => e.id)), firstId));
  }
  const result = await db.batch(statements);
  if (!result[0].meta.changes) throw new InvoiceConflict();
  plans.forEach((plan, index) => { plan.invoice.invoiceNo = (result[invoiceStatementIndexes[index]].results[0] as {invoice_no:string}).invoice_no; });
}

export async function changeInvoiceStatus(invoice: typeof invoices.$inferSelect, status: string) {
  if (invoice.status === 'storniert') {
    if (status === 'storniert') return {};
    throw new InvoiceConflict();
  }
  const db = rawDb(), now = new Date().toISOString();
  // Every issued invoice needs a separate correction document, including Light PDF/XML exports.
  const reversal = status === 'storniert' && invoice.status !== 'entwurf' && invoice.documentType !== 'storno';
  const reversalId = crypto.randomUUID();
  let reversalNo = `ST-${now.slice(0,4)}-${reversalId.slice(0,6).toUpperCase()}`;
  const batch = [db.prepare(`UPDATE invoices SET status=?, datev_status=?, updated_at=?
    WHERE id=? AND status=? AND updated_at=? AND datev_status=? AND datev_export_run_id=?
    ${reversal ? 'AND NOT EXISTS (SELECT 1 FROM invoices r WHERE r.related_invoice_id=?)' : ''}`)
    .bind(status, reversal ? invoice.datevStatus : status === 'offen' ? 'bereit' : 'nicht_bereit', now,
      invoice.id, invoice.status, invoice.updatedAt, invoice.datevStatus, invoice.datevExportRunId,
      ...(reversal ? [invoice.id] : []))];
  if (status === 'offen' && invoice.status === 'entwurf') {
    batch.push(db.prepare(allocateCreditSql).bind(invoice.studentId,invoice.id,now));
    batch.push(db.prepare(settleReleasedInvoiceSql).bind(now,invoice.id,now));
    batch.push(db.prepare("UPDATE service_entries SET status='bezahlt',updated_at=? WHERE invoice_id=? AND EXISTS(SELECT 1 FROM invoices WHERE id=? AND status='bezahlt')").bind(now,invoice.id,invoice.id));
  }
  if (reversal) {
    const items = JSON.parse(invoice.items || '[]') as Array<{quantity:number;description:string}>;
    batch.push(db.prepare(`INSERT INTO invoices (id,invoice_no,student_id,recipient,recipient_address,issue_date,service_date,items,net_amount_cents,tax_amount_cents,gross_amount_cents,due_date,status,datev_status,document_type,related_invoice_id,notes,created_at,updated_at)
      SELECT ?,(SELECT ? || printf('%07d',COALESCE(MAX(CAST(substr(invoice_no,9) AS INTEGER)),0)+1) FROM invoices WHERE substr(invoice_no,1,8)=? AND length(substr(invoice_no,9))>=7 AND substr(invoice_no,9) NOT GLOB '*[^0-9]*'),?,?,?,?,?,?,?,?,?,?,'storniert','bereit','storno',?,?,?,? WHERE changes()=1 RETURNING invoice_no`)
      .bind(reversalId,`ST-${now.slice(0,4)}-`,`ST-${now.slice(0,4)}-`,invoice.studentId,invoice.recipient,invoice.recipientAddress,now.slice(0,10),invoice.serviceDate || invoice.issueDate,
        JSON.stringify(items.map(i=>({...i,quantity:-Math.abs(i.quantity),description:`Storno zu ${invoice.invoiceNo}: ${i.description}`}))),
        -Math.abs(invoice.netAmountCents),-Math.abs(invoice.taxAmountCents),-Math.abs(invoice.grossAmountCents),now.slice(0,10),invoice.id,`Stornorechnung zu ${invoice.invoiceNo}`,now,now));
  }
  if (status === 'storniert') batch.push(db.prepare(`UPDATE service_entries SET status='offen', invoice_id=NULL, updated_at=?
    WHERE invoice_id=? AND EXISTS (SELECT 1 FROM invoices WHERE id=? AND status='storniert')`).bind(now,invoice.id,invoice.id));
  if (status === 'storniert') batch.push(db.prepare("INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents,created_at) SELECT 'release:'||p.id,p.bank_entry_id,p.invoice_id,-p.amount_cents,? FROM payment_allocations p WHERE p.invoice_id=? AND p.id LIKE 'credit:%' AND p.amount_cents>0 AND NOT EXISTS(SELECT 1 FROM cash_entries c WHERE 'cash:'||c.id=p.bank_entry_id AND EXISTS(SELECT 1 FROM cash_entries r WHERE r.id='storno:'||c.id)) AND NOT EXISTS(SELECT 1 FROM payment_allocations r WHERE r.id='release:'||p.id) AND EXISTS(SELECT 1 FROM invoices i WHERE i.id=p.invoice_id AND i.status='storniert')").bind(now,invoice.id));
  const result = await db.batch(batch);
  if (!result[0].meta.changes) throw new InvoiceConflict();
  if (reversal) reversalNo = (result[1].results[0] as {invoice_no:string}).invoice_no;
  return reversal ? {reversalInvoiceNo: reversalNo} : {};
}
