import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { communicationMessages, invoices, students } from '@/db/schema';
import { sendBrevoMail } from '@/lib/brevo-mail';
import { invoiceDocument } from '@/lib/invoice-document';
import { readInvoiceIssuer } from '@/lib/invoice-issuer';
import { firstInvoiceMail, repeatInvoiceMail } from '@/lib/invoice-dispatch';
import { officeRequest, privateHeaders } from '@/lib/portal-auth';

async function details(request: Request, id: string) {
  if (!officeRequest(request)) return { error: 'Nur die Verwaltung darf Rechnungen versenden.', status: 403 } as const;
  const db = getDb();
  const [invoice] = await db.select().from(invoices).where(eq(invoices.id, id)).limit(1);
  if (!invoice) return { error: 'Rechnung nicht gefunden.', status: 404 } as const;
  if (['entwurf', 'storniert'].includes(invoice.status)) return { error: 'Entwürfe und stornierte Rechnungen können nicht erneut versendet werden.', status: 409 } as const;
  const [student] = await db.select().from(students).where(eq(students.id, invoice.studentId)).limit(1);
  if (!student) return { error: 'Fahrschüler nicht gefunden.', status: 404 } as const;
  const [lastMail] = await db.select({ recipient: communicationMessages.recipient, sentAt: communicationMessages.sentAt })
    .from(communicationMessages)
    .where(and(eq(communicationMessages.relatedInvoiceId, id), eq(communicationMessages.status, 'versendet'), eq(communicationMessages.channel, 'email')))
    .orderBy(desc(communicationMessages.sentAt)).limit(1);
  let data: Record<string, unknown> = {};
  try { data = JSON.parse(student.data || '{}') as Record<string, unknown>; } catch { /* Use the account email. */ }
  const recipient = lastMail?.recipient || String(data.billingEmail || student.email || '').trim();
  if (!recipient) return { error: 'Keine Rechnungs-E-Mail-Adresse hinterlegt.', status: 409 } as const;
  return { db, invoice, student, recipient, lastMail };
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const result = await details(request, (await params).id);
  if ('error' in result) return Response.json({ error: result.error }, { status: result.status, headers: privateHeaders });
  return Response.json({ recipient: result.recipient, lastSentAt: result.lastMail?.sentAt || null }, { headers: privateHeaders });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const result = await details(request, (await params).id);
  if ('error' in result) return Response.json({ error: result.error }, { status: result.status, headers: privateHeaders });
  const { db, invoice, student, recipient, lastMail } = result;
  // „erneut“ nur, wenn diese Rechnung schon einmal per E-Mail rausging.
  const mail = lastMail ? repeatInvoiceMail(invoice.invoiceNo) : firstInvoiceMail(invoice, (await readInvoiceIssuer()).eInvoice !== 'aus');
  const subject = mail.subject, body = mail.text;
  const now = new Date().toISOString();
  let status = 'versendet', providerMessageId = '', failure = '';
  try {
    const pdf = await invoiceDocument(invoice, request.url);
    let binary = '';
    for (let i = 0; i < pdf.length; i += 0x8000) binary += String.fromCharCode(...pdf.subarray(i, i + 0x8000));
    const safeNo = invoice.invoiceNo.replace(/[^A-Za-z0-9_-]/g, '_');
    const sent = await sendBrevoMail({
      toEmail: recipient, toName: `${student.firstName} ${student.lastName}`,
      subject, text: body, tags: ['verwaltung', 'rechnung'],
      attachment: { name: `Rechnung-${safeNo}.pdf`, content: btoa(binary) },
    });
    providerMessageId = sent.messageId || '';
  } catch (error) {
    status = 'fehlgeschlagen';
    failure = error instanceof Error ? error.message : 'Die Rechnung konnte nicht versendet werden.';
  }
  await db.insert(communicationMessages).values({
    id: crypto.randomUUID(), studentId: student.id, channel: 'email', direction: 'ausgehend',
    recipient, subject, body, status, providerMessageId, relatedInvoiceId: invoice.id,
    relatedContractId: '', sentAt: status === 'versendet' ? now : '', createdAt: now, updatedAt: now,
  });
  if (failure) return Response.json({ error: `${failure} Der Versuch wurde im Kommunikationsverlauf festgehalten.` }, { status: 502, headers: privateHeaders });
  return Response.json({ recipient, sentAt: now }, { headers: privateHeaders });
}
