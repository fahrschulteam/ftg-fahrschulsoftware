// Beifahrten in Bildungsmaßnahmen: Eintragen, Prüfungen, Unterschrift, Zählung, Nachweisdaten
const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite');
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(`CREATE TABLE app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT);
CREATE TABLE students (id TEXT PRIMARY KEY, student_no TEXT, first_name TEXT, last_name TEXT, status TEXT, data TEXT);
CREATE TABLE appointments (id TEXT PRIMARY KEY, type TEXT, student_id TEXT, appointment_date TEXT, start_time TEXT, end_time TEXT, status TEXT, instructor TEXT, vehicle TEXT, license_class TEXT);`);
sqlite.exec(fs.readFileSync('drizzle/0082_ride_alongs.sql', 'utf8'));
const stmt = (sql) => { let args = []; const s = { bind: (...a) => { args = a; return s; }, first: async () => sqlite.prepare(sql).get(...args) ?? null, all: async () => ({ results: sqlite.prepare(sql).all(...args) }), run: async () => ({ meta: { changes: sqlite.prepare(sql).run(...args).changes } }) }; return s; };
const DB = { prepare: stmt };
const out = ts.transpileModule(fs.readFileSync('lib/ride-alongs.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const lib = {}; new Function('exports', 'require', out)(lib, (m) => m === '@/db' ? { rawDb: () => DB } : require(m));
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
const ins = (t, row) => sqlite.prepare(`INSERT INTO ${t} (${Object.keys(row).join(',')}) VALUES (${Object.keys(row).map(() => '?').join(',')})`).run(...Object.values(row));
ins('students', { id: 'drv', student_no: 'S1', first_name: 'Max', last_name: 'Fahrer', status: 'aktiv', data: '{}' });
ins('students', { id: 'tn', student_no: 'S2', first_name: 'Ali', last_name: 'Teilnehmer', status: 'aktiv', data: JSON.stringify({ azavMeasureId: 'AZAV-FbW-10660-2185', azavMeasureTitle: 'TQ 1', rideAlongTarget: '3' }) });
ins('students', { id: 'normal', student_no: 'S3', first_name: 'Nina', last_name: 'Normal', status: 'aktiv', data: '{}' });
ins('appointments', { id: 'a1', type: 'fahrstunde', student_id: 'drv', appointment_date: today, start_time: '09:00', end_time: '10:30', status: 'geplant', instructor: 'Robin', vehicle: 'EL-AB 1', license_class: 'CE' });
ins('appointments', { id: 'a2', type: 'fahrstunde', student_id: 'drv', appointment_date: today, start_time: '10:00', end_time: '11:00', status: 'geplant', instructor: 'Tom', vehicle: 'EL-AB 2', license_class: 'C' });
ins('appointments', { id: 'a3', type: 'fahrstunde', student_id: 'drv', appointment_date: tomorrow, start_time: '09:00', end_time: '10:00', status: 'geplant', instructor: 'Robin', vehicle: 'EL-AB 1', license_class: 'CE' });
ins('appointments', { id: 't1', type: 'theorie', student_id: null, appointment_date: today, start_time: '18:00', end_time: '19:30', status: 'geplant', instructor: 'Robin', vehicle: '', license_class: '' });
const ink = 'data:image/png;base64,iVBORw0KGgo=';
(async () => {
  assert.equal(await lib.rideAlongsEnabled(), true);
  assert.deepEqual((await lib.rideAlongCandidates('Te')).map((c) => c.id), ['tn']);                       // nur Maßnahme-Teilnehmer
  assert.deepEqual(await lib.rideAlongCandidates('Normal'), []);
  assert.match((await lib.addRideAlong('a1', 'normal', 'x')).error, /keiner Bildungsmaßnahme/);
  assert.match((await lib.addRideAlong('a1', 'drv', 'x')).error, /keiner Bildungsmaßnahme|am Steuer/);
  assert.match((await lib.addRideAlong('t1', 'tn', 'x')).error, /nur bei Fahrstunden/);
  assert.ok((await lib.addRideAlong('a1', 'tn', 'Robin')).ok);
  assert.match((await lib.addRideAlong('a1', 'tn', 'Robin')).error, /bereits/);                          // doppelt
  assert.match((await lib.addRideAlong('a2', 'tn', 'Tom')).error, /schon eingeplant \(09:00–10:30/);      // Überschneidung
  assert.ok((await lib.addRideAlong('a3', 'tn', 'Robin')).ok);
  const [row1] = await lib.rideAlongsForAppointment('a1'); const [row3] = await lib.rideAlongsForAppointment('a3');
  assert.equal(row1.studentName, 'Ali Teilnehmer'); assert.equal(row1.driverName, 'Max Fahrer');
  assert.match((await lib.signRideAlong(row1.id, 'kaputt')).error, /gültig/);
  assert.match((await lib.signRideAlong(row3.id, ink)).error, /erst am Tag/);                             // Zukunft
  assert.ok((await lib.signRideAlong(row1.id, ink)).ok);
  assert.match((await lib.signRideAlong(row1.id, ink)).error, /bereits unterschrieben/);
  assert.match((await lib.removeRideAlong(row1.id)).error, /nicht mehr entfernt/);
  let p = await lib.rideAlongsForStudent('tn');
  assert.equal(p.target, 3); assert.equal(p.done, 1); assert.equal(p.minutes, 90); assert.equal(p.entries.length, 2); assert.equal(p.entries[0].signature, undefined);
  assert.ok((await lib.rideAlongsForStudent('tn', true)).entries[0].signature.startsWith('data:image/png'));
  sqlite.prepare("UPDATE appointments SET status='abgesagt' WHERE id='a1'").run();                       // abgesagt → nicht gewertet
  p = await lib.rideAlongsForStudent('tn'); assert.equal(p.done, 0);
  assert.ok((await lib.removeRideAlong(row3.id)).ok);
  assert.equal((await lib.rideAlongsForStudent('tn')).entries.length, 1);
  await lib.setRideAlongsEnabled(false); assert.equal(await lib.rideAlongsEnabled(), false);
  console.log('PASS ride-alongs: nur Maßnahme-Teilnehmer, nicht am Steuer, nur Fahrstunden, keine Doppel-/Zeitüberschneidung, Unterschrift erst am Fahrtag, unterschrieben = nicht löschbar, Zählung/Minuten, abgesagt nicht gewertet, Schalter');
})().catch((e) => { console.error(e); process.exit(1); });
