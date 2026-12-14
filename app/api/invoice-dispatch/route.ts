// Sammelversand nach dem Rechnungslauf: Entwürfe freigeben und als E-Rechnung verschicken.
// GET  → Einstellungen + alle Rechnungsentwürfe mit Kontaktdaten
// PUT  → Schalter E-Mail / App-Hinweis / SMS speichern
// POST → genau EINE Rechnung freigeben und versenden (die Oberfläche ruft das je Rechnung nacheinander auf,
//        damit auch große Läufe nicht an Zeitgrenzen scheitern und der Fortschritt sichtbar bleibt).
import { and, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/db';
import { appSettings, communicationMessages, invoices, students } from '@/db/schema';
import { auditActor, writeAuditLog } from '@/lib/audit-log';
import { sendBrevoMail } from '@/lib/brevo-mail';
import { submitBrevoSms } from '@/lib/brevo-sms';
import { smsPhone } from '@/lib/appointment-sms-format';
import { invoiceDocument } from '@/lib/invoice-document';
import { readInvoiceIssuer } from '@/lib/invoice-issuer';
import { changeInvoiceStatus, InvoiceConflict } from '@/lib/invoice-write';
import { officeRequest, privateHeaders } from '@/lib/portal-auth';
import {
  firstInvoiceMail, INVOICE_DISPATCH_KEY, invoiceSms, parseInvoiceDispatchSettings, portalNotice,
  type ChannelResult, type InvoiceDispatchSettings,
} from '@/lib/invoice-dispatch';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: privateHeaders });
const parse = (value: string) => { try { return JSON.parse(value || '{}') as Record<string, unknown>; } catch { return {}; } };
const billingEmail = (student: typeof students.$inferSelect) => String(parse(student.data).billingEmail || student.email || '').trim();

async function loadSettings(): Promise<InvoiceDispatchSettings> {
  const [row] = await getDb().select().from(appSettings).where(eq(appSettings.key, INVOICE_DISPATCH_KEY)).limit(1);
  return parseInvoiceDispatchSettings(row?.value);
}

export async function GET(request: Request) {
  if (!officeRequest(request)) return json({ error: 'Nur die Verwaltung darf Rechnungen versenden.' }, 403);
  try {
    // Nur die Schalter (Einstellungsseite) – unabhängig von der Entwurfsliste.
    if (new URL(request.url).searchParams.get('nur') === 'einstellungen') return await loadSettings().then(settings => json({ settings }), () => json({ error: 'Einstellungen konnten nicht geladen werden.' }, 500));
    const db = getDb();
    const drafts = await db.select().from(invoices).where(eq(invoices.status, 'entwurf'));
    const ids = [...new Set(drafts.map(bill => bill.studentId))];
    const people = ids.length ? await db.select().from(students).where(inArray(students.id, ids)) : [];
    const byId = new Map(people.map(person => [person.id, person]));
    const list = drafts.filter(bill => bill.documentType !== 'storno').map(bill => {
      const student = byId.get(bill.studentId);
      return {
        id: bill.id, invoiceNo: bill.invoiceNo, issueDate: bill.issueDate, grossAmountCents: bill.grossAmountCents, recipient: bill.recipient,
        studentId: bill.studentId, studentName: student ? `${student.firstName} ${student.lastName}` : 'Unbekannter Fahrschüler', studentNo: student?.studentNo || '',
        email: student ? billingEmail(student) : '', phone: student?.phone || '', smsReady: Boolean(student && smsPhone(student.phone)),
      };
    }).sort((a, b) => a.studentName.localeCompare(b.studentName, 'de'));
    return json({ settings: await loadSettings(), drafts: list });
  } catch { return json({ error: 'Rechnungsentwürfe konnten nicht geladen werden.' }, 500); }
}

export async function PUT(request: Request) {
  if (!officeRequest(request)) return json({ error: 'Nur die Verwaltung darf diese Einstellung ändern.' }, 403);
  try {
    const body = await request.json() as Record<string, unknown>;
    const current = await loadSettings(), next = { ...current };
    let changed = false;
    for (const key of ['email', 'portal', 'sms'] as const) if (typeof body[key] === 'boolean') { next[key] = body[key] as boolean; changed = true; }
    if (!changed) return json({ error: 'Ungültige Einstellung.' }, 400);
    const now = new Date().toISOString(), value = JSON.stringify(next);
    await getDb().insert(appSettings).values({ key: INVOICE_DISPATCH_KEY, value, updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: now } });
    await writeAuditLog({ entityType: 'settings', entityId: INVOICE_DISPATCH_KEY, action: 'update', summary: 'Rechnungsversand nach dem Sammellauf geändert', details: { vorher: current, nachher: next }, actor: auditActor(request) }).catch(() => undefined);
    return json({ ok: true, settings: next });
  } catch { return json({ error: 'Einstellung konnte nicht gespeichert werden.' }, 500); }
}

