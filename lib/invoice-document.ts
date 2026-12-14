import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { invoices, students } from '@/db/schema';
import { readInvoiceIssuer } from './invoice-issuer';
import { portalInvoicePdf } from './portal-invoice-pdf';
import { ftgLogoBytes } from './ftg-logo-data';
import { ZUGFERD_FILE_NAME, zugferdXml } from './zugferd-xml';

type Invoice = Parameters<typeof portalInvoicePdf>[0] & { id: string; studentId?: string; documentType?: string; relatedInvoiceId?: string };

// Stored PDFs are immutable originals. DIN formatting applies only when a PDF
// is first generated; an already archived file is never silently replaced.
// v6 = bisherige PDF-Rechnungen (bleiben unverändert), v7 = PDF/A-3 mit E-Rechnung (ZUGFeRD) ab Dezember 2026.
const LEGACY_KEY = (id: string) => `invoices/${id}-layout-v6.pdf`;
const CURRENT_KEY = (id: string) => `invoices/${id}-layout-v7.pdf`;

export async function invoiceDocument(invoice: Invoice, origin: string): Promise<Uint8Array> {
  void origin;
  // Entwürfe ändern sich noch: immer frisch erzeugen und nie ablegen.
  const draft = invoice.status === 'entwurf';
  if (!draft) {
    for (const key of [LEGACY_KEY(invoice.id), CURRENT_KEY(invoice.id)]) {
      const stored = await env.DOCUMENTS.get(key);
      if (stored) return new Uint8Array(await stored.arrayBuffer());
    }
  }
  const issuer = await readInvoiceIssuer();
  if (!issuer.taxId || !issuer.iban) throw new Error('Rechnungsangaben sind noch nicht vollständig.');
  // Führerscheinklasse des Schülers: bestimmt den Hinweis bei Positionen ohne Umsatzsteuer.
  let licenseClass = '';
  if (invoice.studentId) {
    try { const [student] = await getDb().select({ licenseClass: students.licenseClass }).from(students).where(eq(students.id, invoice.studentId)).limit(1); licenseClass = student?.licenseClass ?? ''; } catch { /* Hinweis fällt auf „Gebühren/Auslagen“ zurück */ }
  }
  let eInvoice: { name: string; xml: string } | undefined;
  // Entwürfe sind keine Rechnungen und bekommen deshalb keine E-Rechnung.
  if (!draft && issuer.eInvoice !== 'aus') {
    try {
      let originalNo = '';
      if (invoice.documentType === 'storno' && invoice.relatedInvoiceId) {
        const [original] = await getDb().select({ invoiceNo: invoices.invoiceNo }).from(invoices).where(eq(invoices.id, invoice.relatedInvoiceId)).limit(1);
        originalNo = original?.invoiceNo ?? '';
      }
      eInvoice = { name: ZUGFERD_FILE_NAME, xml: zugferdXml(invoice, issuer, originalNo, licenseClass) };
    } catch (error) {
      // Rechnung trotzdem ausgeben (wie bisher als PDF), Fehler im Protokoll sichtbar machen.
      console.error(`E-Rechnung ${invoice.invoiceNo} nicht erzeugt: ${(error as Error).message}`);
    }
  }
  const bytes = await portalInvoicePdf({ ...invoice, licenseClass, status: invoice.status === 'storniert' ? 'offen' : invoice.status }, issuer, ftgLogoBytes(), eInvoice);
  if (!draft) await env.DOCUMENTS.put(CURRENT_KEY(invoice.id), bytes, { httpMetadata: { contentType: 'application/pdf' } });
  return bytes;
}
