// Praktische Prüfung: fehlende Fahrstunden-Unterschriften, Ergebnis + Unterschrift
const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite');
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(`CREATE TABLE appointments (id TEXT PRIMARY KEY, type TEXT, student_id TEXT, appointment_date TEXT, start_time TEXT, end_time TEXT, status TEXT, instructor TEXT, vehicle TEXT, license_class TEXT, lesson_kind TEXT, exam_kind TEXT, exam_result TEXT DEFAULT 'ausstehend', updated_at TEXT);
CREATE TABLE mobile_attendance (id TEXT PRIMARY KEY, appointment_id TEXT, student_id TEXT, status TEXT, student_signature TEXT DEFAULT '', instructor_signature TEXT DEFAULT '', snapshot TEXT DEFAULT '{}', signed_at TEXT DEFAULT '', UNIQUE(appointment_id, student_id));
CREATE TABLE student_events (id TEXT PRIMARY KEY, student_id TEXT, appointment_id TEXT UNIQUE, kind TEXT, event_date TEXT, quantity REAL, duration_minutes INTEGER, topic TEXT, instructor TEXT, vehicle TEXT, result TEXT DEFAULT '');`);
const stmt = (sql) => { let args = []; const s = { bind: (...a) => { args = a; return s; }, first: async () => sqlite.prepare(sql).get(...args) ?? null, all: async () => ({ results: sqlite.prepare(sql).all(...args) }), run: async () => sqlite.prepare(sql).run(...args), exec: () => sqlite.prepare(sql).run(...args) }; return s; };
const DB = { prepare: stmt, batch: async (list) => { for (const s of list) s.exec(); } };
const out = ts.transpileModule(fs.readFileSync('lib/exam-sign.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const lib = {}; new Function('exports', 'require', out)(lib, (m) => m === '@/db' ? { rawDb: () => DB } : require(m));
const ins = (t, row) => sqlite.prepare(`INSERT INTO ${t} (${Object.keys(row).join(',')}) VALUES (${Object.keys(row).map(() => '?').join(',')})`).run(...Object.values(row));
const l = (id, date, status, instructor) => ins('appointments', { id, type: 'fahrstunde', student_id: 's', appointment_date: date, start_time: '08:00', end_time: '09:30', status, instructor, vehicle: 'EL-1', license_class: 'B', lesson_kind: 'uebungsfahrt' });
l('l1', '2027-01-02', 'durchgeführt', 'Robin'); l('l2', '2027-01-03', 'geplant', 'Robin'); l('l3', '2027-01-04', 'geplant', 'Laura'); l('l4', '2027-01-05', 'abgesagt', 'Robin'); l('l5', '2027-02-01', 'geplant', 'Robin');
ins('mobile_attendance', { id: 'l1:s', appointment_id: 'l1', student_id: 's', status: 'durchgeführt', signed_at: '2027-01-02T09:30' });
ins('appointments', { id: 'p1', type: 'pruefung', student_id: 's', appointment_date: '2027-01-10', start_time: '10:00', end_time: '11:00', status: 'geplant', instructor: 'Robin', vehicle: 'EL-1', license_class: 'B', lesson_kind: '', exam_kind: 'praktisch' });
const ink = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==';
(async () => {
  const missing = await lib.missingLessonSignatures('s', '2027-01-10', 'Robin', DB);
  assert.deepEqual(missing.map((m) => [m.id, m.own]), [['l2', true], ['l3', false]]);
  assert.equal((await lib.signExam({ appointmentId: 'p1', result: 'vielleicht', studentSignature: ink }, 'Robin', DB)).status, 400);
  assert.equal((await lib.signExam({ appointmentId: 'p1', result: 'bestanden', studentSignature: '' }, 'Robin', DB)).status, 400);
  assert.ok((await lib.signExam({ appointmentId: 'p1', result: 'bestanden', studentSignature: ink }, 'Robin', DB)).ok);
  const p = sqlite.prepare("SELECT status, exam_result FROM appointments WHERE id='p1'").get(); assert.equal(p.exam_result, 'bestanden'); assert.equal(p.status, 'durchgeführt');
  assert.equal(sqlite.prepare("SELECT result FROM student_events WHERE appointment_id='p1'").get().result, 'bestanden');
  assert.equal((await lib.signExam({ appointmentId: 'p1', result: 'bestanden', studentSignature: ink }, 'Robin', DB)).status, 409);
  console.log('exam-sign ok');
})().catch((e) => { console.error(e); process.exit(1); });
