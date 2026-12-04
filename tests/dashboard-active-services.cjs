const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

function load(file) {
  const filename = path.resolve(file);
  const loadedModule = new Module(filename, module);
  loadedModule.filename = filename;
  loadedModule.paths = module.paths;
  loadedModule._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, filename);
  return loadedModule.exports;
}

const { activeUnbilledServices } = load("lib/dashboard-finance.ts");
const services = [
  { studentId: "active", status: "offen", invoiceId: null, quantity: 2, unitPriceCents: 5000, taxRate: 19 },
  { studentId: "archived", status: "offen", invoiceId: null, quantity: 1, unitPriceCents: 8000, taxRate: 19 },
  { studentId: "active", status: "in_rechnung_gestellt", invoiceId: "invoice-1", quantity: 1, unitPriceCents: 9000, taxRate: 19 },
];

assert.deepEqual(
  activeUnbilledServices([
    { id: "active", status: "aktiv" },
    { id: "archived", status: "archiviert" },
  ], services),
  { count: 1, grossCents: 11900 },
  "Offene Leistungen archivierter Fahrschüler dürfen nicht in die Dashboard-Summe einfließen.",
);

assert.deepEqual(
  activeUnbilledServices([
    { id: "active", status: "aktiv" },
    { id: "archived", status: "aktiv" },
  ], services),
  { count: 2, grossCents: 21420 },
  "Nach Reaktivierung müssen unveränderte offene Leistungen automatisch wieder mitzählen.",
);

assert.equal(services.length, 3, "Die Auswertung darf Leistungen weder löschen noch verändern.");
console.log("PASS: Dashboard berücksichtigt offene Leistungen nur bei nicht archivierten Fahrschülern und zählt sie nach Reaktivierung wieder mit.");
