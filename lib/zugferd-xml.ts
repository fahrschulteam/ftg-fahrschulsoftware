import type { InvoiceIssuer } from './invoice-issuer';

// E-Rechnung nach EN 16931 (ZUGFeRD 2.x / Factur-X, Profil EN 16931 = „COMFORT“).
// Die XML-Daten werden in die Rechnungs-PDF eingebettet (PDF/A-3, Datei „factur-x.xml“).
// Für Privatkunden ist das eine ganz normale PDF, Firmenkunden können die Daten automatisch einlesen.

export type ZugferdInvoice = {
  invoiceNo: string; recipient: string; recipientAddress: string; issueDate: string; serviceDate: string; dueDate: string;
  items: string; netAmountCents: number; taxAmountCents: number; grossAmountCents: number; documentType?: string;
};
type Line = { description: string; quantity: number; unitPriceCents: number; taxRate: number };

export const ZUGFERD_FILE_NAME = 'factur-x.xml';
export const DEFAULT_TAX_EXEMPT_NOTE = 'Umsatzsteuerfrei nach § 4 Nr. 21 UStG';
export const DEFAULT_PASS_THROUGH_NOTE = 'Durchlaufende Posten (amtliche Gebühren und Auslagen) – nicht umsatzsteuerbar';
export const DEFAULT_AZAV_NOTE = 'Umsatzsteuerfrei nach § 4 Nr. 21 UStG';

// § 4 Nr. 21 UStG gilt beim Fahrschulteam nur für diese Klassen (Vorgabe Thorsten Gels, 14.12.2026).
const EXEMPT_CLASSES = new Set(['C', 'CE', 'C1', 'C1E', 'T', 'D', 'DE', 'D1', 'D1E']);
const PASS_THROUGH = /geb(ü|ue)hr|ausnahmegenehmigung|eintragung|zusendung|auslage|porto/i;

/** Hat der Fahrschüler eine Klasse, für die der Unterricht nach § 4 Nr. 21 UStG steuerfrei ist? */
export function isExemptTrainingClass(licenseClass = '') {
  return licenseClass.toUpperCase().split(/[^A-Z0-9]+/).some(c => EXEMPT_CLASSES.has(c));
}

type Notes = { taxExemptNote?: string; passThroughNote?: string; azavNote?: string };
/** Welcher Hinweis gehört zu einer Position mit 0 % Umsatzsteuer? */
export function zeroRateNote(description: string, notes: Notes, licenseClass = '') {
  if (/^\s*(storno zu \S+:\s*)?azav/i.test(description)) return (notes.azavNote || DEFAULT_AZAV_NOTE).trim();
  // Nennt die Position selbst eine Klasse („Grundbetrag Klasse CE“), gilt diese; sonst die Klasse aus der Schülerakte.
  const lineClass = description.match(/\bKlasse\s+([A-Z0-9]+)\b/i)?.[1] ?? licenseClass;
  if (!PASS_THROUGH.test(description) && isExemptTrainingClass(lineClass)) return (notes.taxExemptNote || DEFAULT_TAX_EXEMPT_NOTE).trim();
  return (notes.passThroughNote || DEFAULT_PASS_THROUGH_NOTE).trim();
}
/** Alle Hinweise einer Rechnung (ohne Doppelte), z. B. für den Text auf der PDF. */
export function zeroRateNotes(items: string, notes: Notes, licenseClass = ''): string[] {
  try {
    const raw: unknown = JSON.parse(items || '[]');
    if (!Array.isArray(raw)) return [];
    return [...new Set((raw as Line[]).filter(l => l && l.taxRate === 0 && typeof l.description === 'string').map(l => zeroRateNote(l.description, notes, licenseClass)))];
  } catch { return []; }
}

const xml = (v: unknown) => String(v ?? '').replace(/[^\u0009\u000A\u000D -퟿-�]/g, '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
const amount = (cents: number) => (cents / 100).toFixed(2);
const day = (value: string, name: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) throw Error(`${name} fehlt oder ist ungültig.`);
  return `<udt:DateTimeString format="102">${value.replaceAll('-', '')}</udt:DateTimeString>`;
};
const decimal = (value: number, places: number) => value.toFixed(places).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

