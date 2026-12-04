export type DatevExportSettings = {
  consultantNo: string;
  clientNo: string;
  accountLength: number;
  chart: "SKR03" | "SKR04";
  taxationType: "soll" | "ist";
  fiscalYearStart: string;
  defaultDebtor: string;
  debtorStart: number;
  debtorEnd: number;
  revenueAccount19: string;
  revenueAccount7: string;
  revenueAccount0: string;
  advanceAccount19: string;
  advanceAccount7: string;
  advanceAccount0: string;
  cashAccount: string;
  bankAccount: string;
  transferAccount: string;
  taxKey19: string;
  taxKey7: string;
  taxKey0: string;
};

export const datevDefaults: DatevExportSettings = {
  consultantNo: "", clientNo: "", accountLength: 4, chart: "SKR03", taxationType: "soll",
  fiscalYearStart: `${new Date().getUTCFullYear()}-01-01`, defaultDebtor: "10000", debtorStart: 10000, debtorEnd: 69999,
  revenueAccount19: "8400", revenueAccount7: "8300", revenueAccount0: "8100",
  advanceAccount19: "1718", advanceAccount7: "1711", advanceAccount0: "1710",
  cashAccount: "1000", bankAccount: "1200", transferAccount: "1360",
  taxKey19: "", taxKey7: "", taxKey0: "",
};

const fixedColumns = [
  "Umsatz (ohne Soll/Haben-Kz)", "Soll/Haben-Kennzeichen", "WKZ Umsatz", "Kurs", "Basis-Umsatz", "WKZ Basis-Umsatz",
  "Konto", "Gegenkonto (ohne BU-Schlüssel)", "BU-Schlüssel", "Belegdatum", "Belegfeld 1", "Belegfeld 2", "Skonto", "Buchungstext",
  "Postensperre", "Diverse Adressnummer", "Geschäftspartnerbank", "Sachverhalt", "Zinssperre", "Beleglink",
];
const infoColumns = Array.from({ length: 8 }, (_, index) => [`Beleginfo - Art ${index + 1}`, `Beleginfo - Inhalt ${index + 1}`]).flat();
const taxColumns = [
  "KOST1 - Kostenstelle", "KOST2 - Kostenstelle", "Kost-Menge", "EU-Mitgliedstaat u. USt-IdNr.", "EU-Steuersatz", "Abw. Versteuerungsart",
  "Sachverhalt L+L", "Funktionsergänzung L+L", "BU 49 Hauptfunktionstyp", "BU 49 Hauptfunktionsnummer", "BU 49 Funktionsergänzung",
];
const additionalColumns = Array.from({ length: 20 }, (_, index) => [`Zusatzinformation - Art ${index + 1}`, `Zusatzinformation - Inhalt ${index + 1}`]).flat();
const endingColumns = [
  "Stück", "Gewicht", "Zahlweise", "Forderungsart", "Veranlagungsjahr", "Zugeordnete Fälligkeit", "Skontotyp", "Auftragsnummer", "Buchungstyp",
  "USt-Schlüssel (Anzahlungen)", "EU-Mitgliedstaat (Anzahlungen)", "Sachverhalt L+L (Anzahlungen)", "EU-Steuersatz (Anzahlungen)", "Erlöskonto (Anzahlungen)",
  "Herkunft-Kz", "Leerfeld", "KOST-Datum", "SEPA-Mandatsreferenz", "Skontosperre", "Gesellschaftername", "Beteiligtennummer", "Identifikationsnummer",
  "Zeichnernummer", "Postensperre bis", "Bezeichnung SoBil-Sachverhalt", "Kennzeichen SoBil-Buchung", "Festschreibung", "Leistungsdatum",
  "Datum Zuord. Steuerperiode", "Fälligkeit", "Generalumkehr", "Steuersatz", "Land", "Abrechnungsreferent", "BVV-Position",
  "EU-Mitgliedstaat u. UStID (Ursprung)", "EU-Steuersatz (Ursprung)", "Abw. Skontokonto",
];

