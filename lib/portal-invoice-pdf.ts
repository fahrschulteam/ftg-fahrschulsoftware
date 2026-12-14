import {DIN5008,mm,dinIban} from './din-5008';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import * as fontkitModule from '@pdf-lib/fontkit';
import { invoiceFontBold, invoiceFontRegular } from './invoice-pdfa-assets';
import { finishInvoicePdfA } from './invoice-pdfa';
import { zeroRateNotes } from './zugferd-xml';
import type { InvoiceIssuer } from './invoice-issuer';
import { groupInvoiceLines, type InvoiceLine } from './invoice-lines';

type Invoice = { licenseClass?: string; invoiceNo: string; recipient: string; recipientAddress: string; issueDate: string; serviceDate: string; dueDate: string; items: string; netAmountCents: number; taxAmountCents: number; grossAmountCents: number; status: string };
const money = (cents: number) => (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const date = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').reverse().join('.') : value || '–';
const printable = (value: string) => value.replace(/[\u2013\u2014]/g, '-').replace(/\u2022/g, '·').replace(/\u00a0/g, ' ').replace(/[^\x20-\x7E\xA0-\xFF\u20AC\u2018-\u201E\n]/g, '?') /* eingebettete Schrift: deutsche Anführungszeichen möglich */;

// eInvoiceXml: eingebettete E-Rechnung (ZUGFeRD). Ohne XML entsteht trotzdem eine PDF/A-3 mit eingebetteten Schriften.
export async function portalInvoicePdf(invoice: Invoice, issuer: InvoiceIssuer, logoBytes: Uint8Array, eInvoiceXml?: { name: string; xml: string }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  // UMD-Paket: je nach Bundler liegt fontkit unter .default oder direkt im Modul.
  pdf.registerFontkit(((fontkitModule as unknown as { default?: unknown }).default ?? fontkitModule) as Parameters<typeof pdf.registerFontkit>[0]);
  const logo = await pdf.embedJpg(logoBytes);
  // Schriften werden eingebettet (PDF/A); Liberation Sans hat dieselben Maße wie Helvetica.
  const regular = await pdf.embedFont(invoiceFontRegular(), { subset: true });
  const bold = await pdf.embedFont(invoiceFontBold(), { subset: true });
  const red = rgb(.75, .08, .15), charcoal = rgb(.14, .17, .20), gray = rgb(.38, .43, .48);
  const pale = rgb(.96, .97, .98), border = rgb(.85, .87, .89), headGray = rgb(.89, .90, .92);
  const W = mm(DIN5008.width), H = mm(DIN5008.height), L = mm(DIN5008.left), R = W - mm(DIN5008.right);
  let page!: PDFPage, y = 0, pageNo = 0;
  function write(value: string, x: number, baseline: number, size = 10, font: PDFFont = regular, color = charcoal) {
    page.drawText(printable(value), { x, y: baseline, size, font, color });
  }
  function right(value: string, edge: number, baseline: number, size = 10, font: PDFFont = regular, color = charcoal) {
    write(value, edge - font.widthOfTextAtSize(printable(value), size), baseline, size, font, color);
  }
  function rule(baseline: number, color = border) {
    page.drawLine({ start: { x: L, y: baseline }, end: { x: R, y: baseline }, thickness: .7, color });
  }
  function wrap(value: string, maxWidth: number, size: number, font = regular) {
    const result: string[] = [];
    for (const paragraph of printable(value).split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(word,size)>maxWidth) {
          if(line){result.push(line);line='';}
          for(const ch of word){if(font.widthOfTextAtSize(line+ch,size)>maxWidth){result.push(line);line='';}line+=ch;}
        } else if (line && font.widthOfTextAtSize(next, size) > maxWidth) { result.push(line); line = word; }
        else line = next;
      }
      if (line) result.push(line);
    }
    return result;
  }
  function footer() {
    page.drawLine({ start: { x: L, y: 132 }, end: { x: R, y: 132 }, thickness: 1.2, color: red });
    const left = L, bank = 316;
    write(issuer.name.toLocaleUpperCase('de-DE'), left, 113, 8.5, bold);
    write('BANKVERBINDUNG', bank, 113, 8.5, bold);
    write(`${issuer.street} · ${issuer.city}`, left, 96, 8.3, regular, gray);
    write(issuer.bankName || issuer.accountHolder || issuer.name, bank, 96, 8.3, regular);
    write(`${issuer.phone} · ${issuer.email}`, left, 80, 8.3, regular, gray);
    write(`IBAN  ${dinIban(issuer.iban)}`, bank, 80, 8.3, regular);
    const taxLabel = /^DE\d{9}$/i.test(issuer.taxId.replace(/\s/g, '')) ? 'USt-IdNr.' : 'Steuernummer';
    write(`${taxLabel}  ${issuer.taxId}`, left, 64, 8.3, regular, gray);
    if (issuer.bic) write(`BIC  ${issuer.bic}`, bank, 64, 8.3, regular, gray);
    if (issuer.accountHolder && issuer.accountHolder !== issuer.name) write(`Kontoinhaber  ${issuer.accountHolder}`, bank, 48, 8.3, regular, gray);
    right(`Seite ${pageNo}`, R, 25, 8, regular, gray);
  }
  function tableHead() {
    // Tabellenkopf in leichtem Grau mit dunkler Schrift (Wunsch 14.12.2026).
    page.drawRectangle({ x: L, y: y - 31, width: R - L, height: 31, color: headGray });
    write('LEISTUNG', L + 12, y - 20, 8.5, bold, charcoal);
    right('MENGE', 348, y - 20, 8.5, bold, charcoal);
    right('NETTO / ST.', 447, y - 20, 8.5, bold, charcoal);
    right('BRUTTO', R - 12, y - 20, 8.5, bold, charcoal);
    y -= 31;
  }
  function newPage(continued = false) {
    if (pageNo) footer();
    page = pdf.addPage([W, H]); pageNo++;
    page.drawRectangle({ x: L, y: H - mm(16), width: R - L, height: 2, color: red });
    page.drawImage(logo, { x: L, y: H - mm(39), width: 180, height: 49 });
    right(invoice.invoiceNo.startsWith('ST-')?'STORNORECHNUNG':'RECHNUNG', R, H - 75, invoice.invoiceNo.startsWith('ST-')?15:20, bold, charcoal);
    right(invoice.invoiceNo, R, H - 95, 10, regular, gray);
    rule(H - mm(42));
    y = H - mm(50);
    if (continued) { write(`Positionen · Fortsetzung ${invoice.invoiceNo}`, L, y, 10, bold); y -= 20; tableHead(); }
  }
  function ensure(space: number, continuation = false) { if (y - space < 149) newPage(continuation); }

  newPage();
  // Form B: return address at 45 mm, recipient zone at 62.7 mm; content after 98.46 mm.
  write(`${issuer.name} · ${issuer.street} · ${issuer.city}`, L, H-mm(48), 7.5, regular, gray);
  const recipientLines = [invoice.recipient, ...invoice.recipientAddress.split('\n').filter(v=>v.trim())].flatMap(line => wrap(line, mm(DIN5008.addressWidth), 10.5));
  const addressTop=H-mm(DIN5008.recipientTop)-10.5;
  recipientLines.forEach((line,index)=>write(line,L,addressTop-index*12.5,10.5));
  const infoRows: Array<[string,string]>=[['Nummer',invoice.invoiceNo],['Datum',date(invoice.issueDate)],['Leistung am',date(invoice.serviceDate)],['Fällig am',date(invoice.dueDate)]];
  infoRows.forEach(([label,value],index)=>{const baseline=H-mm(53)-index*19;write(label,mm(125),baseline,9,regular,gray);right(value,R,baseline,9.5,index===0?bold:regular);});
  y=Math.min(H-mm(DIN5008.subjectTop)-14,addressTop-recipientLines.length*12.5-24);
  write(`${invoice.invoiceNo.startsWith('ST-')?'Stornorechnung':'Rechnung'} ${invoice.invoiceNo}`,L,y,14,bold);y-=28;
  if (invoice.status === 'entwurf') {
    page.drawRectangle({ x: L, y: y - 27, width: R - L, height: 27, color: rgb(1, .96, .85) });
    write('ENTWURF – NOCH NICHT FREIGEGEBEN, NICHT VERSENDEN', L + 10, y - 18, 9, bold, red); y -= 43;
  }
  if (invoice.status === 'storniert') {
    page.drawRectangle({ x: L, y: y - 27, width: R - L, height: 27, color: rgb(.99, .91, .92) });
    write('DIESE RECHNUNG WURDE STORNIERT', L + 10, y - 18, 9, bold, red); y -= 43;
  }
  ensure(50); tableHead();
  let rawItems: InvoiceLine[] = [];
  try { const parsed: unknown = JSON.parse(invoice.items || '[]'); if (Array.isArray(parsed)) rawItems = parsed.filter((v): v is InvoiceLine => !!v && typeof v.description === 'string' && typeof v.quantity === 'number'); } catch { /* Older records still retain invoice totals. */ }
  const items = groupInvoiceLines(rawItems);
  const rates = new Map<number, { net: number; tax: number }>();
  for (const [index, item] of items.entries()) {
    const previous = rates.get(item.taxRate) || { net: 0, tax: 0 };
    rates.set(item.taxRate, { net: previous.net + item.netCents, tax: previous.tax + item.taxCents });
    const taxLabel = ` · ${item.taxRate} % MwSt.`;
    const taxSize = 6.5;
    const taxWidth = regular.widthOfTextAtSize(printable(taxLabel), taxSize);
    const lines = wrap(item.description, 205, 9.5, bold);
    if (!lines.length) lines.push('');
    const lastIndex = lines.length - 1;
    const lastFont = lastIndex === 0 ? bold : regular;
    if (lastFont.widthOfTextAtSize(printable(lines[lastIndex]), 9.5) + taxWidth > 205) {
      const words = lines[lastIndex].split(' ');
      const tail: string[] = [];
      while (words.length && lastFont.widthOfTextAtSize(printable(words.join(' ')), 9.5) + taxWidth > 205) tail.unshift(words.pop()!);
      lines[lastIndex] = words.join(' ');
      lines.push(tail.join(' '));
    }
    const rowHeight = Math.max(24, lines.length * 12 + 12);
    // Do not strand the totals on a page with no invoice positions.
    if (index === items.length - 1 && y - rowHeight - (124 + rates.size * 20) < 135) newPage(true);
    else ensure(rowHeight, true);
    if (index % 2 === 1) page.drawRectangle({ x: L, y: y - rowHeight, width: R - L, height: rowHeight, color: pale });
    lines.forEach((line, lineIndex) => write(line, L + 12, y - 13 - lineIndex * 12, 9.5, lineIndex === 0 ? bold : regular));
    const taxLine = lines.length - 1;
    const articleWidth = (taxLine === 0 ? bold : regular).widthOfTextAtSize(printable(lines[taxLine]), 9.5);
    write(taxLabel, L + 12 + articleWidth, y - 13 - taxLine * 12, taxSize, regular, gray);
    right(item.quantity.toLocaleString('de-DE', { maximumFractionDigits: 3 }), 348, y - 14, 9.5);
    right(money(item.unitPriceCents), 447, y - 14, 9.5);
    right(money(item.grossCents), R - 12, y - 14, 9.5, bold);
    y -= rowHeight;
    rule(y);
  }
  const taxRows = [...rates].sort((a, b) => a[0] - b[0]);
  // Keep the complete total panel above the fixed footer without moving it to an otherwise empty page.
  if (y - (124 + taxRows.length * 20) < 135) newPage();
  y -= 24;
  write('STEUERAUFSCHLÜSSELUNG', L, y, 8.5, bold, gray);
  y -= 21;
  taxRows.forEach(([rate, amount]) => {
    write(`${rate} % · Netto ${money(amount.net)}`, L, y, 9.5);
    right(`USt. ${money(amount.tax)}`, 305, y, 9.5);
    y -= 20;
  });
  page.drawRectangle({ x: 326, y: y - 79, width: R - 326, height: 97, color: pale });
  write('Netto', 340, y + 3, 9, regular, gray); right(money(invoice.netAmountCents), R - 12, y + 3, 9.5);
  write('Umsatzsteuer', 340, y - 19, 9, regular, gray); right(money(invoice.taxAmountCents), R - 12, y - 19, 9.5);
  page.drawLine({ start: { x: 340, y: y - 31 }, end: { x: R - 12, y: y - 31 }, thickness: .7, color: border });
  write('Rechnungsbetrag', 340, y - 53, 10, bold, charcoal); right(money(invoice.grossAmountCents), R - 12, y - 53, 12, bold, red);
  y -= 107;
  // Hinweise zu Positionen ohne Umsatzsteuer: je Position passend (Gebühren, § 4 Nr. 21, AZAV).
  for (const note of rates.has(0) ? zeroRateNotes(invoice.items, issuer, invoice.licenseClass) : []) { if (y < 170) newPage(); for (const line of wrap(note, R - L, 9, bold)) { write(line, L, y, 9, bold, charcoal); y -= 13; } y -= 3; }
  if (y > 170) write('Bitte bei der Überweisung die Rechnungsnummer als Verwendungszweck angeben.', L, y, 9, regular, gray);
  if (eInvoiceXml && y - 14 > 170) write('Diese Rechnung enthält die Rechnungsdaten zusätzlich als E-Rechnung (ZUGFeRD, EN 16931).', L, y - 14, 7.5, regular, gray);
  footer();
  await finishInvoicePdfA(pdf, { title: `Rechnung ${invoice.invoiceNo}`, author: issuer.name, subject: 'FTG Geschäftsbriefprofil nach DIN 5008:2020, Form B', invoiceNo: invoice.invoiceNo }, eInvoiceXml);
  return pdf.save();
}
