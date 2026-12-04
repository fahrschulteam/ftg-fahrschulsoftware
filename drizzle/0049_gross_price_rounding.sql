-- Recover only demonstrably rounded, unbilled prices from their original gross-price snapshot.
-- SQLite INTEGER affinity accepts REAL values; no table rebuild is necessary.
INSERT INTO audit_logs(id,entity_type,entity_id,action,summary,details,actor,created_at)
SELECT 'gross-rounding-20261003:'||id,'service',id,'geändert','Rundungskorrektur: vereinbarter Bruttopreis bleibt unverändert.',
 json_object('studentId',student_id,'reason','Vorzeitige Netto-Cent-Rundung korrigiert','before',json_object('unitPriceCents',unit_price_cents),'after',json_object('unitPriceCents',gross_euros*100.0/(1+tax_rate/100.0))),
 'Systemkorrektur',strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM (SELECT *,CASE
 WHEN note LIKE 'Bruttopreis laut %' AND instr(note, '): ') > 0 THEN CAST(substr(note,instr(note, '): ')+3) AS REAL)
 WHEN note LIKE 'Übernommener Vertragspreis %' AND instr(note,' · brutto ') > 0 THEN CAST(substr(note,instr(note,' · brutto ')+10) AS REAL)
 WHEN note LIKE 'Bruttopreis: %' THEN CAST(substr(note,13) AS REAL)
 WHEN (note LIKE 'Bei der Aufnahme bestätigter Bruttopreis: %' OR note LIKE 'Bei der Anmeldung bestätigter Bruttopreis: %') THEN CAST(substr(note,instr(note,'Bruttopreis: ')+12) AS REAL)
 ELSE NULL END AS gross_euros FROM service_entries)
WHERE status='offen' AND invoice_id IS NULL AND gross_euros>0 AND tax_rate IN (7,19)
 AND unit_price_cents=ROUND(gross_euros*100.0/(1+tax_rate/100.0))
 AND ABS(unit_price_cents-gross_euros*100.0/(1+tax_rate/100.0))>0.000001
ON CONFLICT(id) DO NOTHING;
--> statement-breakpoint
UPDATE service_entries SET unit_price_cents=(SELECT json_extract(a.details,'$.after.unitPriceCents') FROM audit_logs a WHERE a.id='gross-rounding-20261003:'||service_entries.id),
 updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE status='offen' AND invoice_id IS NULL
 AND EXISTS(SELECT 1 FROM audit_logs a WHERE a.id='gross-rounding-20261003:'||service_entries.id AND json_extract(a.details,'$.before.unitPriceCents')=service_entries.unit_price_cents);
