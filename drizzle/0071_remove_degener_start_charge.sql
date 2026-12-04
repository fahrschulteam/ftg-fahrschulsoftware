-- Explicit user-requested removal of the single erroneous own-start-cost price.
-- No student service entries, invoices, payments or standard prices are changed.
DELETE FROM price_catalog
WHERE description = 'Verlängerung Lehrmaterial Degener'
  AND source = 'Eigene Startkosten'
  AND category LIKE 'aufnahme_%'
  AND effective_from = '2026-10-25'
  AND gross_amount_cents = 4500
  AND tax_rate = 7;
