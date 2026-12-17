// Mitarbeiter-Abgleich aus der Fahrschulverwaltung
const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite');
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(`CREATE TABLE app_settings (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT);
CREATE TABLE staff_members (id TEXT PRIMARY KEY, employee_no TEXT, first_name TEXT, last_name TEXT, role TEXT, email TEXT DEFAULT '', phone TEXT DEFAULT '', branches TEXT DEFAULT '[]', license_classes TEXT DEFAULT '[]', qualifications TEXT DEFAULT '[]', status TEXT DEFAULT 'aktiv', note TEXT DEFAULT '', daily_target_minutes INTEGER DEFAULT 450, updated_at TEXT);
CREATE TABLE appointments (id TEXT PRIMARY KEY, instructor TEXT);
CREATE TABLE vehicle_bookings (id TEXT PRIMARY KEY, staff_id TEXT, staff_name TEXT);`);
sqlite.exec(fs.readFileSync('drizzle/0085_staff_links.sql', 'utf8'));
const stmt = (sql) => { let args = []; const s = { bind: (...a) => { args = a; return s; }, first: async () => sqlite.prepare(sql).get(...args) ?? null, all: async () => ({ results: sqlite.prepare(sql).all(...args) }), run: async () => sqlite.prepare(sql).run(...args), exec: () => sqlite.prepare(sql).run(...args) }; return s; };
const DB = { prepare: stmt, batch: async (list) => { for (const s of list) s.exec(); } };
const out = ts.transpileModule(fs.readFileSync('lib/staff-sync.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const lib = {}; new Function('exports', 'require', out)(lib, (m) => m === '@/db' ? { rawDb: () => DB } : require(m));
const ins = (t, row) => sqlite.prepare(`INSERT INTO ${t} (${Object.keys(row).join(',')}) VALUES (${Object.keys(row).map(() => '?').join(',')})`).run(...Object.values(row));
ins('staff_members', { id: 'degener:staff:51', employee_no: 'ALT-51', first_name: 'Laura', last_name: 'Hopmann', role: 'Fahrlehrer', email: '', phone: '' });
ins('staff_members', { id: 'degener:staff:49', employee_no: 'ALT-49', first_name: 'Robin Christian', last_name: 'Enterlein', role: 'Fahrlehrer', email: 'r@x.de', phone: '0152' });
ins('staff_members', { id: 'x', employee_no: 'MA-0014', first_name: 'Justine', last_name: 'Nestler', role: 'Fahrlehrer', email: 'j@x.de', phone: '1' });
ins('appointments', { id: 'a1', instructor: 'Robin Christian Enterlein' });
(async () => {
  let r = await lib.syncStaff([
    { id: 'v-laura', vorname: 'Laura', nachname: 'Hopmann', rolle: 'Bürokraft', status: 'aktiv', email: 'laura@gmx.de', telefon: '0160' },
    { id: 'v-robin', vorname: 'Robin Christian', nachname: 'Enterlein', rolle: 'Fahrlehrer', status: 'aktiv', email: '', telefon: '0152' },
    { id: 'v-janzen', vorname: 'Thomas', nachname: 'Janzen', rolle: 'Fahrlehrer-Anwärter', status: 'aktiv', email: 't@web.de', telefon: '0172', klassen: ['B'], standort: 'Darme' },
    { id: 'v-old', vorname: 'Martin', nachname: 'Rakers', rolle: 'Fahrlehrer', status: 'archiviert' },
  ], DB);
  assert.deepEqual(r.created, ['Thomas Janzen']); assert.equal(r.skipped, 1);
  assert.equal(sqlite.prepare("SELECT role FROM staff_members WHERE last_name='Hopmann'").get().role, 'Bürokraft');
  const j = sqlite.prepare("SELECT * FROM staff_members WHERE last_name='Janzen'").get(); assert.equal(j.role, 'Fahrlehrer'); assert.equal(j.employee_no, 'MA-0015'); assert.equal(j.branches, '["Darme · Hauptstelle"]');
  assert.equal(sqlite.prepare("SELECT email FROM staff_members WHERE last_name='Enterlein'").get().email, 'r@x.de'); // leere E-Mail überschreibt nicht
  // Umbenennen zieht Termine mit
  r = await lib.syncStaff([{ id: 'v-robin', vorname: 'Robin', nachname: 'Enterlein', rolle: 'Fahrlehrer', status: 'aktiv' }], DB);
  assert.equal(sqlite.prepare("SELECT instructor FROM appointments WHERE id='a1'").get().instructor, 'Robin Enterlein');
  // zweiter Lauf ohne Änderungen: nichts
  r = await lib.syncStaff([{ id: 'v-robin', vorname: 'Robin', nachname: 'Enterlein', rolle: 'Fahrlehrer', status: 'aktiv' }], DB);
  assert.equal(r.updated.length + r.created.length, 0);
  // Klassen, Monatsstunden, Standort, Austritt
  r = await lib.syncStaff([{ id: 'v-robin', vorname: 'Robin', nachname: 'Enterlein', rolle: 'Fahrlehrer', status: 'aktiv', ausbildungsklassen: ['B', 'B 196', 'CE'], monatsstunden: 195, standort: 'Darme' }, { id: 'v-laura', vorname: 'Laura', nachname: 'Hopmann', rolle: 'Bürokraft', status: 'archiviert' }], DB);
  const rb = sqlite.prepare("SELECT * FROM staff_members WHERE last_name='Enterlein'").get();
  assert.equal(rb.license_classes, '["B","B196","CE"]'); assert.equal(rb.daily_target_minutes, 351); assert.equal(rb.branches, '["Darme · Hauptstelle"]');
  assert.equal(sqlite.prepare("SELECT status FROM staff_members WHERE last_name='Hopmann'").get().status, 'inaktiv');
  // leere Werte überschreiben nichts
  await lib.syncStaff([{ id: 'v-robin', vorname: 'Robin', nachname: 'Enterlein', rolle: 'Fahrlehrer', status: 'aktiv', ausbildungsklassen: [], monatsstunden: null }], DB);
  assert.equal(sqlite.prepare("SELECT license_classes FROM staff_members WHERE last_name='Enterlein'").get().license_classes, '["B","B196","CE"]');
  await lib.setStaffSyncEnabled(false, DB); r = await lib.syncStaff([{ id: 'v-neu', vorname: 'A', nachname: 'B', rolle: 'Fahrlehrer', status: 'aktiv' }], DB); assert.equal(r.created.length, 0);
  console.log('staff-sync ok');
})().catch((e) => { console.error(e); process.exit(1); });
