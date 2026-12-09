// Chronologie eines Fahrschülers: liest alle Vorgänge und baut daraus eine zeitliche Liste (nur lesen).
import { and, eq, inArray, like } from 'drizzle-orm';
import { getDb } from '@/db';
import { appSettings, auditLogs, bankEntries, cashEntries, communicationMessages, dunningLetters, installmentAgreements, installmentDeferrals, installmentReceipts, installmentSchedule, invoices, legacyTrainings, paymentAllocations, serviceEntries, studentContracts, studentEvents, students, appointments } from '@/db/schema';
import { legacyEvents } from '@/lib/legacy-events';
import { buildTimeline } from '@/lib/student-timeline';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params, db = getDb();
    const [student] = await db.select().from(students).where(eq(students.id, id)).limit(1);
    if (!student) return Response.json({ error: 'Fahrschüler nicht gefunden.' }, { status: 404 });
    const [events, legacy, services, bills, messages, agreements, contracts, audits] = await Promise.all([
      db.select({ e: studentEvents, licenseClass: appointments.licenseClass }).from(studentEvents).leftJoin(appointments, eq(studentEvents.appointmentId, appointments.id)).where(eq(studentEvents.studentId, id)),
      db.select().from(legacyTrainings).where(eq(legacyTrainings.studentId, id)),
      db.select().from(serviceEntries).where(eq(serviceEntries.studentId, id)),
      db.select().from(invoices).where(eq(invoices.studentId, id)),
      db.select().from(communicationMessages).where(eq(communicationMessages.studentId, id)),
      db.select().from(installmentAgreements).where(eq(installmentAgreements.studentId, id)),
      db.select().from(studentContracts).where(eq(studentContracts.studentId, id)),
      db.select().from(auditLogs).where(and(eq(auditLogs.entityType, 'student'), eq(auditLogs.entityId, id))),
    ]);
    const invoiceIds = bills.map(b => b.id), planIds = agreements.map(a => a.id);
    const [allocations, letters, schedules, receipts, deferrals] = await Promise.all([
      invoiceIds.length ? db.select({ a: paymentAllocations, bookingDate: bankEntries.bookingDate, counterparty: bankEntries.counterparty, purpose: bankEntries.purpose }).from(paymentAllocations).leftJoin(bankEntries, eq(paymentAllocations.bankEntryId, bankEntries.id)).where(inArray(paymentAllocations.invoiceId, invoiceIds)) : Promise.resolve([]),
      invoiceIds.length ? db.select().from(dunningLetters).where(inArray(dunningLetters.invoiceId, invoiceIds)) : Promise.resolve([]),
      planIds.length ? db.select().from(installmentSchedule).where(inArray(installmentSchedule.agreementId, planIds)) : Promise.resolve([]),
      planIds.length ? db.select().from(installmentReceipts).where(inArray(installmentReceipts.agreementId, planIds)) : Promise.resolve([]),
      planIds.length ? db.select().from(installmentDeferrals).where(inArray(installmentDeferrals.agreementId, planIds)) : Promise.resolve([]),
    ]);
    const rateIds = new Set(schedules.map(r => r.id));
    const officeRecords = rateIds.size ? (await db.select({ key: appSettings.key, value: appSettings.value }).from(appSettings).where(like(appSettings.key, 'rate-office:%'))).filter(r => rateIds.has(r.key.split(':')[1])) : [];
    // Barzahlungen (Kasse) haben das Buchungsdatum am Kasseneintrag.
    const cashIds = allocations.map(a => a.a.bankEntryId).filter(b => b.startsWith('cash:')).map(b => b.slice(5));
    const cash = cashIds.length ? await db.select().from(cashEntries).where(inArray(cashEntries.id, cashIds)) : [];
    const payments = allocations.map(({ a, bookingDate, counterparty, purpose }) => {
      const c = a.bankEntryId.startsWith('cash:') ? cash.find(x => x.id === a.bankEntryId.slice(5)) : undefined;
      return { id: a.id, invoiceId: a.invoiceId, amountCents: a.amountCents, createdAt: a.createdAt, bookingDate: bookingDate || c?.entryDate || '', counterparty: counterparty || '', purpose: c ? c.description : purpose || '', source: c ? 'kasse' : 'bank' };
    });
    const ownEvents = events.map(({ e, licenseClass }) => ({ ...e, licenseClass: licenseClass || '' }));
    const timeline = buildTimeline({
      student, events: [...ownEvents, ...legacyEvents(legacy)], services, invoices: bills, payments, messages, dunningLetters: letters,
      agreements, schedules, receipts, deferrals, officeRecords, contracts, audits,
    });
    return Response.json({ generatedAt: new Date().toISOString(), student: { id: student.id, studentNo: student.studentNo, name: `${student.lastName}, ${student.firstName}`, birthDate: student.birthDate }, timeline }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return Response.json({ error: 'Chronologie konnte nicht geladen werden.' }, { status: 500 }); }
}
