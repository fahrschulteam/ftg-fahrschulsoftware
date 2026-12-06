import { env } from 'cloudflare:workers';
import { readInvoiceIssuer } from './invoice-issuer';
import { portalInvoicePdf } from './portal-invoice-pdf';
import { ftgLogoBytes } from './ftg-logo-data';

type Invoice = Parameters<typeof portalInvoicePdf>[0] & { id: string };

// Stored PDFs are immutable originals. DIN formatting applies only when a PDF
// is first generated; an already archived file is never silently replaced.
export async function invoiceDocument(invoice: Invoice, origin: string): Promise<Uint8Array> {
  void origin;
  // Entwürfe ändern sich noch: immer frisch erzeugen und nie ablegen.
  const draft = invoice.status === 'entwurf';
  const key = `invoices/${invoice.id}-layout-v6.pdf`;
  if (!draft) { const stored = await env.DOCUMENTS.get(key); if (stored) return new Uint8Array(await stored.arrayBuffer()); }
  const issuer = await readInvoiceIssuer();
  if (!issuer.taxId || !issuer.iban) throw new Error('Rechnungsangaben sind noch nicht vollständig.');
  const bytes = await portalInvoicePdf({ ...invoice, status: invoice.status === 'storniert' ? 'offen' : invoice.status }, issuer, ftgLogoBytes());
  if (!draft) await env.DOCUMENTS.put(key, bytes, { httpMetadata: { contentType: 'application/pdf' } });
  return bytes;
}
