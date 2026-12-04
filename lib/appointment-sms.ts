import {submitBrevoSms} from './brevo-sms';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { appSettings, appointments, students } from '@/db/schema';
import { appointmentSmsText, smsPhone } from './appointment-sms-format';

export type SmsNotice = { status: 'off' | 'accepted' | 'failed' | 'unknown' | 'skipped'; message: string };
export const smsConfigured = () => Boolean(env.BREVO_API_KEY);

// Booking success and SMS success are independent. Claim before sending so a
// replay cannot send the same notification twice, including ambiguous timeouts.
export async function notifyNewDrivingAppointment(id: string, staffId: string): Promise<SmsNotice> {
  let claimedKey = '';
  const db = getDb();
  const persist = async (notice: SmsNotice, messageId = '') => {
    await db.update(appSettings).set({ value: JSON.stringify({ ...notice, messageId }), updatedAt: new Date().toISOString() }).where(eq(appSettings.key, claimedKey));
    return notice;
  };
  try {
    const [settings] = await db.select().from(appSettings).where(eq(appSettings.key, `mobile:${staffId}`));
    if (JSON.parse(settings?.value || '{}').smsAppointmentsEnabled !== true) return { status: 'off', message: '' };
    const [appointment] = await db.select().from(appointments).where(eq(appointments.id, id));
    if (!appointment || appointment.type !== 'fahrstunde' || appointment.status !== 'geplant' || !appointment.studentId) return { status: 'skipped', message: '' };
    const nowInBerlin = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
    if (`${appointment.appointmentDate} ${appointment.startTime}` <= nowInBerlin) return { status: 'skipped', message: 'Keine SMS: Der Termin liegt bereits in der Vergangenheit.' };
    const [student] = await db.select().from(students).where(eq(students.id, appointment.studentId));
    const phone = student && smsPhone(student.phone);
    if (!phone) return { status: 'skipped', message: 'Keine SMS: In der Schülerakte fehlt eine gültige Mobilnummer.' };
    if (JSON.parse(student.data || '{}').smsAppointmentsOptOut === true) return { status: 'skipped', message: 'Keine SMS: Terminbenachrichtigungen sind für diesen Schüler abgelehnt.' };
    if (!env.BREVO_API_KEY) return { status: 'failed', message: 'Keine SMS: Der Versandzugang ist nicht eingerichtet.' };
    claimedKey = `sms:appointment:${staffId}:${id}`;
    const claimed = await db.insert(appSettings).values({ key: claimedKey, value: JSON.stringify({status:'unknown',message:'SMS-Versand wird geprüft.'}) }).onConflictDoNothing().returning({key:appSettings.key});
    if (!claimed.length) return { status: 'skipped', message: 'Für diesen Termin wurde der SMS-Versand bereits bearbeitet.' };
    const response = await submitBrevoSms(phone, appointmentSmsText(appointment.appointmentDate, appointment.startTime, appointment.endTime), 'ftg-fahrstunde');
    if (!response.ok) return await persist({ status: 'failed', message: 'Fahrstunde gespeichert. SMS nicht versendet: Bitte SMS-Freigabe, Absender und Guthaben in Brevo prüfen.' });
    const result = await response.json() as {messageId?: string | number};
    if (result.messageId === undefined) return await persist({status:'unknown',message:'Fahrstunde gespeichert. Der SMS-Versand konnte nicht eindeutig bestätigt werden. Bitte in Brevo prüfen.'});
    return await persist({status:'accepted',message:'SMS-Terminbenachrichtigung an den Versanddienst übergeben.'},String(result.messageId));
  } catch {
    const notice: SmsNotice = { status: 'unknown', message: 'Fahrstunde gespeichert. Der SMS-Versand konnte nicht eindeutig bestätigt werden. Bitte in Brevo prüfen.' };
    if (claimedKey) { try { await persist(notice); } catch {} }
    return notice;
  }
}
