// TÜV-Frist: Der Antrag (Prüfauftrag) gilt ein Jahr ab Antragsabgabe.
// Ist die Theorieprüfung bestanden, läuft die Frist ein Jahr ab der bestandenen Theorieprüfung.
// Das Büro trägt je Klasse das Datum der Antragsabgabe ein, der Fristablauf wird daraus berechnet.
import {classData,eventClass,studentClasses,type ClassEvent,type ClassStudent} from './class-training';

const isoDay = /^\d{4}-\d{2}-\d{2}$/;
export const validDay = (value: unknown): value is string => typeof value === 'string' && isoDay.test(value) && Number.isFinite(Date.parse(value + 'T12:00:00Z'));

/** Gleicher Kalendertag ein Jahr später (29.02. → 28.02.). */
export function shiftYears(day: string, years: number) {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(Date.UTC(y + years, m, 0)).getUTCDate();
  return `${y + years}-${String(m).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
export const deadlineFromSubmission = (submittedAt: string) => validDay(submittedAt) ? shiftYears(submittedAt, 1) : '';
export const submissionFromDeadline = (deadline: string) => validDay(deadline) ? shiftYears(deadline, -1) : '';

export type DeadlineState = 'expired' | 'soon' | 'running';
export type ClassDeadline = { licenseClass: string; submittedAt: string; theoryPassedAt: string; practicalPassedAt: string; basis: 'antrag' | 'theorie' | ''; deadline: string; state: DeadlineState; daysLeft: number; completed: boolean };
type DeadlineEvent = Pick<ClassEvent, 'id' | 'kind' | 'eventDate' | 'result'> & { licenseClass?: string };
const passed = (result: unknown) => String(result || '').trim().toLocaleLowerCase('de-DE') === 'bestanden';

/** Warnung 8 Wochen vor Fristablauf. */
export const DEADLINE_WARNING_DAYS = 56;

export function classDeadlines(student: ClassStudent, today: string, events: DeadlineEvent[] = []): ClassDeadline[] {
  const fallback = validDay(student.data.applicationApprovedAt) ? student.data.applicationApprovedAt : '';
  return studentClasses(student).map(licenseClass => {
    const d = classData(student, licenseClass);
    const submittedAt = validDay(d.applicationSubmittedAt) ? d.applicationSubmittedAt : fallback;
    // Letzte bestandene Theorieprüfung dieser Klasse (auch aus der Fahrschuloffice-Übernahme).
    const theoryPassedAt = events.filter(e => e.kind === 'pruefung_theorie' && passed(e.result) && validDay(String(e.eventDate || '').slice(0, 10)) && eventClass({ quantity: 0, durationMinutes: 0, ...e } as ClassEvent, student) === licenseClass).map(e => e.eventDate.slice(0, 10)).sort().at(-1) || '';
    // Bestandene Praxisprüfung dieser Klasse (ohne Klassenangabe zählt sie bei nur einer Klasse für diese).
    const classes = studentClasses(student);
    const practicalPassedAt = events.filter(e => e.kind === 'pruefung_praxis' && passed(e.result) && validDay(String(e.eventDate || '').slice(0, 10)) && (eventClass({ quantity: 0, durationMinutes: 0, ...e } as ClassEvent, student) || (classes.length === 1 ? classes[0] : '')) === licenseClass).map(e => e.eventDate.slice(0, 10)).sort()[0] || '';
    const basis = theoryPassedAt ? 'theorie' : submittedAt ? 'antrag' : '';
    const deadline = theoryPassedAt ? shiftYears(theoryPassedAt, 1) : deadlineFromSubmission(submittedAt);
    const daysLeft = deadline ? Math.round((Date.parse(deadline + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 86400000) : 0;
    const state: DeadlineState = !deadline ? 'running' : daysLeft < 0 ? 'expired' : daysLeft <= DEADLINE_WARNING_DAYS ? 'soon' : 'running';
    return { licenseClass, submittedAt, theoryPassedAt, practicalPassedAt, basis, deadline, state, daysLeft, completed: d.completed === 'yes' || Boolean(practicalPassedAt) };
  });
}

/** Für die Kopfzeile: die nächste noch laufende Frist einer offenen Ausbildung, sonst die zuletzt abgelaufene. */
export function headlineDeadline(list: ClassDeadline[]) {
  const open = list.filter(item => item.deadline && !item.completed);
  const running = open.filter(item => item.state !== 'expired').sort((a, b) => a.deadline.localeCompare(b.deadline));
  if (running.length) return running[0];
  return open.sort((a, b) => b.deadline.localeCompare(a.deadline))[0] || null;
}

/** Antragsverfahren abgeschlossen = es gibt einen noch gültigen Fristablauf. Keine Antragsabgabe oder abgelaufene Frist = nicht abgeschlossen. */
export const applicationComplete = (head: ClassDeadline | null) => !!head && head.state !== 'expired';

/**
 * Status Antragsverfahren für Kopfzeile und Akte:
 * - Praxis in allen Klassen bestanden → grün „Prüfung bestanden“.
 * - Doppelklasse (eine Klasse bestanden, eine weitere offen) → Hinweis auf die verbleibende Klasse und deren Frist.
 * - Sonst: grün nur mit gültigem Fristablauf; ohne Antrag oder mit abgelaufener Frist nicht abgeschlossen.
 */
export function applicationSummary(list: ClassDeadline[]) {
  const done = list.filter(c => c.completed), open = list.filter(c => !c.completed);
  const de = (iso: string) => iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '';
  if (list.length && !open.length) return { complete: true, expired: false, head: null as ClassDeadline | null, text: `Prüfung bestanden${list.length > 1 ? ` · Klassen ${list.map(c => c.licenseClass).join(', ')}` : ''}`, remaining: [] as string[] };
  const head = headlineDeadline(open), prefix = done.length ? `${done.map(c => c.licenseClass).join(', ')} bestanden · ` : '';
  const named = done.length > 0 || new Set(open.filter(c => c.deadline).map(c => c.deadline)).size > 1;
  if (head && head.state !== 'expired') return { complete: true, expired: false, head, text: `${prefix}Fristablauf ${de(head.deadline)}${named ? ` · Klasse ${head.licenseClass}` : ''}`, remaining: open.map(c => c.licenseClass) };
  if (head) return { complete: false, expired: true, head, text: `${prefix}Nicht abgeschlossen · Frist abgelaufen ${de(head.deadline)}${named ? ` · Klasse ${head.licenseClass}` : ''}`, remaining: open.map(c => c.licenseClass) };
  return { complete: false, expired: false, head: null, text: `${prefix}Nicht abgeschlossen · ${done.length ? `Klasse ${open.map(c => c.licenseClass).join(', ')}: ` : ''}kein Antrag`, remaining: open.map(c => c.licenseClass) };
}
