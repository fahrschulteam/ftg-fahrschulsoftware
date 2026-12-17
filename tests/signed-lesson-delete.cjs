// Unterschriebene Fahrstunde löschen: nur mit Begründung, nur unberechnet, nicht bei Fahrtenbuch-Fahrt
const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite');
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(`CREATE TABLE appointments (id TEXT PRIMARY KEY, type TEXT, student_id TEXT, appointment_date TEXT, status TEXT, instructor TEXT);
CREATE TABLE mobile_attendance (id TEXT PRIMARY KEY, appointment_id TEXT, student_id TEXT, status TEXT, signed_at TEXT, snapshot TEXT);
CREATE TABLE service_entries (id TEXT PRIMARY KEY, appointment_id TEXT, status TEXT, invoice_id TEXT);
CREATE TABLE student_events (id TEXT PRIMARY KEY, appointment_id TEXT);
CREATE TABLE vehicle_trips (id TEXT PRIMARY KEY, appointment_id TEXT);
CREATE TABLE ride_alongs (id TEXT PRIMARY KEY, appointment_id TEXT, student_id TEXT, signed_at TEXT);`);
sqlite.exec(fs.readFileSync('drizzle/0084_signed_lesson_deletions.sql', 'utf8'));
const stmt = (sql) => { let args = []; const s = { bind: (...a) => { args = a; return s; }, first: async () => sqlite.prepare(sql).get(...args) ?? null, all: async () => ({ results: sqlite.prepare(sql).all(...args) }), run: async () => sqlite.prepare(sql).run(...args), exec: () => sqlite.prepare(sql).run(...args) }; return s; };
const DB = { prepare: stmt, batch: async (list) => { sqlite.exec('BEGIN'); try { list.forEach((s) => s.exec()); sqlite.exec('COMMIT'); } catch (e) { sqlite.exec('ROLLBACK'); throw e; } } };
const out = ts.transpileModule(fs.readFileSync('lib/signed-lesson-delete.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const lib = {}; new Function('exports', 'require', out)(lib, (m) => m === '@/db' ? { rawDb: () => DB } : require(m));
const ins = (t, row) => sqlite.prepare(`INSERT INTO ${t} (${Object.keys(row).join(',')}) VALUES (${Object.keys(row).map(() => '?').join(',')})`).run(...Object.values(row));
for (const id of ['a1', 'a2', 'a3']) { ins('appointments', { id, type: 'fahrstunde', student_id: 's', appointment_date: '2026-12-10', status: 'durchgeführt', instructor: 'Robin' }); ins('mobile_attendance', { id: id + ':s', appointment_id: id, student_id: 's', status: 'durchgeführt', signed_at: '2026-12-10T10:00', snapshot: '{}' }); ins('student_events', { id: 'e' + id, appointment_id: id }); }
ins('service_entries', { id: 'x1', appointment_id: 'a1', status: 'offen', invoice_id: null });
ins('service_entries', { id: 'x2', appointment_id: 'a2', status: 'berechnet', invoice_id: 'R-1' });
ins('vehicle_trips', { id: 't3', appointment_id: 'a3' });
(async () => {
  assert.equal((await lib.deleteSignedLesson('a1', 'kurz', 'x', DB)).status, 400);
  assert.equal((await lib.deleteSignedLesson('a2', 'Doppelt angelegt, bitte entfernen', 'x', DB)).status, 409); // berechnet
  assert.equal((await lib.deleteSignedLesson('a3', 'Doppelt angelegt, bitte entfernen', 'x', DB)).status, 409); // Fahrtenbuch
  assert.ok((await lib.deleteSignedLesson('a1', 'Doppelt angelegt, bitte entfernen', 'Robin', DB)).ok);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM appointments WHERE id='a1'").get().n, 0);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM service_entries WHERE appointment_id='a1'").get().n, 0);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM student_events WHERE appointment_id='a1'").get().n, 0);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM mobile_attendance WHERE appointment_id='a1'").get().n, 0);
  const log = sqlite.prepare("SELECT * FROM signed_lesson_deletions").get(); assert.equal(log.reason, 'Doppelt angelegt, bitte entfernen'); assert.match(log.snapshot, /"service"/);
  console.log('signed-lesson-delete ok');
})().catch((e) => { console.error(e); process.exit(1); });
