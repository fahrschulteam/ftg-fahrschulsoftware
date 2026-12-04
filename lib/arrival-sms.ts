import {submitBrevoSms} from './brevo-sms';
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { appSettings, students, staffMembers } from '@/db/schema';
import { arrivalSmsText, smsPhone, smsNeedsUnicode, type ArrivalKind } from './appointment-sms-format';
import type { SmsNotice } from './appointment-sms';

type DrivingAppointment = {id:string;studentId:string|null;appointmentDate:string;startTime:string;status:string;type:string};
export async function notifyArrival(appointment: DrivingAppointment, staffId: string, kind: ArrivalKind): Promise<SmsNotice> {
  const db = getDb();
  const key = `sms:arrival:${staffId}:${appointment.id}:${kind}`;
  let claimed = false;
  const save = async (notice: SmsNotice, messageId = '') => {
    await db.update(appSettings).set({value:JSON.stringify({...notice,kind,messageId}),updatedAt:new Date().toISOString()}).where(eq(appSettings.key,key));
    return notice;
  };
  try {
    const [settings] = await db.select().from(appSettings).where(eq(appSettings.key,`mobile:${staffId}`));
    if (JSON.parse(settings?.value || '{}').smsArrivalEnabled !== true) return {status:'off',message:'Ankunftsbenachrichtigungen sind in deinen Einstellungen ausgeschaltet.'};
    if (appointment.type !== 'fahrstunde' || !appointment.studentId || !['geplant','bestätigt'].includes(appointment.status)) return {status:'skipped',message:'Benachrichtigungen sind nur für bevorstehende Fahrstunden verfügbar.'};
    const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    if (appointment.appointmentDate !== today) return {status:'skipped',message:'Ankunftsbenachrichtigungen sind für Fahrstunden am heutigen Tag verfügbar.'};
    const [student] = await db.select().from(students).where(eq(students.id,appointment.studentId));
    const phone = student && smsPhone(student.phone);
    if (!student || !phone) return {status:'skipped',message:'SMS nicht gesendet: In der Schülerakte fehlt eine gültige Mobilnummer.'};
    if (JSON.parse(student.data || '{}').smsAppointmentsOptOut === true) return {status:'skipped',message:'SMS nicht gesendet: Der Schüler hat SMS-Benachrichtigungen abgelehnt.'};
    if (!env.BREVO_API_KEY) return {status:'failed',message:'SMS nicht gesendet: Der Versandzugang fehlt.'};
    const claim = await db.insert(appSettings).values({key,value:JSON.stringify({status:'unknown',message:'Der Versand dieser SMS konnte noch nicht bestätigt werden. Bitte in Brevo prüfen.',kind})}).onConflictDoNothing().returning({key:appSettings.key});
    if (!claim.length) {
      const [old] = await db.select().from(appSettings).where(eq(appSettings.key,key));
      const notice = JSON.parse(old?.value || '{}') as SmsNotice;
      return {status:notice.status || 'unknown',message:notice.status==='accepted'?'Diese Benachrichtigung wurde bereits an den Versanddienst übergeben.':notice.message || 'Diese Benachrichtigung wurde bereits bearbeitet. Bitte in Brevo prüfen.'};
    }
    claimed = true;
    const [instructor] = await db.select({firstName:staffMembers.firstName}).from(staffMembers).where(eq(staffMembers.id,staffId));
    const content = arrivalSmsText(kind,student.firstName,appointment.appointmentDate,appointment.startTime,instructor?.firstName || '');
    const response = await submitBrevoSms(phone, content, 'ftg-ankunft');
    if (!response.ok) return await save({status:'failed',message:'SMS nicht gesendet. Bitte SMS-Freigabe, Absender und Guthaben in Brevo prüfen.'});
    const result = await response.json() as {messageId?:string|number};
    if (result.messageId === undefined) return await save({status:'unknown',message:'SMS-Versand nicht eindeutig bestätigt. Bitte in Brevo prüfen.'});
    return await save({status:'accepted',message:'Deine Benachrichtigung wurde an den SMS-Versanddienst übergeben.'},String(result.messageId));
  } catch {
    const notice: SmsNotice = {status:'unknown',message:'SMS-Versand nicht eindeutig bestätigt. Bitte in Brevo prüfen, bevor du erneut benachrichtigst.'};
    if (claimed) {try {await save(notice);} catch {}}
    return notice;
  }
}
