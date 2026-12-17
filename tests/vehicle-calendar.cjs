// Fahrzeugkalender: Doppelbelegungen werden gesperrt (Fahrstunde, Buchung, Sperrzeit)
const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict'), { DatabaseSync } = require('node:sqlite');
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(`CREATE TABLE vehicles (id TEXT PRIMARY KEY, plate TEXT, brand TEXT, model TEXT, vehicle_type TEXT, license_classes TEXT, transmission TEXT, status TEXT);
CREATE TABLE appointments (id TEXT PRIMARY KEY, type TEXT, student_id TEXT, appointment_date TEXT, start_time TEXT, end_time TEXT, status TEXT, instructor TEXT, vehicle TEXT, license_class TEXT, title TEXT);
CREATE TABLE students (id TEXT PRIMARY KEY, first_name TEXT, last_name TEXT);
CREATE TABLE mobile_attendance (appointment_id TEXT, student_id TEXT, status TEXT);`);
sqlite.exec(fs.readFileSync('drizzle/0083_vehicle_calendar.sql', 'utf8'));
const stmt = (sql) => { let args = []; const s = { bind: (...a) => { args = a; return s; }, first: async () => sqlite.prepare(sql).get(...args) ?? null, all: async () => ({ results: sqlite.prepare(sql).all(...args) }), run: async () => { sqlite.prepare(sql).run(...args); return { meta: {} }; } }; return s; };
const DB = { prepare: stmt };
const load = (file, extra = {}) => { const out = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText; const m = {}; new Function('exports', 'require', out)(m, (x) => x === '@/db' ? { rawDb: () => DB } : extra[x] || require(x)); return m; };
const vc = load('lib/vehicle-calendar.ts', { './vehicle-calendar-groups': load('lib/vehicle-calendar-groups.ts') });
const cc = load('lib/calendar-conflict.ts', { '@/lib/vehicle-calendar': vc });
const ins = (t, row) => sqlite.prepare(`INSERT INTO ${t} (${Object.keys(row).join(',')}) VALUES (${Object.keys(row).map(() => '?').join(',')})`).run(...Object.values(row));
ins('vehicles', { id: 'v1', plate: 'EL-GQ 22', brand: 'Böckmann', model: 'Plane', vehicle_type: 'Anhänger', license_classes: '["BE"]', transmission: '', status: 'aktiv' });
ins('vehicles', { id: 'v2', plate: 'EL-QF 22E', brand: 'SKODA', model: 'ENYAQ', vehicle_type: 'Pkw', license_classes: '["B"]', transmission: '', status: 'aktiv' });
ins('appointments', { id: 'a1', type: 'fahrstunde', student_id: 's1', appointment_date: '2027-01-05', start_time: '09:00', end_time: '10:30', status: 'geplant', instructor: 'Robin Enterlein', vehicle: 'EL-QF 22E', license_class: 'B', title: '' });
const robin = { id: 'r', name: 'Robin Enterlein' }, joachim = { id: 'j', name: 'Joachim Wolf' };
(async () => {
  // Buchung gegen Fahrstunde eines anderen Fahrlehrers -> gesperrt
  let r = await vc.saveBooking({ vehicleId: 'v2', bookingDate: '2027-01-05', startTime: '10:00', endTime: '11:00' }, joachim, 'x', '', DB);
  assert.equal(r.status, 409); assert.match(r.error, /Fahrstunde von Robin Enterlein/);
  // eigene Fahrstunde blockiert eigene Buchung nicht
  r = await vc.saveBooking({ vehicleId: 'v2', bookingDate: '2027-01-05', startTime: '08:00', endTime: '12:00' }, robin, 'x', '', DB); assert.ok(r.ok);
  // Anhänger buchen, zweite Buchung überschneidend -> gesperrt (auch gleicher Fahrlehrer)
  const b1 = await vc.saveBooking({ vehicleId: 'v1', bookingDate: '2027-01-06', startTime: '12:30', endTime: '15:00', licenseClass: 'BE' }, joachim, 'x', '', DB); assert.ok(b1.ok);
  r = await vc.saveBooking({ vehicleId: 'v1', bookingDate: '2027-01-06', startTime: '14:30', endTime: '16:00' }, robin, 'x', '', DB);
  assert.equal(r.status, 409); assert.match(r.error, /bereits von Joachim Wolf gebucht/);
  assert.ok((await vc.saveBooking({ vehicleId: 'v1', bookingDate: '2027-01-06', startTime: '15:00', endTime: '16:00' }, robin, 'x', '', DB)).ok); // direkt anschließend erlaubt
  // eigene Buchung ändern (verschieben) – kollidiert nicht mit sich selbst
  assert.ok((await vc.saveBooking({ vehicleId: 'v1', bookingDate: '2027-01-06', startTime: '12:00', endTime: '14:00' }, joachim, 'x', b1.id, DB)).ok);
  // Fahrstunde anderer Fahrlehrer mit gebuchtem Fahrzeug -> gesperrt; eigene -> erlaubt
  assert.match(await cc.calendarConflict({ appointmentDate: '2027-01-06', startTime: '13:00', endTime: '13:45', instructor: 'Robin Enterlein', vehicle: 'EL-GQ 22' }), /Joachim Wolf/);
  assert.equal(await cc.calendarConflict({ appointmentDate: '2027-01-06', startTime: '13:00', endTime: '13:45', instructor: 'Joachim Wolf', vehicle: 'EL-GQ 22' }), '');
  // Sperrzeit: nur wenn frei; dann blockiert sie Fahrstunden und Buchungen
  r = await vc.saveBlock({ vehicleId: 'v1', fromDate: '2027-01-06', toDate: '2027-01-06', reason: 'TÜV' }, 'x', DB); assert.equal(r.status, 409);
  assert.ok((await vc.saveBlock({ vehicleId: 'v1', fromDate: '2027-01-10', toDate: '2027-01-11', reason: 'Wartung / TÜV' }, 'x', DB)).ok);
  assert.match(await cc.calendarConflict({ appointmentDate: '2027-01-11', startTime: '09:00', endTime: '10:00', instructor: 'Joachim Wolf', vehicle: 'EL-GQ 22' }), /gesperrt \(Wartung \/ TÜV\)/);
  assert.equal((await vc.saveBooking({ vehicleId: 'v1', bookingDate: '2027-01-10', startTime: '09:00', endTime: '10:00' }, joachim, 'x', '', DB)).status, 409);
  // Eingaben prüfen
  assert.equal((await vc.saveBooking({ vehicleId: 'v1', bookingDate: '2027-01-12', startTime: '10:00', endTime: '09:00' }, joachim, 'x', '', DB)).status, 400);
  // Kalenderdaten
  const cal = await vc.vehicleCalendar('2027-01-05', '2027-01-11', DB);
  assert.equal(cal.vehicles.length, 2); assert.equal(cal.bookings.length, 3); assert.equal(cal.blocks.length, 1); assert.equal(cal.lessons.length, 1);
  assert.equal(cal.lessons[0].vehicleId, 'v2');
  // Tankbuch
  assert.equal((await vc.addFuel({ vehicleId: 'v2', liters: '0' }, 'Robin', 'x', DB)).status, 400);
  assert.ok((await vc.addFuel({ vehicleId: 'v2', liters: '42,5' }, 'Robin', 'x', DB)).ok);
  assert.equal((await vc.fuelEntries('v2', DB))[0].liters, 42.5);
  console.log('vehicle-calendar ok');
})().catch((e) => { console.error(e); process.exit(1); });
