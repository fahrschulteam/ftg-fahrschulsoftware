// Prüft die feste Reihenfolge der Rechnungspositionen.
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync } from "node:fs";
const src = ts.transpileModule(readFileSync("lib/invoice-lines.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
const { groupInvoiceLines } = await import("data:text/javascript," + encodeURIComponent(src));
const L = (d) => ({ description: d, quantity: 1, unitPriceCents: 100, taxRate: 19 });
const out = groupInvoiceLines(["Sonderfahrt", "Vorstellung praktische Prüfung", "Nachtfahrt", "Übungsfahrt · 45 Minuten", "Eintragung Begleiter BF 17", "Grundbetrag", "Autobahnfahrt", "Lernmaterial", "Fahrschüler-Unfallversicherung", "Ausnahmegenehmigung BF 17", "Vorstellung Theorieprüfung", "Überlandfahrt", "Zusendung Führerschein"].map(L)).map((l) => l.description);
assert.deepEqual(out, ["Grundbetrag", "Fahrschüler-Unfallversicherung", "Ausnahmegenehmigung BF 17", "Eintragung Begleiter BF 17", "Lernmaterial", "Übungsfahrt · 45 Minuten", "Überlandfahrt", "Autobahnfahrt", "Nachtfahrt", "Vorstellung Theorieprüfung", "Vorstellung praktische Prüfung", "Sonderfahrt", "Zusendung Führerschein"]);
console.log("invoice-line-order ok");