/** Zerlegt „Straße\nPLZ Ort“ (auch mit Zusatzzeilen) in die Felder der E-Rechnung. */
export function splitAddress(name: string, address: string) {
  const parts = address.split(/\r?\n/).map(v => v.trim()).filter(Boolean);
  if (parts[0] === name.trim()) parts.shift();
  let cityIndex = -1;
  parts.forEach((line, index) => { if (/^(?:D-|DE-)?\d{5}\s+\S/.test(line)) cityIndex = index; });
  if (cityIndex < 0) throw Error(`Anschrift von „${name}“: PLZ und Ort fehlen.`);
  const m = parts[cityIndex].match(/^(?:D-|DE-)?(\d{5})\s+(.+)$/)!;
  const lines = parts.filter((_, index) => index !== cityIndex);
  return { postcode: m[1], city: m[2], lines: lines.length ? lines : [] };
}

function party(tag: 'SellerTradeParty' | 'BuyerTradeParty', name: string, address: ReturnType<typeof splitAddress>, contact = '', after = '', id = '') {
  const [one, two, ...rest] = address.lines;
  const lineThree = rest.join(', ');
  return `<ram:${tag}>${id ? `<ram:ID>${xml(id)}</ram:ID>` : ''}<ram:Name>${xml(name)}</ram:Name>${contact}`
    + `<ram:PostalTradeAddress><ram:PostcodeCode>${xml(address.postcode)}</ram:PostcodeCode>${one ? `<ram:LineOne>${xml(one)}</ram:LineOne>` : ''}${two ? `<ram:LineTwo>${xml(two)}</ram:LineTwo>` : ''}${lineThree ? `<ram:LineThree>${xml(lineThree)}</ram:LineThree>` : ''}`
    + `<ram:CityName>${xml(address.city)}</ram:CityName><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>${after}</ram:${tag}>`;
}

