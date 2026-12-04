ALTER TABLE `installment_agreements` ADD `payment_reference` text DEFAULT '' NOT NULL;
--> statement-breakpoint
UPDATE installment_agreements SET payment_reference='Ratenzahlung ' || COALESCE((SELECT trim(first_name || ' ' || last_name) FROM students WHERE students.id=installment_agreements.student_id),'Fahrschüler') || ' ' || printf('%04d',(SELECT n FROM (SELECT id,row_number() OVER(ORDER BY created_at,id) n FROM installment_agreements) ranked WHERE ranked.id=installment_agreements.id));
--> statement-breakpoint
CREATE TABLE installment_reference_counter(id INTEGER PRIMARY KEY CHECK(id=1),value INTEGER NOT NULL CHECK(value BETWEEN 0 AND 9999));
--> statement-breakpoint
INSERT INTO installment_reference_counter(id,value) SELECT 1,count(*) FROM installment_agreements;
--> statement-breakpoint
CREATE UNIQUE INDEX idx_installment_payment_reference ON installment_agreements(payment_reference) WHERE payment_reference<>'';
--> statement-breakpoint
CREATE TRIGGER assign_installment_payment_reference AFTER INSERT ON installment_agreements BEGIN
 UPDATE installment_reference_counter SET value=value+1 WHERE id=1;
 UPDATE installment_agreements SET payment_reference='Ratenzahlung ' || COALESCE((SELECT trim(first_name || ' ' || last_name) FROM students WHERE students.id=NEW.student_id),'Fahrschüler') || ' ' || (SELECT printf('%04d',value) FROM installment_reference_counter WHERE id=1) WHERE id=NEW.id;
END;
--> statement-breakpoint
CREATE TRIGGER preserve_installment_payment_reference BEFORE UPDATE OF payment_reference ON installment_agreements WHEN OLD.payment_reference<>'' AND NEW.payment_reference<>OLD.payment_reference BEGIN
 SELECT RAISE(ABORT,'Payment reference is immutable');
END;
