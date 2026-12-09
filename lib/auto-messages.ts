// Automatische Nachrichten (reine Logik, ohne Datenbank und Versand – dadurch gut testbar).
//
// 1) Wochenhinweis an Fahrlehrer: Fahrschüler in Ausbildung, deren letzte Fahrstunde
//    mindestens 14 Tage zurückliegt und für die keine Fahrstunde geplant ist.
//    Mit bestandener Praxisprüfung (oder „Ausbildung abgeschlossen“) endet der Hinweis.
// 2) Doppelklassen: Die erste Klasse ist praktisch bestanden, eine weitere Klasse wurde
//    praktisch noch nicht begonnen. Liste für das Büro und – nach einem Monat –
//    einmalige Nachricht (E-Mail und SMS) an den Fahrschüler mit Bitte um Rückmeldung.
// 3) Fristablauf: 3 Monate vor Ablauf der TÜV-Frist einmalig eine E-Mail an den Fahrschüler.
import { studentClasses, eventClass as classOfEvent, classData, type ClassStudent } from './class-training';
import { classDeadlines } from './application-deadline';
// eventClass braucht nur id/licenseClass; Menge und Dauer sind hier ohne Belang.
const eventClass = (e: AmEvent, s: ClassStudent) => classOfEvent({ ...e, quantity: 1, durationMinutes: 0 }, s);

export const PRACTICE_KINDS = new Set(['uebungsfahrt', 'grundfahraufgabe', 'unterweisung', 'testfahrt', 'perfektionsfahrt', 'b197_schaltung', 'ueberland', 'autobahn', 'dunkelheit']);
export const INACTIVE_DAYS = 14;
export const FOLLOW_UP_AFTER_DAYS = 30;
// Ältere Fälle werden nicht mehr angeschrieben (z. B. beim ersten Einschalten),
// erscheinen aber weiter in der Liste.
export const FOLLOW_UP_MAX_DAYS = 120;

export type AutoMessageSettings = { instructorDigest: boolean; doubleClassFollowUp: boolean; examRequestPush: boolean; deadlineReminder: boolean };
export const autoMessageDefaults: AutoMessageSettings = { instructorDigest: false, doubleClassFollowUp: false, examRequestPush: false, deadlineReminder: false };
export function parseAutoMessageSettings(value: string | undefined | null): AutoMessageSettings {
  try {
    const raw = JSON.parse(value || '{}') as Record<string, unknown>;
    return { instructorDigest: raw.instructorDigest === true, doubleClassFollowUp: raw.doubleClassFollowUp === true, examRequestPush: raw.examRequestPush === true, deadlineReminder: raw.deadlineReminder === true };
  } catch { return { ...autoMessageDefaults }; }
}

export type AmStudent = { id: string; studentNo: string; firstName: string; lastName: string; email: string; phone: string; branch: string; licenseClass: string; status: string; data: string };
// licenseClass: Klasse aus dem zugehörigen Kalendertermin (falls vorhanden).
export type AmEvent = { id: string; studentId: string; kind: string; eventDate: string; result: string; instructor: string; appointmentId?: string | null; licenseClass?: string };
export type AmAppointment = { studentId: string | null; type: string; appointmentDate: string; status: string; instructor: string };
export type AmStaff = { id: string; firstName: string; lastName: string; email: string; status: string };
export type AmAssignment = { studentId: string; staffId: string; isPrimary: boolean };

export function parseData(value: string): Record<string, unknown> {
  try { const d = JSON.parse(value || '{}'); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } catch { return {}; }
}
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000);
}
export function berlinToday(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function berlinWeekday(now = new Date()) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', weekday: 'short' }).format(now);
}
export const deDate = (iso: string) => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '';

