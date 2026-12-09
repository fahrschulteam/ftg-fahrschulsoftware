// Täglicher Lauf der automatischen Nachrichten (Versand + Protokoll).
// Sicherheit wie bei den Raten-Erinnerungen: Vor jedem Versand wird ein eindeutiger
// Anspruch in app_settings angelegt. Es gibt dadurch je Fall höchstens EINE Nachricht,
// und ein unklarer Versand (Zeitüberschreitung) wird nie automatisch wiederholt.
import { eq, like } from 'drizzle-orm';
import { getDb } from '@/db';
import { appSettings, appointments, communicationMessages, staffMembers, studentEvents, studentInstructors, students } from '@/db/schema';
import { sendBrevoMail } from './brevo-mail';
import { submitBrevoSms } from './brevo-sms';
import { smsPhone } from './appointment-sms-format';
import {
  berlinToday, berlinWeekday, deadlineReminderCases, deadlineReminderKey, deadlineReminderMail, digestMail, doubleClassCases, followUpDue, followUpTexts, inactiveByInstructor,
  parseAutoMessageSettings, parseData, withAppointmentClasses, type AutoMessageSettings,
} from './auto-messages';

export const AUTO_MESSAGES_KEY = 'auto_messages';
export const AUTOMATION_TOKEN_KEY = 'automation_token';
const MAX_PER_RUN = 40;

export async function loadAutoMessageSettings(): Promise<AutoMessageSettings> {
  const [row] = await getDb().select().from(appSettings).where(eq(appSettings.key, AUTO_MESSAGES_KEY));
  return parseAutoMessageSettings(row?.value);
}

async function loadData() {
  const db = getDb();
  const [ss, rawEvents, as, staff, assigned, mobile, classes] = await db.batch([
    db.select().from(students),
    db.select({ id: studentEvents.id, studentId: studentEvents.studentId, kind: studentEvents.kind, eventDate: studentEvents.eventDate, result: studentEvents.result, instructor: studentEvents.instructor, appointmentId: studentEvents.appointmentId }).from(studentEvents),
    db.select({ studentId: appointments.studentId, type: appointments.type, appointmentDate: appointments.appointmentDate, status: appointments.status, instructor: appointments.instructor }).from(appointments).where(eq(appointments.type, 'fahrstunde')),
    db.select().from(staffMembers),
    db.select().from(studentInstructors),
    db.select().from(appSettings).where(like(appSettings.key, 'mobile:%')),
    db.select({ id: appointments.id, licenseClass: appointments.licenseClass }).from(appointments),
  ]);
  const es = withAppointmentClasses(rawEvents, new Map(classes.filter(c => c.licenseClass).map(c => [c.id, c.licenseClass])));
  const digestOff = new Set(mobile.filter(m => parseData(m.value).weeklyInactiveDigest === false).map(m => m.key.slice('mobile:'.length)));
  return { ss, es, as, staff, assigned, digestOff };
}

export type AutoMessagePreview = Awaited<ReturnType<typeof previewAutoMessages>>;
// Probelauf für die Einstellungsseite: zeigt, was gesendet würde – ohne Versand.
export async function previewAutoMessages(now = new Date()) {
  const today = berlinToday(now);
  const { ss, es, as, staff, assigned, digestOff } = await loadData();
  const digests = inactiveByInstructor(ss, es, as, staff, assigned, today);
  const cases = doubleClassCases(ss, es, today);
  const db = getDb();
  const claims = await db.select().from(appSettings).where(like(appSettings.key, 'auto:followup:%'));
  const sent = new Set(claims.map(c => c.key));
  const deadlineSent = new Set((await db.select().from(appSettings).where(like(appSettings.key, 'auto:frist:%'))).map(c => c.key));
  return {
    today,
    digests: digests.map(d => ({ staff: `${d.staff.firstName} ${d.staff.lastName}`, muted: digestOff.has(d.staff.id), students: d.students.length })),
    followUps: cases.filter(followUpDue).filter(c => !sent.has(followUpKey(c.student.id, c.passedDate))).map(c => ({ student: `${c.student.lastName}, ${c.student.firstName}`, studentNo: c.student.studentNo, passedClass: c.passedClass, openClasses: c.openClasses, days: c.days, email: Boolean(c.student.email), sms: Boolean(smsPhone(c.student.phone)) })),
    doubleClassCases: cases.length,
    deadlineReminders: deadlineReminderCases(ss, es, today).filter(c => !deadlineSent.has(deadlineReminderKey(c.student.id, c.deadline))).map(c => ({ student: `${c.student.lastName}, ${c.student.firstName}`, studentNo: c.student.studentNo, classes: c.classes, deadline: c.deadline, daysLeft: c.daysLeft, email: Boolean(c.student.email.trim()) })),
  };
}

