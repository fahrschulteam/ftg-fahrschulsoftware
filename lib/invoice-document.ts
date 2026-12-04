import { env } from 'cloudflare:workers';
import { readInvoiceIssuer } from './invoice-issuer';
import { portalInvoicePdf } from './portal-invoice-pdf';

type Invoice = Parameters<typeof portalInvoicePdf>[0] & { id: string };

// Stored PDFs are immutable originals. DIN formatting applies only when a PDF
// is first generated; an already archived file is never silently replaced.
export async function invoiceDocument(invoice: Invoice, origin: string): Promise<Uint8Array> {
  const key = `invoices/${invoice.id}-layout-v6.pdf`;
  const stored = await env.DOCUMENTS.get(key);
  if (stored) return new Uint8Array(await stored.arrayBuffer());
  const issuer = await readInvoiceIssuer();
  if (!issuer.taxId || !issuer.iban) throw new Error('Rechnungsangaben sind noch nicht vollständig.');
  const logo = await fetch(new URL('/ftg-logo.jpg', origin), { cache: 'no-store' });
  if (!logo.ok) throw new Error('Rechnungslogo ist nicht verfügbar.');
  const bytes = await portalInvoicePdf({ ...invoice, status: invoice.status === 'storniert' ? 'offen' : invoice.status }, issuer, new Uint8Array(await logo.arrayBuffer()));
  await env.DOCUMENTS.put(key, bytes, { httpMetadata: { contentType: 'application/pdf' } });
  return bytes;
}