type ClassState = { classes: string[]; passed: Map<string, string>; done: Set<string>; firstPass: { licenseClass: string; date: string } | null };
// Welche Klassen sind praktisch bestanden (mit Datum) bzw. als abgeschlossen markiert?
export function classState(s: AmStudent, events: AmEvent[]): ClassState {
  const student = { licenseClass: s.licenseClass, data: parseData(s.data) };
  const classes = studentClasses(student);
  const passed = new Map<string, string>();
  for (const e of events) {
    if (e.kind !== 'pruefung_praxis' || e.result !== 'bestanden') continue;
    // Ohne Klassenangabe zählt die Prüfung für die Hauptklasse der Schülerakte.
    const c = eventClass(e, student) || (classes.includes(s.licenseClass) ? s.licenseClass : '');
    if (!c || !classes.includes(c)) continue;
    const before = passed.get(c);
    if (!before || e.eventDate < before) passed.set(c, e.eventDate);
  }
  const done = new Set(classes.filter(c => passed.has(c) || Boolean(String(classData(student, c).completed || '').trim())));
  let firstPass: ClassState['firstPass'] = null;
  for (const [licenseClass, date] of passed) if (!firstPass || date < firstPass.date) firstPass = { licenseClass, date };
  return { classes, passed, done, firstPass };
}

function startedAfterPass(s: AmStudent, events: AmEvent[], c: string, passDate: string) {
  const student = { licenseClass: s.licenseClass, data: parseData(s.data) };
  return events.some(e => PRACTICE_KINDS.has(e.kind) && (eventClass(e, student) === c || (eventClass(e, student) === '' && e.eventDate > passDate)));
}

export type DoubleClassCase = { student: AmStudent; passedClass: string; passedDate: string; openClasses: string[]; days: number };
export function doubleClassCases(students: AmStudent[], events: AmEvent[], today: string): DoubleClassCase[] {
  const byStudent = group(events);
  const rows: DoubleClassCase[] = [];
  for (const s of students) {
    if (s.status === 'archiviert') continue;
    const es = byStudent.get(s.id) || [];
    const state = classState(s, es);
    if (state.classes.length < 2 || !state.firstPass) continue;
    const open = state.classes.filter(c => !state.done.has(c) && !startedAfterPass(s, es, c, state.firstPass!.date));
    if (!open.length) continue;
    rows.push({ student: s, passedClass: state.firstPass.licenseClass, passedDate: state.firstPass.date, openClasses: open, days: Math.max(0, daysBetween(state.firstPass.date, today)) });
  }
  return rows.sort((a, b) => a.passedDate.localeCompare(b.passedDate) || a.student.lastName.localeCompare(b.student.lastName, 'de'));
}

export function followUpDue(c: DoubleClassCase) {
  return c.days >= FOLLOW_UP_AFTER_DAYS && c.days <= FOLLOW_UP_MAX_DAYS && parseData(c.student.data).autoMessagesOptOut !== true;
}