export const followUpKey = (studentId: string, passedDate: string) => `auto:followup:${studentId}:${passedDate}`;

type Outcome = { status: string; providerMessageId: string };
async function logged(studentId: string, channel: 'email' | 'sms', recipient: string, subject: string, body: string, send: () => Promise<Outcome>, related = 'auto:doppelklasse') {
  const db = getDb(), id = crypto.randomUUID(), stamp = new Date().toISOString();
  await db.insert(communicationMessages).values({ id, studentId, channel, direction: 'ausgehend', recipient, subject, body, status: 'unklar', relatedContractId: related, createdAt: stamp, updatedAt: stamp });
  let outcome: Outcome = { status: 'unklar', providerMessageId: '' };
  try { outcome = await send(); } catch { /* unklarer Versand: nicht wiederholen */ }
  await db.update(communicationMessages).set({ status: outcome.status, providerMessageId: outcome.providerMessageId, sentAt: outcome.status === 'versendet' ? stamp : '', updatedAt: new Date().toISOString() }).where(eq(communicationMessages.id, id));
  return outcome.status;
}

export async function runAutoMessages({ now = new Date() }: { now?: Date } = {}) {
  const settings = await loadAutoMessageSettings();
  const today = berlinToday(now);
  const report = { today, settings, digestsSent: 0, digestsSkipped: 0, followUpsSent: 0, followUpsSkipped: 0, deadlineRemindersSent: 0, deadlineRemindersSkipped: 0, alreadyProcessed: 0, failed: 0 };
  if (!settings.instructorDigest && !settings.doubleClassFollowUp && !settings.deadlineReminder) return report;
  const db = getDb();
  const { ss, es, as, staff, assigned, digestOff } = await loadData();
  let budget = MAX_PER_RUN;

  // 1) Wochenhinweis an Fahrlehrer – nur montags, je Fahrlehrer und Woche höchstens einmal.
  if (settings.instructorDigest && berlinWeekday(now) === 'Mon') {
    for (const d of inactiveByInstructor(ss, es, as, staff, assigned, today)) {
      if (digestOff.has(d.staff.id)) { report.digestsSkipped++; continue; }
      if (budget-- <= 0) break;
      const key = `auto:digest:${d.staff.id}:${today}`, stamp = new Date().toISOString();
      const claimed = await db.insert(appSettings).values({ key, value: JSON.stringify({ status: 'sending' }), updatedAt: stamp }).onConflictDoNothing().returning({ key: appSettings.key });
      if (!claimed.length) { report.alreadyProcessed++; continue; }
      const mail = digestMail(d, today);
      let status = 'unklar';
      try { const r = await sendBrevoMail({ toEmail: d.staff.email, toName: `${d.staff.firstName} ${d.staff.lastName}`, subject: mail.subject, text: mail.text, tags: ['ftg-wochenhinweis'] }); status = r.messageId ? 'versendet' : 'unklar'; } catch { status = 'fehlgeschlagen'; }
      await db.update(appSettings).set({ value: JSON.stringify({ status, students: d.students.length }), updatedAt: new Date().toISOString() }).where(eq(appSettings.key, key));
      if (status === 'versendet') report.digestsSent++; else report.failed++;
    }
  }

  // 2) Doppelklassen: einmalige Nachricht nach einem Monat (E-Mail und SMS).
  if (settings.doubleClassFollowUp) {
    for (const c of doubleClassCases(ss, es, today).filter(followUpDue)) {
      const s = c.student, email = s.email.trim(), phone = smsPhone(s.phone || '');
      const smsAllowed = Boolean(phone) && parseData(s.data).smsAppointmentsOptOut !== true;
      if (!email && !smsAllowed) { report.followUpsSkipped++; continue; }
      if (budget-- <= 0) break;
      const key = followUpKey(s.id, c.passedDate), stamp = new Date().toISOString();
      const claimed = await db.insert(appSettings).values({ key, value: JSON.stringify({ status: 'sending' }), updatedAt: stamp }).onConflictDoNothing().returning({ key: appSettings.key });
      if (!claimed.length) { report.alreadyProcessed++; continue; }
      const t = followUpTexts(c), results: Record<string, string> = {};
      if (email) results.email = await logged(s.id, 'email', email, t.subject, t.email, async () => {
        const r = await sendBrevoMail({ toEmail: email, toName: `${s.firstName} ${s.lastName}`, subject: t.subject, text: t.email, tags: ['ftg-doppelklasse'] });
        return { status: r.messageId ? 'versendet' : 'unklar', providerMessageId: r.messageId || '' };
      });
      if (smsAllowed) results.sms = await logged(s.id, 'sms', s.phone, t.subject, t.sms, async () => {
        const response = await submitBrevoSms(s.phone, t.sms, 'ftg-doppelklasse');
        if (!response.ok) return { status: 'fehlgeschlagen', providerMessageId: '' };
        const r = await response.json() as { messageId?: string | number };
        return { status: r.messageId != null ? 'versendet' : 'unklar', providerMessageId: r.messageId != null ? String(r.messageId) : '' };
      });
      await db.update(appSettings).set({ value: JSON.stringify({ status: 'erledigt', sentOn: today, ...results }), updatedAt: new Date().toISOString() }).where(eq(appSettings.key, key));
      if (Object.values(results).includes('versendet')) report.followUpsSent++; else report.failed++;
    }
  }
  // 3) Fristablauf: einmalig 3 Monate vor Ablauf der TÜV-Frist eine E-Mail an den Fahrschüler.
  if (settings.deadlineReminder) {
    for (const c of deadlineReminderCases(ss, es, today)) {
      const s = c.student, email = s.email.trim();
      if (!email) { report.deadlineRemindersSkipped++; continue; }
      if (budget-- <= 0) break;
      const key = deadlineReminderKey(s.id, c.deadline), stamp = new Date().toISOString();
      const claimed = await db.insert(appSettings).values({ key, value: JSON.stringify({ status: 'sending' }), updatedAt: stamp }).onConflictDoNothing().returning({ key: appSettings.key });
      if (!claimed.length) { report.alreadyProcessed++; continue; }
      const mail = deadlineReminderMail(c);
      const status = await logged(s.id, 'email', email, mail.subject, mail.text, async () => {
        const r = await sendBrevoMail({ toEmail: email, toName: `${s.firstName} ${s.lastName}`, subject: mail.subject, text: mail.text, tags: ['ftg-fristablauf'] });
        return { status: r.messageId ? 'versendet' : 'unklar', providerMessageId: r.messageId || '' };
      }, 'auto:fristablauf');
      await db.update(appSettings).set({ value: JSON.stringify({ status, sentOn: today, classes: c.classes }), updatedAt: new Date().toISOString() }).where(eq(appSettings.key, key));
      if (status === 'versendet') report.deadlineRemindersSent++; else report.failed++;
    }
  }
  return report;
}
