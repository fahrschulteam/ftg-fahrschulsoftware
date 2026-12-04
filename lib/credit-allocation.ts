// Run only within the same transaction as the guarded invoice release.
// changes() is the immediately preceding compare-and-swap invoice UPDATE.
export const allocateCreditSql = `
INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents,created_at)
WITH eligible AS (
 SELECT c.id,c.entry_date,
 c.amount_cents-COALESCE((SELECT SUM(p.amount_cents) FROM payment_allocations p WHERE p.bank_entry_id='cash:'||c.id),0) AS available
 FROM cash_entries c
 WHERE c.kind='einnahme' AND json_extract(CASE WHEN json_valid(c.note) THEN c.note ELSE '{}' END,'$.customerId')=?
 AND NOT EXISTS (SELECT 1 FROM cash_entries r WHERE r.id='storno:'||c.id)
), sources AS (
 SELECT *,COALESCE(SUM(available) OVER (ORDER BY entry_date,id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS prior
 FROM eligible WHERE available>0
), target AS (
 SELECT id,MAX(0,gross_amount_cents-COALESCE((SELECT SUM(amount_cents) FROM payment_allocations WHERE invoice_id=invoices.id),0)) AS remaining
 FROM invoices WHERE id=? AND status='offen'
)
SELECT 'credit:'||target.id||':'||sources.id,'cash:'||sources.id,target.id,MIN(available,remaining-prior),?
FROM sources,target WHERE remaining>prior AND changes()=1
AND NOT EXISTS (SELECT 1 FROM payment_allocations p WHERE p.id='credit:'||target.id||':'||sources.id)`;

export const settleReleasedInvoiceSql = `UPDATE invoices SET
 status=CASE WHEN COALESCE((SELECT SUM(amount_cents) FROM payment_allocations WHERE invoice_id=invoices.id),0)>=gross_amount_cents THEN 'bezahlt'
 WHEN COALESCE((SELECT SUM(amount_cents) FROM payment_allocations WHERE invoice_id=invoices.id),0)>0 THEN 'teilbezahlt' ELSE 'offen' END,
 paid_at=CASE WHEN COALESCE((SELECT SUM(amount_cents) FROM payment_allocations WHERE invoice_id=invoices.id),0)>=gross_amount_cents THEN ? ELSE '' END
 WHERE id=? AND status='offen' AND updated_at=?`;
