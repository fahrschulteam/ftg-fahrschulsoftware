import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { serviceQuantity } from "../lib/student-record.ts";
import { groupInvoiceLines } from "../lib/invoice-lines.ts";

test("Übungsfahrt und B197-Schaltung nach Dauer zum vereinbarten Bruttopreis abrechnen", () => {
  for (const [kind, minutes, units, gross] of [
    ["uebungsfahrt", 135, 3, 22800],
    ["b197_schaltung", 90, 2, 15200],
    ["autobahn", 45, 1, 7600],
    ["pruefungsfahrt", 90, 1, 7600],
  ]) {
    const quantity = serviceQuantity({ kind, durationMinutes: minutes, quantity: 1 });
    assert.equal(quantity, units);
    const [line] = groupInvoiceLines([{ description: kind, quantity, unitPriceCents: 7600 / 1.19, taxRate: 19 }]);
    assert.equal(line.grossCents, gross);
  }
});

test("Alte Mengen einmalig berichtigen und abgerechnete Leistungen schützen", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`CREATE TABLE student_events(id, student_id, appointment_id, kind, duration_minutes, quantity);
      CREATE TABLE service_entries(student_id, appointment_id, kind, status, invoice_id, quantity);`);
    for (const [id, appointment, kind, duration, status, invoice] of [
      ["a", null, "uebungsfahrt", 135, "offen", null],
      ["b", "termin", "b197_schaltung", 90, "offen", null],
      ["c", null, "uebungsfahrt", 135, "abgerechnet", "rechnung"],
      ["d", null, "uebungsfahrt", 90, "offen", "rechnung"],
      ["e", null, "pruefungsfahrt", 90, "offen", null],
    ]) {
      db.prepare("INSERT INTO student_events VALUES (?,1,?,?,?,1)").run(id, appointment, kind, duration);
      db.prepare("INSERT INTO service_entries VALUES (1,?,?,?,?,1)").run(appointment ?? id, kind, status, invoice);
    }
    const migration = readFileSync(new URL("../drizzle/0076_practical_lesson_units.sql", import.meta.url), "utf8");
    for (let run = 0; run < 2; run++) {
      db.exec(migration);
      const rows = db.prepare("SELECT quantity FROM service_entries ORDER BY rowid").all();
      assert.deepEqual(rows.map(row => row.quantity), [3,2,1,1,1]);
    }
  } finally { db.close(); }
});
