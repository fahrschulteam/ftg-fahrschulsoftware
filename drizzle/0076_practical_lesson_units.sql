-- Practical instruction is recorded in 45-minute units. Keep issued invoice lines intact.
UPDATE student_events
SET quantity = duration_minutes / 45.0
WHERE kind IN ('gruppenfahrt','uebungsfahrt','grundfahraufgabe','ueberland','autobahn','dunkelheit','unterweisung','testfahrt','perfektionsfahrt','b197_schaltung','b197_test')
  AND duration_minutes > 0 AND quantity <> duration_minutes / 45.0;

UPDATE service_entries AS s
SET quantity = e.duration_minutes / 45.0
FROM student_events AS e
WHERE s.student_id = e.student_id
  AND s.appointment_id = COALESCE(e.appointment_id,e.id)
  AND s.status = 'offen' AND s.invoice_id IS NULL
  AND s.kind = e.kind
  AND e.kind IN ('gruppenfahrt','uebungsfahrt','grundfahraufgabe','ueberland','autobahn','dunkelheit','unterweisung','testfahrt','perfektionsfahrt','b197_schaltung','b197_test')
  AND e.duration_minutes > 0 AND s.quantity <> e.duration_minutes / 45.0;
