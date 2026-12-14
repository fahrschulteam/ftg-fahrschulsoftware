-- Nutzfahrzeugklassen (C, CE, C1, C1E, T und alle D-Klassen) sind umsatzsteuerfrei nach § 4 Nr. 21 UStG
-- (Entscheidung Thorsten Gels, 14.12.2026). Alle Preise dieser Klassen auf 0 % setzen.
-- Die Bruttopreise bleiben unverändert: der Kunde zahlt denselben Betrag, er enthält nur keine Umsatzsteuer mehr.
UPDATE price_catalog
SET tax_rate = 0, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE profile IN ('C', 'CE', 'C1', 'C1E', 'T', 'D', 'DE', 'D1', 'D1E') AND tax_rate <> 0;