export type InactiveStudent = { student: AmStudent; classes: string[]; lastLesson: string; days: number };
export type InstructorDigest = { staff: AmStaff; students: InactiveStudent[] };
export function inactiveByInstructor(students: AmStudent[], events: AmEvent[], appointments: AmAppointment[], staff: AmStaff[], assignments: AmAssignment[], today: string): InstructorDigest[] {
  const byStudent = group(events);
  const fullName = (m: AmStaff) => `${m.firstName} ${m.lastName}`.trim().toLowerCase();
  const staffByName = new Map(staff.map(m => [fullName(m), m]));
  const staffById = new Map(staff.map(m => [m.id, m]));
  const planned = new Set(appointments.filter(a => a.type === 'fahrstunde' && a.studentId && a.appointmentDate >= today && ['geplant', 'bestätigt'].includes(a.status)).map(a => a.studentId as string));
  const result = new Map<string, InstructorDigest>();
  for (const s of students) {
    if (s.status === 'archiviert' || planned.has(s.id)) continue;
    const es = byStudent.get(s.id) || [];
    const practice = es.filter(e => PRACTICE_KINDS.has(e.kind) && e.eventDate <= today).sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    if (!practice.length) continue;
    const state = classState(s, es);
    const open = state.classes.filter(c => !state.done.has(c));
    if (!open.length) continue; // Prüfung bestanden bzw. Ausbildung abgeschlossen: kein Hinweis mehr
    // Erste Klasse bestanden, weitere Klasse nicht begonnen: das läuft über die Doppelklassen-Liste.
    if (state.firstPass && open.every(c => !startedAfterPass(s, es, c, state.firstPass!.date))) continue;
    const last = practice[practice.length - 1];
    const days = daysBetween(last.eventDate, today);
    if (days < INACTIVE_DAYS) continue;
    // Zuständiger Fahrlehrer: Hauptzuordnung, sonst irgendeine Zuordnung, sonst wer zuletzt gefahren ist.
    const own = assignments.filter(a => a.studentId === s.id);
    const assigned = (own.find(a => a.isPrimary) || own[0])?.staffId;
    const lastAppointment = appointments.filter(a => a.studentId === s.id && a.type === 'fahrstunde' && a.instructor).sort((a, b) => b.appointmentDate.localeCompare(a.appointmentDate))[0];
    const member = (assigned && staffById.get(assigned)) || staffByName.get(String(last.instructor || '').trim().toLowerCase()) || (lastAppointment && staffByName.get(lastAppointment.instructor.trim().toLowerCase()));
    if (!member || member.status !== 'aktiv' || !member.email) continue;
    const entry = result.get(member.id) || { staff: member, students: [] };
    entry.students.push({ student: s, classes: open, lastLesson: last.eventDate, days });
    result.set(member.id, entry);
  }
  return [...result.values()].map(d => ({ ...d, students: d.students.sort((a, b) => b.days - a.days) }));
}

function group(events: AmEvent[]) {
  const map = new Map<string, AmEvent[]>();
  for (const e of events) { const list = map.get(e.studentId) || []; list.push(e); map.set(e.studentId, list); }
  return map;
}

// ── Texte ──
export function digestMail(d: InstructorDigest, today: string) {
  const lines = d.students.map(x => {
    const s = x.student;
    return `• ${s.firstName} ${s.lastName} (Nr. ${s.studentNo}, Klasse ${x.classes.join('/')}) – letzte Fahrstunde am ${deDate(x.lastLesson)}, vor ${x.days} Tagen` + (s.phone ? `\n  Handy: ${s.phone}` : '\n  Handy: nicht hinterlegt');
  });
  return {
    subject: `Wochenhinweis: ${d.students.length} Fahrschüler seit über ${INACTIVE_DAYS} Tagen ohne Fahrstunde`,
    text: `Hallo ${d.staff.firstName},\n\nbei diesen Fahrschülern liegt die letzte Fahrstunde mindestens ${INACTIVE_DAYS} Tage zurück und es ist keine neue Fahrstunde geplant (Stand ${deDate(today)}):\n\n${lines.join('\n\n')}\n\nBitte meldet euch kurz bei ihnen und plant die nächste Fahrstunde ein. Sobald die Praxisprüfung als bestanden eingetragen ist, erscheint der Schüler hier nicht mehr.\n\nDiesen Hinweis kannst du in der Fahrlehrer-App unter Voreinstellungen abschalten.\n\nViele Grüße\nFahrschulteam`,
  };
}

export function followUpTexts(c: DoubleClassCase) {
  const name = c.student.firstName;
  const open = c.openClasses.join(' und ');
  return {
    subject: `Wie geht es weiter mit Klasse ${open}?`,
    email: `Hallo ${name},\n\nnochmals herzlichen Glückwunsch zu deiner bestandenen Prüfung in Klasse ${c.passedClass}!\n\nDu bist bei uns auch für Klasse ${open} angemeldet. Damit wir deine Fahrstunden einplanen können, gib uns bitte kurz Bescheid, wann du starten möchtest – einfach auf diese E-Mail antworten oder anrufen: 0591 51403.\n\nWir freuen uns auf dich!\nDein Fahrschulteam Lingen`,
    sms: `Hallo ${name}, Glückwunsch nochmal zu Klasse ${c.passedClass}! Wann möchtest du mit Klasse ${open} starten? Bitte kurze Rückmeldung zur Planung: 0591 51403. Dein Fahrschulteam`,
  };
}

