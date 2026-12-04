// Führt alle Tests in tests/ aus und zeigt eine kurze Zusammenfassung.
// Aufruf: npm test
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

// Tests, die einen laufenden Entwicklungsserver oder den Windows-PC brauchen.
const needsServer = new Set(["invoice-requests.mjs", "lesson-signature.mjs", "record-api.mjs"]);
const files = readdirSync("tests").filter((f) => /\.(c|m)js$/.test(f) && !needsServer.has(f)).sort();
let failed = [];
for (const file of files) {
  const run = spawnSync(process.execPath, [`tests/${file}`], { encoding: "utf8", timeout: 180_000 });
  if (run.status === 0) process.stdout.write(`✓ ${file}\n`);
  else { failed.push(file); process.stdout.write(`✗ ${file}\n${(run.stderr || run.stdout).split("\n").slice(0, 6).join("\n")}\n`); }
}
console.log(`\n${files.length - failed.length} von ${files.length} Tests bestanden.`);
if (failed.length) { console.log("Fehlgeschlagen:", failed.join(", ")); process.exitCode = 1; }