export async function POST(request: Request) {
  if (!officeRequest(request)) return json({ error: 'Nur die Verwaltung darf Rechnungen versenden.' }, 403);
  let invoiceId = '';
  try { invoiceId = String((await request.json() as { invoiceId?: unknown }).invoiceId || '').slice(0, 80); } catch { /* unten geprüft */ }
  if (!invoiceId) return json({ error: 'Rechnung fehlt.' }, 400);
  const db = getDb();
  let [bill] = await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1);
  if (!bill) return json({ error: 'Rechnung nicht gefunden.' }, 404);
  if (bill.status === 'storniert') return json({ error: 'Stornierte Rechnungen werden nicht versendet.' }, 409);
  const [student] = await db.select().from(students).where(eq(students.id, bill.studentId)).limit(1);
  if (!student) return json({ error: 'Fahrschüler nicht gefunden.' }, 404);

  // 1) Freigeben (bei einem erneuten Versuch ist die Rechnung schon „offen“ – dann nur fehlende Kanäle nachholen).
  let released = false;
  if (bill.status === 'entwurf') {
    try { await changeInvoiceStatus(bill, 'offen'); }
    catch (error) {
      if (error instanceof InvoiceConflict) return json({ error: 'Die Rechnung wurde zwischenzeitlich geändert. Bitte die Liste aktualisieren.' }, 409);
      return json({ error: 'Die Rechnung konnte nicht freigegeben werden.' }, 500);
    }
    const before = bill;
    [bill] = await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1);
    released = true;
    await writeAuditLog({ entityType: 'invoice', entityId: bill.id, action: 'Status geändert', summary: `Rechnung ${bill.invoiceNo}: entwurf → ${bill.status} (Sammelversand).`, actor: auditActor(request), details: { studentId: bill.studentId, reason: 'Sammelversand nach Rechnungslauf', before: { status: before.status, datevStatus: before.datevStatus }, after: { status: bill.status, datevStatus: bill.datevStatus } } });
  }

  const settings = await loadSettings();
  const issuer = await readInvoiceIssuer();
  const already = await db.select({ channel: communicationMessages.channel }).from(communicationMessages)
    .where(and(eq(communicationMessages.relatedInvoiceId, bill.id), eq(communicationMessages.status, 'versendet'), eq(communicationMessages.direction, 'ausgehend')));
  const done = new Set(already.map(row => row.channel));
  const now = () => new Date().toISOString();
  async function log(channel: string, recipient: string, subject: string, body: string, status: string, providerMessageId = '') {
    const at = now();
    await db.insert(communicationMessages).values({
      id: crypto.randomUUID(), studentId: student.id, channel, direction: 'ausgehend', recipient, subject, body, status, providerMessageId,
      relatedInvoiceId: bill.id, relatedContractId: '', sentAt: status === 'versendet' ? at : '', createdAt: at, updatedAt: at,
    });
  }
  const result: { email: ChannelResult; portal: ChannelResult; sms: ChannelResult } = { email: 'aus', portal: 'aus', sms: 'aus' };
  let failure = '';

  // 2) E-Mail mit der E-Rechnungs-PDF
  if (settings.email) {
    const recipient = billingEmail(student);
    if (done.has('email')) result.email = 'versendet';
    else if (!recipient) result.email = 'fehlt';
    else {
      const mail = firstInvoiceMail(bill, issuer.eInvoice !== 'aus');
      let providerMessageId = '';
      try {
        const pdf = await invoiceDocument(bill, request.url);
        let binary = '';
        for (let i = 0; i < pdf.length; i += 0x8000) binary += String.fromCharCode(...pdf.subarray(i, i + 0x8000));
        const sent = await sendBrevoMail({
          toEmail: recipient, toName: `${student.firstName} ${student.lastName}`, subject: mail.subject, text: mail.text,
          tags: ['verwaltung', 'rechnung', 'sammelversand'],
          attachment: { name: `Rechnung-${bill.invoiceNo.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`, content: btoa(binary) },
        });
        providerMessageId = sent.messageId || '';
        result.email = 'versendet';
      } catch (error) {
        result.email = 'fehlgeschlagen';
        failure = error instanceof Error ? error.message : 'E-Mail konnte nicht versendet werden.';
      }
      await log('email', recipient, mail.subject, mail.text, result.email, providerMessageId);
    }
  }

  // 3) Hinweis „Neue Rechnung“ in der Fahrschüler-App
  if (settings.portal) {
    if (done.has('portal')) result.portal = 'versendet';
    else { const notice = portalNotice(bill); await log('portal', 'Fahrschüler-App', notice.subject, notice.text, 'versendet'); result.portal = 'versendet'; }
  }

  // 4) SMS an den Fahrschüler
  if (settings.sms) {
    if (done.has('sms')) result.sms = 'versendet';
    else if (!smsPhone(student.phone)) result.sms = 'fehlt';
    else {
      const text = invoiceSms(student.firstName, bill, result.email === 'versendet');
      let providerMessageId = '';
      try {
        const response = await submitBrevoSms(student.phone, text, 'ftg-rechnung');
        if (!response.ok) result.sms = 'fehlgeschlagen';
        else { const r = await response.json() as { messageId?: string | number }; result.sms = r.messageId != null ? 'versendet' : 'unklar'; providerMessageId = r.messageId != null ? String(r.messageId) : ''; }
      } catch (error) { result.sms = 'fehlgeschlagen'; failure ||= error instanceof Error ? error.message : 'SMS konnte nicht versendet werden.'; }
      await log('sms', student.phone, `Rechnung ${bill.invoiceNo}`, text, result.sms, providerMessageId);
    }
  }

  return json({ ok: true, invoiceId: bill.id, invoiceNo: bill.invoiceNo, status: bill.status, released, ...result, failure });
}