// Klasse der Ereignisse aus den Kalenderterminen übernehmen (wie in der Schülerakte).
export function withAppointmentClasses<T extends { appointmentId?: string | null; licenseClass?: string }>(events: T[], classByAppointment: Map<string, string>): T[] {
  return events.map(e => e.licenseClass || !e.appointmentId ? e : { ...e, licenseClass: classByAppointment.get(e.appointmentId) || '' });
}

// 3) Fristablauf-Erinnerung: 3 Monate vor Ablauf der TÜV-Frist (Antrag bzw. bestandene Theorie + 1 Jahr),
//    solange die Klasse noch nicht praktisch bestanden/abgeschlossen und die Frist noch nicht abgelaufen ist.
export const DEADLINE_REMINDER_MONTHS = 3;
export const deadlineReminderOn = (deadline: string) => {
  const [y, m, d] = deadline.split('-').map(Number), month = m - DEADLINE_REMINDER_MONTHS, year = y + Math.floor((month - 1) / 12), mm = ((month - 1) % 12 + 12) % 12 + 1;
  const last = new Date(Date.UTC(year, mm, 0)).getUTCDate();
  return `${year}-${String(mm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
};
export type DeadlineReminderCase = { student: AmStudent; deadline: string; classes: string[]; theoryPassed: boolean; daysLeft: number };
export function deadlineReminderCases(students: AmStudent[], events: AmEvent[], today: string): DeadlineReminderCase[] {
  const byStudent = group(events), rows: DeadlineReminderCase[] = [];
  for (const s of students) {
    if (s.status === 'archiviert') continue;
    const own = byStudent.get(s.id) || [], student = { licenseClass: s.licenseClass, data: parseData(s.data) }, done = classState(s, own).done;
    const due = classDeadlines(student, today, own).filter(c => c.deadline && !c.completed && !done.has(c.licenseClass) && c.state !== 'expired' && deadlineReminderOn(c.deadline) <= today);
    const byDeadline = new Map<string, typeof due>();
    for (const c of due) byDeadline.set(c.deadline, [...(byDeadline.get(c.deadline) || []), c]);
    for (const [deadline, list] of byDeadline) rows.push({ student: s, deadline, classes: list.map(c => c.licenseClass), theoryPassed: list.every(c => c.basis === 'theorie'), daysLeft: daysBetween(today, deadline) });
  }
  return rows.sort((a, b) => a.deadline.localeCompare(b.deadline));
}
export const deadlineReminderKey = (studentId: string, deadline: string) => `auto:frist:${studentId}:${deadline}`;
export function deadlineReminderMail(c: DeadlineReminderCase) {
  const cls = c.classes.length > 1 ? `die Klassen ${c.classes.join(' und ')}` : `die Klasse ${c.classes[0]}`;
  const subject = `Wichtig: Ihre Prüfungsfrist endet am ${deDate(c.deadline)}`;
  const what = c.theoryPassed
    ? `Ihre bestandene Theorieprüfung für ${cls} ist nur noch bis zum ${deDate(c.deadline)} gültig. Bis zu diesem Tag muss die praktische Prüfung bestanden sein. Danach verfällt die Theorieprüfung und muss wiederholt werden.`
    : `Ihr Antrag für ${cls} ist beim TÜV nur noch bis zum ${deDate(c.deadline)} gültig. Bis zu diesem Tag müssen Sie die Prüfungen bestanden haben. Danach muss der Antrag neu gestellt werden – das kostet Zeit und zusätzliche Gebühren.`;
  const text = `Guten Tag ${c.student.firstName} ${c.student.lastName},\n\n${what}\n\nBitte melden Sie sich bei Ihrem Fahrlehrer oder bei uns im Büro, damit wir Ihre Fahrstunden und Prüfungen rechtzeitig planen können.\n\nTelefon: 0591 51403\nE-Mail: lingen@fahrschulteam.info\n\nMit freundlichen Grüßen\nIhr Fahrschulteam`;
  return { subject, text };
}