/** Baut die strukturierten Rechnungsdaten (CII-XML). Wirft einen verständlichen Fehler, wenn Pflichtangaben fehlen. */
export function zugferdXml(invoice: ZugferdInvoice, issuer: InvoiceIssuer, originalInvoiceNo = '', licenseClass = ''): string {
  const credit = invoice.documentType === 'storno' || invoice.invoiceNo.startsWith('ST-');
  // Stornorechnungen werden als Rechnungskorrektur (381) mit positiven Beträgen übergeben.
  const sign = credit ? -1 : 1;
  if (!invoice.invoiceNo.trim()) throw Error('Rechnungsnummer fehlt.');
  if (!invoice.recipient.trim()) throw Error('Rechnungsempfänger fehlt.');
  const taxId = issuer.taxId.replace(/\s/g, '');
  if (!taxId) throw Error('Steuernummer oder USt-IdNr. der Fahrschule fehlt (Einstellungen → Rechnungsangaben).');
  const raw: unknown = JSON.parse(invoice.items || '[]');
  if (!Array.isArray(raw) || !raw.length) throw Error('Rechnungspositionen fehlen.');

  const groups = new Map<number, { net: number; tax: number }>();
  let net = 0, tax = 0, lineNo = 0;
  const lineXml = (raw as Line[]).map(item => {
    if (!item || typeof item.description !== 'string' || !Number.isFinite(item.quantity) || !Number.isFinite(item.unitPriceCents) || ![0, 7, 19].includes(item.taxRate)) throw Error('Ungültige Rechnungsposition.');
    // Rabattzeilen haben einen negativen Preis: in der E-Rechnung als negative Menge mit positivem Preis.
    const line = item.unitPriceCents < 0 ? { ...item, quantity: -item.quantity, unitPriceCents: -item.unitPriceCents } : item;
    const q = Math.abs(line.quantity), s = line.quantity < 0 ? -1 : 1;
    // Gleiche Rundung wie bei Rechnungssumme und DATEV-Übergabe.
    const lineNet = s * Math.round(q * line.unitPriceCents);
    const lineTax = s * (Math.round(q * line.unitPriceCents * (1 + line.taxRate / 100)) - Math.round(q * line.unitPriceCents));
    net += lineNet; tax += lineTax;
    const group = groups.get(line.taxRate) || { net: 0, tax: 0 };
    group.net += lineNet; group.tax += lineTax; groups.set(line.taxRate, group);
    const category = line.taxRate ? 'S' : 'E';
    return `<ram:IncludedSupplyChainTradeLineItem><ram:AssociatedDocumentLineDocument><ram:LineID>${++lineNo}</ram:LineID></ram:AssociatedDocumentLineDocument>`
      + `<ram:SpecifiedTradeProduct><ram:Name>${xml(line.description.trim() || 'Leistung')}</ram:Name></ram:SpecifiedTradeProduct>`
      + `<ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>${decimal(line.unitPriceCents / 100, 4)}</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>`
      + `<ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="C62">${decimal(sign * line.quantity, 4)}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>`
      + `<ram:SpecifiedLineTradeSettlement><ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>${category}</ram:CategoryCode><ram:RateApplicablePercent>${line.taxRate}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`
      + `<ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${amount(sign * lineNet)}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement></ram:IncludedSupplyChainTradeLineItem>`;
  }).join('');
  if (net !== invoice.netAmountCents || tax !== invoice.taxAmountCents || net + tax !== invoice.grossAmountCents) throw Error('Positionssummen stimmen nicht mit den Rechnungssummen überein.');
  if (credit && !originalInvoiceNo) throw Error('Ursprüngliche Rechnungsnummer zur Stornorechnung fehlt.');

  // Je Position der passende Hinweis; EN 16931 erlaubt nur einen Text je Steuerkategorie, daher zusammengefasst.
  const exemptNote = zeroRateNotes(invoice.items, issuer, licenseClass).join('; ');
  const taxXml = [...groups].sort((a, b) => b[0] - a[0]).map(([rate, g]) =>
    `<ram:ApplicableTradeTax><ram:CalculatedAmount>${amount(sign * g.tax)}</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode>${rate ? '' : `<ram:ExemptionReason>${xml(exemptNote)}</ram:ExemptionReason>`}`
    + `<ram:BasisAmount>${amount(sign * g.net)}</ram:BasisAmount><ram:CategoryCode>${rate ? 'S' : 'E'}</ram:CategoryCode><ram:RateApplicablePercent>${rate}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`).join('');

  const sellerAddress = splitAddress(issuer.name, `${issuer.street}\n${issuer.city}`);
  const buyerAddress = splitAddress(invoice.recipient, invoice.recipientAddress);
  const contact = issuer.phone || issuer.email
    ? `<ram:DefinedTradeContact><ram:PersonName>${xml(issuer.name)}</ram:PersonName>${issuer.phone ? `<ram:TelephoneUniversalCommunication><ram:CompleteNumber>${xml(issuer.phone)}</ram:CompleteNumber></ram:TelephoneUniversalCommunication>` : ''}${issuer.email ? `<ram:EmailURIUniversalCommunication><ram:URIID>${xml(issuer.email)}</ram:URIID></ram:EmailURIUniversalCommunication>` : ''}</ram:DefinedTradeContact>`
    : '';
  // Ohne USt-IdNr. verlangt EN 16931 (BR-CO-26) eine Verkäuferkennung – dafür dient die Steuernummer.
  const vatId = /^DE\d{9}$/i.test(taxId);
  const sellerAfter = (issuer.email ? `<ram:URIUniversalCommunication><ram:URIID schemeID="EM">${xml(issuer.email)}</ram:URIID></ram:URIUniversalCommunication>` : '')
    + `<ram:SpecifiedTaxRegistration><ram:ID schemeID="${/^DE\d{9}$/i.test(taxId) ? 'VA' : 'FC'}">${xml(/^DE\d{9}$/i.test(taxId) ? taxId.toUpperCase() : issuer.taxId.trim())}</ram:ID></ram:SpecifiedTaxRegistration>`;

  const iban = issuer.iban.replace(/\s/g, '').toUpperCase();
  const payment = iban
    ? `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>58</ram:TypeCode><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${xml(iban)}</ram:IBANID><ram:AccountName>${xml(issuer.accountHolder || issuer.name)}</ram:AccountName></ram:PayeePartyCreditorFinancialAccount>${issuer.bic ? `<ram:PayeeSpecifiedCreditorFinancialInstitution><ram:BICID>${xml(issuer.bic.replace(/\s/g, '').toUpperCase())}</ram:BICID></ram:PayeeSpecifiedCreditorFinancialInstitution>` : ''}</ram:SpecifiedTradeSettlementPaymentMeans>`
    : '';
  const terms = credit ? `<ram:SpecifiedTradePaymentTerms><ram:Description>Der Betrag wird erstattet oder mit offenen Forderungen verrechnet.</ram:Description></ram:SpecifiedTradePaymentTerms>` : `<ram:SpecifiedTradePaymentTerms><ram:Description>Zahlbar bis ${xml(invoice.dueDate.split('-').reverse().join('.'))} ohne Abzug. Bitte die Rechnungsnummer als Verwendungszweck angeben.</ram:Description><ram:DueDateDateTime>${day(invoice.dueDate, 'Fälligkeitsdatum')}</ram:DueDateDateTime></ram:SpecifiedTradePaymentTerms>`;
  const notes = groups.has(0) ? `<ram:IncludedNote><ram:Content>${xml(exemptNote)}</ram:Content></ram:IncludedNote>` : '';

  return `<?xml version="1.0" encoding="UTF-8"?>\n<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">`
    + `<rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:cen.eu:en16931:2017</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>`
    + `<rsm:ExchangedDocument><ram:ID>${xml(invoice.invoiceNo)}</ram:ID><ram:TypeCode>${credit ? '381' : '380'}</ram:TypeCode><ram:IssueDateTime>${day(invoice.issueDate, 'Rechnungsdatum')}</ram:IssueDateTime>${notes}</rsm:ExchangedDocument>`
    + `<rsm:SupplyChainTradeTransaction>${lineXml}`
    + `<ram:ApplicableHeaderTradeAgreement>${party('SellerTradeParty', issuer.name, sellerAddress, contact, sellerAfter, vatId ? '' : issuer.taxId.trim())}${party('BuyerTradeParty', invoice.recipient.trim(), buyerAddress)}</ram:ApplicableHeaderTradeAgreement>`
    + `<ram:ApplicableHeaderTradeDelivery><ram:ActualDeliverySupplyChainEvent><ram:OccurrenceDateTime>${day(invoice.serviceDate || invoice.issueDate, 'Leistungsdatum')}</ram:OccurrenceDateTime></ram:ActualDeliverySupplyChainEvent></ram:ApplicableHeaderTradeDelivery>`
    + `<ram:ApplicableHeaderTradeSettlement><ram:PaymentReference>${xml(invoice.invoiceNo)}</ram:PaymentReference><ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>${payment}${taxXml}${terms}`
    + `<ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:LineTotalAmount>${amount(sign * net)}</ram:LineTotalAmount><ram:TaxBasisTotalAmount>${amount(sign * net)}</ram:TaxBasisTotalAmount><ram:TaxTotalAmount currencyID="EUR">${amount(sign * tax)}</ram:TaxTotalAmount><ram:GrandTotalAmount>${amount(sign * (net + tax))}</ram:GrandTotalAmount><ram:DuePayableAmount>${amount(sign * (net + tax))}</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation>`
    + (originalInvoiceNo ? `<ram:InvoiceReferencedDocument><ram:IssuerAssignedID>${xml(originalInvoiceNo)}</ram:IssuerAssignedID></ram:InvoiceReferencedDocument>` : '')
    + `</ram:ApplicableHeaderTradeSettlement></rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>`;
}