export const datevBookingColumns = [...fixedColumns, ...infoColumns, ...taxColumns, ...additionalColumns, ...endingColumns];
const columnIndex = new Map(datevBookingColumns.map((column, index) => [column, index]));

function clean(value: unknown, max = 60) {
  return String(value ?? "").replace(/[\r\n;\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function digits(value: unknown, fallback: string, max = 8) {
  return clean(value, max).replace(/\D/g, "") || fallback;
}
export function normalizeDatevSettings(input: unknown): DatevExportSettings {
  const row = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const debtorStart = Math.max(10000, Math.min(69999, Math.round(Number(row.debtorStart) || datevDefaults.debtorStart)));
  const debtorEnd = Math.max(debtorStart, Math.min(69999, Math.round(Number(row.debtorEnd) || datevDefaults.debtorEnd)));
  return {
    consultantNo: digits(row.consultantNo, "", 7), clientNo: digits(row.clientNo, "", 5),
    accountLength: Math.min(8, Math.max(4, Math.round(Number(row.accountLength) || 4))),
    chart: row.chart === "SKR04" ? "SKR04" : "SKR03", taxationType: row.taxationType === "ist" ? "ist" : "soll",
    fiscalYearStart: /^\d{4}-\d{2}-\d{2}$/.test(String(row.fiscalYearStart || "")) ? String(row.fiscalYearStart) : datevDefaults.fiscalYearStart,
    defaultDebtor: digits(row.defaultDebtor, datevDefaults.defaultDebtor), debtorStart, debtorEnd,
    revenueAccount19: digits(row.revenueAccount19, datevDefaults.revenueAccount19), revenueAccount7: digits(row.revenueAccount7, datevDefaults.revenueAccount7), revenueAccount0: digits(row.revenueAccount0, datevDefaults.revenueAccount0),
    advanceAccount19: digits(row.advanceAccount19, datevDefaults.advanceAccount19), advanceAccount7: digits(row.advanceAccount7, datevDefaults.advanceAccount7), advanceAccount0: digits(row.advanceAccount0, datevDefaults.advanceAccount0),
    cashAccount: digits(row.cashAccount, datevDefaults.cashAccount), bankAccount: digits(row.bankAccount, datevDefaults.bankAccount), transferAccount: digits(row.transferAccount, datevDefaults.transferAccount),
    taxKey19: digits(row.taxKey19, "", 4), taxKey7: digits(row.taxKey7, "", 4), taxKey0: digits(row.taxKey0, "", 4),
  };
}

export function validateDatevSettings(settings: DatevExportSettings) {
  const errors: string[] = [];
  if (!/^\d{4,7}$/.test(settings.consultantNo)) errors.push("Beraternummer");
  if (!/^\d{1,5}$/.test(settings.clientNo)) errors.push("Mandantennummer");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(settings.fiscalYearStart)) errors.push("Wirtschaftsjahresbeginn");
  const accounts = [settings.defaultDebtor, settings.revenueAccount19, settings.revenueAccount7, settings.revenueAccount0, settings.bankAccount, settings.transferAccount];
  if (accounts.some((value) => !/^\d{4,8}$/.test(value))) errors.push("Kontenzuordnung");
  return errors;
}

function q(value: unknown) { return `"${String(value ?? "").replaceAll('"', '""')}"`; }
function ymd(value: string) { return value.replaceAll("-", "").slice(0, 8); }
function timestamp(date = new Date()) { return date.toISOString().replace(/[-:TZ.]/g, "").slice(0, 17); }
function dateField(value: string) { return `${value.slice(8, 10)}${value.slice(5, 7)}`; }
function fullDate(value: string) { return `${value.slice(8, 10)}${value.slice(5, 7)}${value.slice(0, 4)}`; }
export function cents(value: number) { return (Math.abs(value) / 100).toFixed(2).replace(".", ","); }

export type DatevBooking = {
  amountCents: number;
  side: "S" | "H";
  account: string;
  contraAccount: string;
  taxKey?: string;
  documentDate: string;
  documentNo: string;
  text: string;
  serviceDate?: string;
  dueDate?: string;
  taxRate?: number;
  sourceType: string;
  sourceId: string;
};

export function datevBookingRow(booking: DatevBooking) {
  const values = Array.from({ length: datevBookingColumns.length }, () => "");
  const set = (column: string, value: unknown) => { const index = columnIndex.get(column); if (index !== undefined) values[index] = String(value ?? ""); };
  set("Umsatz (ohne Soll/Haben-Kz)", cents(booking.amountCents));
  set("Soll/Haben-Kennzeichen", booking.side);
  set("Konto", booking.account);
  set("Gegenkonto (ohne BU-Schlüssel)", booking.contraAccount);
  set("BU-Schlüssel", booking.taxKey || "");
  set("Belegdatum", dateField(booking.documentDate));
  set("Belegfeld 1", clean(booking.documentNo, 36));
  set("Buchungstext", clean(booking.text, 60));
  set("Zusatzinformation - Art 1", "FTG-Quelle");
  set("Zusatzinformation - Inhalt 1", clean(`${booking.sourceType}:${booking.sourceId}`, 60));
  if (booking.serviceDate) set("Leistungsdatum", fullDate(booking.serviceDate));
  if (booking.dueDate) set("Fälligkeit", fullDate(booking.dueDate));
  if (Number.isFinite(booking.taxRate)) set("Steuersatz", String(booking.taxRate).replace(".", ","));
  return values.map(q).join(";");
}

export function datevBookingFile(bookings: DatevBooking[], settings: DatevExportSettings, from: string, to: string, title: string) {
  if (datevBookingColumns.length !== 125) throw new Error("Interne DATEV-Spaltenzahl ist ungültig.");
  const header: Array<string | number> = [
    q("EXTF"), 700, 21, q("Buchungsstapel"), 13, timestamp(), "", q("FT"), q("FTG"), q(""),
    settings.consultantNo, settings.clientNo, ymd(settings.fiscalYearStart), settings.accountLength, ymd(from), ymd(to), q(clean(title, 30)), q(""),
    1, 0, 0, q("EUR"), "", q(""), "", "", q(settings.chart === "SKR04" ? "04" : "03"), "", "", q(""), q("FTG Fahrschulverwaltung"),
  ];
  if (header.length !== 31) throw new Error("Interner DATEV-Kopfsatz ist ungültig.");
  const rows = [header.join(";"), datevBookingColumns.map(q).join(";"), ...bookings.map(datevBookingRow)];
  return `${rows.join("\r\n")}\r\n`;
}

// DATEV-Rechnungswesen expects its classic single-byte character set for file imports.
export function windows1252(value: string) {
  const special = new Map<number, number>([[0x20ac,0x80],[0x201a,0x82],[0x0192,0x83],[0x201e,0x84],[0x2026,0x85],[0x2020,0x86],[0x2021,0x87],[0x02c6,0x88],[0x2030,0x89],[0x0160,0x8a],[0x2039,0x8b],[0x0152,0x8c],[0x017d,0x8e],[0x2018,0x91],[0x2019,0x92],[0x201c,0x93],[0x201d,0x94],[0x2022,0x95],[0x2013,0x96],[0x2014,0x97],[0x02dc,0x98],[0x2122,0x99],[0x0161,0x9a],[0x203a,0x9b],[0x0153,0x9c],[0x017e,0x9e],[0x0178,0x9f]]);
  const bytes: number[] = [];
  for (const char of value) { const point = char.codePointAt(0) || 63; bytes.push(point <= 255 ? point : special.get(point) || 63); }
  return Uint8Array.from(bytes);
}

export function taxAccount(settings: DatevExportSettings, rate: number) { return rate === 19 ? settings.revenueAccount19 : rate === 7 ? settings.revenueAccount7 : settings.revenueAccount0; }
export function taxKey(settings: DatevExportSettings, rate: number) { return rate === 19 ? settings.taxKey19 : rate === 7 ? settings.taxKey7 : settings.taxKey0; }
export function advanceAccount(settings: DatevExportSettings, rate: number) { return rate === 19 ? settings.advanceAccount19 : rate === 7 ? settings.advanceAccount7 : settings.advanceAccount0; }
