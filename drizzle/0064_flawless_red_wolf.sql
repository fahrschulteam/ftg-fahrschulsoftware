ALTER TABLE `installment_receipts` ADD `bank_entry_id` text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE INDEX idx_installment_receipts_bank ON installment_receipts(bank_entry_id);
--> statement-breakpoint
CREATE UNIQUE INDEX idx_installment_receipts_bank_active ON installment_receipts(bank_entry_id,agreement_id) WHERE bank_entry_id<>'' AND reversed_at='';
--> statement-breakpoint
CREATE TRIGGER guard_bank_rate_receipt BEFORE INSERT ON installment_receipts WHEN NEW.bank_entry_id<>'' AND NEW.reversed_at='' BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bank_entries b JOIN installment_agreements p ON p.id=NEW.agreement_id WHERE b.id=NEW.bank_entry_id AND b.amount_cents>0 AND b.datev_status NOT IN ('vorbereitet','übertragen') AND p.basis='vorauszahlung' AND p.status IN ('aktiv','pausiert') AND NEW.payment_date=b.booking_date AND NEW.amount_cents>0 AND NEW.amount_cents<=b.amount_cents-COALESCE((SELECT SUM(amount_cents) FROM payment_allocations WHERE bank_entry_id=b.id),0)-COALESCE((SELECT SUM(amount_cents) FROM installment_receipts WHERE bank_entry_id=b.id AND reversed_at=''),0) AND NEW.amount_cents<=p.total_cents-COALESCE((SELECT SUM(amount_cents) FROM installment_receipts WHERE agreement_id=p.id AND reversed_at=''),0)) THEN RAISE(ABORT,'Bank payment or agreement balance changed') END;
END;
--> statement-breakpoint
CREATE TRIGGER guard_bank_invoice_allocation BEFORE INSERT ON payment_allocations WHEN EXISTS(SELECT 1 FROM bank_entries WHERE id=NEW.bank_entry_id AND amount_cents>0) BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bank_entries b JOIN invoices i ON i.id=NEW.invoice_id WHERE b.id=NEW.bank_entry_id AND b.datev_status NOT IN ('vorbereitet','übertragen') AND i.status IN ('offen','teilbezahlt') AND NEW.amount_cents>0 AND NEW.amount_cents<=b.amount_cents-COALESCE((SELECT SUM(amount_cents) FROM payment_allocations WHERE bank_entry_id=b.id),0)-COALESCE((SELECT SUM(amount_cents) FROM installment_receipts WHERE bank_entry_id=b.id AND reversed_at=''),0) AND NEW.amount_cents<=i.gross_amount_cents-COALESCE((SELECT SUM(amount_cents) FROM payment_allocations WHERE invoice_id=i.id),0)) THEN RAISE(ABORT,'Bank payment or invoice balance changed') END;
END;
--> statement-breakpoint
CREATE TRIGGER guard_bank_rate_reversal BEFORE UPDATE OF reversed_at ON installment_receipts WHEN OLD.bank_entry_id<>'' AND OLD.reversed_at='' AND NEW.reversed_at<>'' BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM bank_entries WHERE id=OLD.bank_entry_id AND datev_status IN ('vorbereitet','übertragen')) THEN RAISE(ABORT,'DATEV locked bank payment') END;
END;
