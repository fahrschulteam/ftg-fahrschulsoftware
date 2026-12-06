// Prüft die Rabattberechnung (Prozent, einmalig, je Einheit, Höchstbetrag, Zeitraum, Gruppen).
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync } from "node:fs";
const src = ts.transpileModule(readFileSync("lib/discounts.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
const m = await import("data:text/javascript," + encodeURIComponent(src));
const E = (id, kind, net, qty = 1, date = "2026-12-01", tax = 19) => ({ id, kind, description: kind, quantity: qty, unitPriceCents: net, taxRate: tax, serviceDate: date });
const entries = [E("a", "uebungsfahrt", 5462, 2), E("b", "B:grundbetrag", 25210), E("c", "praxispruefung", 10084)];
const D = (o) => m.normalizeDiscounts([{ reason: "Test", groups: ["fahrstunden"], ...o }], true)[0];
const gross = (items) => items.reduce((s, i) => s + Math.round(i.quantity * i.unitPriceCents * 1.19), 0);
// 10 % auf Fahrstunden: 2 × 65 € brutto = 130 € -> 13 €
let it = m.discountItems([D({ kind: "percent", value: 10 })], entries, new Map(), "2026-12-06");
assert.equal(it.length, 1); assert.ok(Math.abs(gross(it) + 1300) <= 1, String(gross(it))); assert.ok(it[0].description.startsWith("Rabatt Test"));
// Gruppe Grundbetrag erkennt Klassenpräfix
it = m.discountItems([D({ kind: "percent", value: 10, groups: ["grundbetrag"] })], entries, new Map(), "2026-12-06");
assert.ok(Math.abs(gross(it) + 3000) <= 1);
// einmalig 100 € auf alles außer Prüfung, danach verbraucht
const once = D({ kind: "once", value: 10000, groups: ["fahrstunden", "grundbetrag"] });
it = m.discountItems([once], entries, new Map(), "2026-12-06"); assert.ok(Math.abs(gross(it) + 10000) <= 1);
const used = m.usedDiscounts([JSON.stringify(it)]); assert.ok(Math.abs(used.get(once.id) - 10000) <= 1);
assert.equal(m.discountItems([once], entries, used, "2026-12-06").length, 0);
// je Einheit 5 € mit Höchstbetrag 8 €
it = m.discountItems([D({ kind: "per_unit", value: 500, maxCents: 800 })], entries, new Map(), "2026-12-06"); assert.ok(Math.abs(gross(it) + 800) <= 1);
// Zeitraum: Leistung vor Beginn zählt nicht
assert.equal(m.discountItems([D({ kind: "percent", value: 10, validFrom: "2026-12-05" })], entries, new Map(), "2026-12-06").length, 0);
// abgelaufen
assert.equal(m.discountItems([D({ kind: "percent", value: 10, validTo: "2026-12-02" })], entries, new Map(), "2026-12-06").length, 0);
// nie mehr als 100 % auch bei zwei Rabatten
it = m.discountItems([D({ kind: "percent", value: 80 }), D({ kind: "percent", value: 50 })], entries, new Map(), "2026-12-06");
assert.ok(Math.abs(gross(it) + 13000) <= 2, String(gross(it)));
// ungültige Eingaben
assert.throws(() => m.normalizeDiscounts([{ kind: "percent", value: 120, reason: "x", groups: ["fahrstunden"] }], true));
assert.throws(() => m.normalizeDiscounts([{ kind: "percent", value: 10, reason: "", groups: ["fahrstunden"] }], true));
console.log("discounts ok");
const exact = m.discountItems([D({ kind: "percent", value: 10 })], entries, new Map(), "2026-12-06")[0];
assert.equal(Math.round(exact.quantity * exact.unitPriceCents * 1.19), -1300);
console.log("discounts exact ok");
