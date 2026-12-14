// Sammelversand nach dem Rechnungslauf (reine Logik ohne Datenbank und Versand – dadurch gut testbar).
// Ablauf je Rechnung: Entwurf freigeben → E-Rechnungs-PDF per E-Mail → Hinweis „Neue Rechnung“
// in der Fahrschüler-App → SMS. Jeder Kanal ist in den Einstellungen einzeln abschaltbar.

export const INVOICE_DISPATCH_KEY = 'invoice_dispatch';
export type InvoiceDispatchSettings = { email: boolean; portal: boolean; sms: boolean };
// Ab Werk eingeschaltet (Entscheidung Dez. 2026: E-Mail, App-Hinweis und SMS).
export const invoiceDispatchDefaults: InvoiceDispatchSettings = { email: true, portal: true, sms: true };

export function parseInvoiceDispatchSettings(value: string | undefined | null): InvoiceDispatchSettings {
  try {
    const raw = JSON.parse(value || '{}') as Record<string, unknown>;
    return { email: raw.email !== false, portal: raw.portal !== false, sms: raw.sms !== false };
  } catch { return { ...invoiceDispatchDefaults }; }
}

export const euro = (cents: number) => (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
export const deDate = (iso: string) => iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '';

export type DispatchInvoice = { invoiceNo: string; issueDate: string; dueDate: string; grossAmountCents: number; status: string; recipient: string };

// E-Mail beim ersten Versand (ohne „erneut“).
export function firstInvoiceMail(bill: DispatchInvoice, eInvoice: boolean) {
  const subject = `Rechnung ${bill.invoiceNo} · Fahrschulteam Thorsten Gels`;
  const payment = bill.status === 'bezahlt'
    ? 'Der Betrag ist bereits mit Ihrem Guthaben verrechnet. Sie müssen nichts überweisen.'
    : `Bitte überweisen Sie den Betrag bis zum ${deDate(bill.dueDate)} unter Angabe der Rechnungsnummer.`;
  const lines = [
    'Guten Tag,', '',
    `anbei erhalten Sie die Rechnung ${bill.invoiceNo} vom ${deDate(bill.issueDate)} über ${euro(bill.grossAmountCents)} als PDF.`,
    payment,
    ...(eInvoice ? ['', 'Die PDF-Datei ist zugleich eine E-Rechnung (ZUGFeRD): Firmen und Buchhaltungsprogramme können die Rechnungsdaten automatisch einlesen.'] : []),
    '', 'Die Rechnung finden Sie außerdem jederzeit in der Fahrschüler-App unter „Leistungen & Finanzen“.',
    '', 'Mit freundlichen Grüßen', 'Fahrschulteam Thorsten Gels',
  ];
  return { subject, text: lines.join('\n') };
}

// E-Mail, wenn dieselbe Rechnung schon einmal verschickt wurde.
export function repeatInvoiceMail(invoiceNo: string) {
  return {
    subject: `Rechnung ${invoiceNo} · Fahrschulteam Thorsten Gels`,
    text: `Guten Tag,\n\nanbei erhalten Sie die Rechnung ${invoiceNo} erneut als PDF.\n\nMit freundlichen Grüßen\nFahrschulteam Thorsten Gels`,
  };
}

export function portalNotice(bill: DispatchInvoice) {
  return {
    subject: `Neue Rechnung ${bill.invoiceNo}`,
    text: `Neue Rechnung ${bill.invoiceNo} vom ${deDate(bill.issueDate)} über ${euro(bill.grossAmountCents)}. Du findest sie unter „Leistungen & Finanzen“.`,
  };
}

export function invoiceSms(firstName: string, bill: DispatchInvoice, emailSent: boolean) {
  const where = emailSent ? 'in deinem E-Mail-Postfach und in der Fahrschüler-App' : 'in der Fahrschüler-App';
  return `Fahrschulteam: Hallo ${firstName.trim() || 'zusammen'}, deine Rechnung ${bill.invoiceNo} über ${euro(bill.grossAmountCents)} ist da. Du findest sie ${where}.`;
}

export type ChannelResult = 'versendet' | 'fehlgeschlagen' | 'unklar' | 'aus' | 'fehlt';
export const channelResultLabel: Record<ChannelResult, string> = {
  versendet: 'versendet', fehlgeschlagen: 'fehlgeschlagen', unklar: 'unklar – bitte prüfen', aus: 'ausgeschaltet', fehlt: 'keine Adresse',
};
