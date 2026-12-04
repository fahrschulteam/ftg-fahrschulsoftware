import { datevGate } from '@/lib/datev-policy';
import { env } from "cloudflare:workers";
import { and, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { getDb, rawDb } from "@/db";
import { accountingTransfers, appSettings, bankEntries, datevBookingItems, datevBookingPackages, invoices, paymentAllocations, students } from "@/db/schema";
import { auditActor, writeAuditLog } from "@/lib/audit-log";
import { datevBookingFile, datevDefaults, normalizeDatevSettings, taxAccount, taxKey, validateDatevSettings, windows1252, type DatevBooking, type DatevExportSettings } from "@/lib/datev-extf";
import { exportZip } from "@/lib/export-zip";
import { groupInvoiceLines, type InvoiceLine } from "@/lib/invoice-lines";
import { invoiceDocument } from "@/lib/invoice-document";

const SETTINGS_KEY = "datev_export_settings";
type Source = { type: "invoice" | "bank" | "transfer"; id: string; updatedAt?: string };

function text(value: unknown, max = 180) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function dateValid(value: string) { return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)); }
function period(from: string, to: string) {
  if (!dateValid(from) || !dateValid(to) || from > to || from.slice(0, 7) !== to.slice(0, 7)) throw new Error("Bitte einen gültigen Zeitraum innerhalb eines Monats wählen.");
}
function studentData(value: string) { try { return JSON.parse(value || "{}") as Record<string, unknown>; } catch { return {}; } }
function debtor(student: typeof students.$inferSelect | undefined, settings: DatevExportSettings) {
  const value = Number(student ? studentData(student.data).datevDebtorNo : 0);
  return value >= settings.debtorStart && value <= settings.debtorEnd ? String(value) : "";
}
function safeFile(value: string) { return value.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 60); }
function csv(value: unknown) { return `"${String(value ?? "").replaceAll('"', '""')}"`; }
function actor(request: Request) { return request.headers.get("oai-authenticated-user-email") || "Büro"; }
async function readSettings() {
  const [row] = await getDb().select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, SETTINGS_KEY)).limit(1);
  try { return normalizeDatevSettings(row ? JSON.parse(row.value) : datevDefaults); } catch { return datevDefaults; }
}
async function sha256(bytes: Uint8Array) {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const hash = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function packageView(row: typeof datevBookingPackages.$inferSelect) {
  return { ...row, exportTypes: JSON.parse(row.exportTypes || "[]") as string[] };
}
function debtorSummary(rows: Array<{data:string}>, settings: DatevExportSettings) {
  const seen = new Set<number>(); let assigned = 0, duplicates = 0;
  for (const row of rows) { const value = Number(studentData(row.data).datevDebtorNo); if (value < settings.debtorStart || value > settings.debtorEnd) continue; if (seen.has(value)) duplicates += 1; else { seen.add(value); assigned += 1; } }
  return { total: rows.length, assigned, missing: rows.length - assigned - duplicates, duplicates };
}

export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (id) {
      const denied = await datevGate('bookingExports'); if (denied) return denied;
      const [item] = await getDb().select().from(datevBookingPackages).where(eq(datevBookingPackages.id, id)).limit(1);
      if (!item) return Response.json({ error: "DATEV-Paket nicht gefunden." }, { status: 404 });
      const object = await env.DOCUMENTS.get(item.objectKey);
      if (!object) return Response.json({ error: "Die gespeicherte DATEV-Datei ist nicht verfügbar." }, { status: 404 });
      return new Response(object.body, { headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${safeFile(item.packageNo)}.zip"`, "x-content-type-options": "nosniff", "cache-control": "private, no-store" } });
    }
    const [settings, packages, studentRows] = await Promise.all([readSettings(), getDb().select().from(datevBookingPackages).orderBy(desc(datevBookingPackages.createdAt)).limit(50), getDb().select({ data: students.data }).from(students)]);
    return Response.json({ settings, packages: packages.map(packageView), debtorSummary: debtorSummary(studentRows, settings) });
  } catch (error) {
    console.error("DATEV export GET", error);
    return Response.json({ settings: datevDefaults, packages: [], error: "DATEV-Vorbereitung konnte nicht geladen werden." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const settings = normalizeDatevSettings(await request.json());
    const now = new Date().toISOString();
    await getDb().insert(appSettings).values({ key: SETTINGS_KEY, value: JSON.stringify(settings), updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value: JSON.stringify(settings), updatedAt: now } });
    return Response.json({ ok: true, settings });
  } catch { return Response.json({ error: "DATEV-Einstellungen konnten nicht gespeichert werden." }, { status: 500 }); }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json() as { action?: string; id?: string; confirmed?: boolean; confirmation?: string };
    if (body.action !== 'cancel') { const denied = await datevGate('bookingExports'); if (denied) return denied; }
    if (body.action === "assign_debtors") {
      const settings = await readSettings(), rows = await getDb().select({ id: students.id, data: students.data }).from(students);
      const used = new Set<number>(), updates: Array<{id:string;data:string}> = []; let cursor = settings.debtorStart, duplicates = 0;
      for (const row of rows) {
        const data = studentData(row.data), current = Number(data.datevDebtorNo);
        if (current >= settings.debtorStart && current <= settings.debtorEnd && !used.has(current)) { used.add(current); continue; }
        if (current >= settings.debtorStart && current <= settings.debtorEnd) duplicates += 1;
        while (cursor <= settings.debtorEnd && used.has(cursor)) cursor += 1;
        if (cursor > settings.debtorEnd) continue;
        used.add(cursor); updates.push({ id: row.id, data: JSON.stringify({ ...data, datevDebtorNo: String(cursor) }) }); cursor += 1;
      }
      const raw = rawDb(), now = new Date().toISOString();
      for (let index = 0; index < updates.length; index += 50) await raw.batch(updates.slice(index, index + 50).map(row => raw.prepare("UPDATE students SET data=?,updated_at=? WHERE id=?").bind(row.data, now, row.id)));
      await writeAuditLog({ entityType: "datev", entityId: "debtors", action: "Debitoren ergänzt", summary: `${updates.length} DATEV-Debitorennummern wurden eindeutig vergeben.`, actor: auditActor(request), details: { reason: "DATEV-Nummernkreis geprüft", before: { duplicates }, after: { assigned: updates.length, exhausted: used.size < rows.length } } });
      return Response.json({ ok: true, assigned: updates.length, duplicatesCorrected: duplicates, exhausted: used.size < rows.length });
    }
    if (!body.id || !["confirm", "cancel"].includes(body.action || "")) return Response.json({ error: "Ungültige DATEV-Aktion." }, { status: 400 });
    const db = rawDb();
    const item = await db.prepare("SELECT * FROM datev_booking_packages WHERE id=?").bind(body.id).first<{id:string;package_no:string;status:string}>();
    if (!item) return Response.json({ error: "DATEV-Paket nicht gefunden." }, { status: 404 });
    if (item.status !== "prepared") return Response.json({ ok: true, status: item.status });
    const now = new Date().toISOString();
    if (body.action === "confirm") {
      const note = text(body.confirmation, 500);
      if (body.confirmed !== true || note.length < 5) return Response.json({ error: "Bitte die Importprüfung bestätigen und eine Prüfnotiz eintragen." }, { status: 400 });
      await db.batch([
        db.prepare("UPDATE datev_booking_packages SET status='imported',confirmed_at=?,confirmed_by=?,confirmation=? WHERE id=? AND status='prepared'").bind(now, actor(request), note, body.id),
        db.prepare("UPDATE invoices SET datev_status='übertragen' WHERE datev_export_run_id=? AND datev_status='vorbereitet' AND EXISTS(SELECT 1 FROM datev_booking_packages WHERE id=? AND status='imported')").bind(body.id, body.id),
        db.prepare("UPDATE bank_entries SET datev_status='übertragen' WHERE datev_export_run_id=? AND datev_status='vorbereitet' AND EXISTS(SELECT 1 FROM datev_booking_packages WHERE id=? AND status='imported')").bind(body.id, body.id),
        db.prepare("UPDATE accounting_transfers SET datev_status='übertragen' WHERE datev_export_run_id=? AND datev_status='vorbereitet' AND EXISTS(SELECT 1 FROM datev_booking_packages WHERE id=? AND status='imported')").bind(body.id, body.id),
      ]);
      await writeAuditLog({ entityType: "datev", entityId: body.id, action: "Import bestätigt", summary: `${item.package_no} wurde als in DATEV importiert bestätigt.`, actor: auditActor(request), details: { reason: note, before: { status: "prepared" }, after: { status: "imported", confirmedAt: now } } });
      return Response.json({ ok: true, status: "imported" });
    }
    await db.batch([
      db.prepare("UPDATE invoices SET datev_status='bereit',datev_export_run_id='' WHERE datev_export_run_id=? AND datev_status='vorbereitet'").bind(body.id),
      db.prepare("UPDATE bank_entries SET datev_status='nicht_exportiert',datev_export_run_id='' WHERE datev_export_run_id=? AND datev_status='vorbereitet'").bind(body.id),
      db.prepare("UPDATE accounting_transfers SET datev_status='nicht_exportiert',datev_export_run_id='' WHERE datev_export_run_id=? AND datev_status='vorbereitet'").bind(body.id),
      db.prepare("DELETE FROM datev_booking_items WHERE package_id=?").bind(body.id),
      db.prepare("UPDATE datev_booking_packages SET status='cancelled',confirmed_at=?,confirmed_by=?,confirmation='Vor der DATEV-Einspielung verworfen' WHERE id=? AND status='prepared'").bind(now, actor(request), body.id),
    ]);
    await writeAuditLog({ entityType: "datev", entityId: body.id, action: "Paket verworfen", summary: `${item.package_no} wurde vor dem DATEV-Import verworfen.`, actor: auditActor(request), details: { reason: "Vor DATEV-Import verworfen", before: { status: "prepared" }, after: { status: "cancelled" } } });
    return Response.json({ ok: true, status: "cancelled" });
  } catch (error) {
    console.error("DATEV export PATCH", error);
    return Response.json({ error: "Der DATEV-Status konnte nicht geändert werden." }, { status: 409 });
  }
}

export async function POST(request: Request) {
  const denied = await datevGate('bookingExports'); if (denied) return denied;
  let objectKey = "";
  try {
    const body = await request.json() as { id?: string; from?: string; to?: string; exportTypes?: string[]; invoiceIds?: string[]; mappingConfirmed?: boolean };
    const id = text(body.id, 80), from = text(body.from, 10), to = text(body.to, 10);
    if (!/^[a-f0-9-]{36}$/.test(id)) return Response.json({ error: "Paketkennung fehlt. Bitte die Seite neu laden." }, { status: 400 });
    period(from, to);
    const selectedTypes = Array.from(new Set((body.exportTypes || []).filter((value) => ["invoices", "bank", "transfers"].includes(value))));
    if (!selectedTypes.length) return Response.json({ error: "Bitte mindestens einen Übergabebereich auswählen." }, { status: 400 });
    if (body.mappingConfirmed !== true) return Response.json({ error: "Bitte bestätige zuerst die geprüfte Kontenzuordnung." }, { status: 400 });
    const existing = (await getDb().select().from(datevBookingPackages).where(eq(datevBookingPackages.id, id)).limit(1))[0];
    if (existing) return Response.json({ ok: true, package: packageView(existing), alreadyPrepared: true });
    const settings = await readSettings();
    const invalid = validateDatevSettings(settings);
    if (invalid.length) return Response.json({ error: `Bitte zuerst vervollständigen: ${invalid.join(", ")}.` }, { status: 400 });

    const db = getDb();
    const [studentRows, claimedRows] = await Promise.all([db.select().from(students), db.select().from(datevBookingItems)]);
    const studentMap = new Map(studentRows.map((row) => [row.id, row]));
    const claimed = new Set(claimedRows.map((row) => `${row.sourceType}:${row.sourceId}`));
    let invoiceRows: (typeof invoices.$inferSelect)[] = [], bankRows: (typeof bankEntries.$inferSelect)[] = [], transferRows: (typeof accountingTransfers.$inferSelect)[] = [];
    if (selectedTypes.includes("invoices")) {
      const conditions = [eq(invoices.datevStatus, "bereit"), gte(invoices.issueDate, from), lte(invoices.issueDate, to)];
      if (Array.isArray(body.invoiceIds) && body.invoiceIds.length) conditions.push(inArray(invoices.id, body.invoiceIds.slice(0, 300)));
      invoiceRows = (await db.select().from(invoices).where(and(...conditions))).filter((row) => !claimed.has(`invoice:${row.id}`));
    }
    if (selectedTypes.includes("bank")) bankRows = (await db.select().from(bankEntries).where(and(gte(bankEntries.bookingDate, from), lte(bankEntries.bookingDate, to)))).filter((row) => !["übertragen", "vorbereitet"].includes(row.datevStatus) && !claimed.has(`bank:${row.id}`));
    if (selectedTypes.includes("transfers")) transferRows = (await db.select().from(accountingTransfers).where(and(gte(accountingTransfers.bookingDate, from), lte(accountingTransfers.bookingDate, to)))).filter((row) => !["übertragen", "vorbereitet"].includes(row.datevStatus) && !claimed.has(`transfer:${row.id}`));
    if (invoiceRows.length > 150 || invoiceRows.length + bankRows.length + transferRows.length > 500) return Response.json({ error: "Das Paket ist zu groß. Bitte den Zeitraum oder die Auswahl verkleinern." }, { status: 400 });

    const bankIds = bankRows.map((row) => row.id);
    const allocations = bankIds.length ? await db.select().from(paymentAllocations).where(inArray(paymentAllocations.bankEntryId, bankIds)) : [];
    const allocationInvoiceIds = Array.from(new Set(allocations.map((row) => row.invoiceId)));
    const allocationInvoices = allocationInvoiceIds.length ? await db.select().from(invoices).where(inArray(invoices.id, allocationInvoiceIds)) : [];
    const allocationInvoiceMap = new Map(allocationInvoices.map((row) => [row.id, row]));
    const bookings: DatevBooking[] = [];
    const sources: Source[] = [];
    const control: Array<{source:string;date:string;document:string;text:string;amountCents:number;account:string;contraAccount:string}> = [];

    for (const invoice of invoiceRows) {
      const debtorAccount = debtor(studentMap.get(invoice.studentId), settings);
      if (!debtorAccount) return Response.json({ error: `Für ${invoice.recipient || invoice.invoiceNo} fehlt eine gültige DATEV-Debitorennummer.` }, { status: 409 });
      let raw: InvoiceLine[] = [];
      try { const value: unknown = JSON.parse(invoice.items || "[]"); if (Array.isArray(value)) raw = value as InvoiceLine[]; } catch { /* totals fallback below */ }
      const groups = new Map<number, number>();
      for (const line of groupInvoiceLines(raw)) groups.set(line.taxRate, (groups.get(line.taxRate) || 0) + line.grossCents);
      if (!groups.size) groups.set(0, invoice.grossAmountCents);
      for (const [rate, gross] of groups) {
        if (!gross) continue;
        const booking: DatevBooking = { amountCents: Math.abs(gross), side: gross < 0 || invoice.documentType === "storno" ? "H" : "S", account: debtorAccount, contraAccount: taxAccount(settings, rate), taxKey: taxKey(settings, rate), documentDate: invoice.issueDate, documentNo: invoice.invoiceNo, text: `${invoice.documentType === "storno" ? "Storno" : "Rechnung"} ${invoice.recipient}`, serviceDate: invoice.serviceDate || invoice.issueDate, dueDate: invoice.dueDate, taxRate: rate, sourceType: "Rechnung", sourceId: invoice.id };
        bookings.push(booking); control.push({ source: "Rechnung", date: booking.documentDate, document: booking.documentNo, text: booking.text, amountCents: gross, account: booking.account, contraAccount: booking.contraAccount });
      }
      sources.push({ type: "invoice", id: invoice.id, updatedAt: invoice.updatedAt });
    }

    const unresolvedBank = bankRows.filter((entry) => entry.amountCents <= 0 || !allocations.some((allocation) => allocation.bankEntryId === entry.id && allocation.amountCents > 0));
    if (unresolvedBank.length) return Response.json({ error: `${unresolvedBank.length} Bankumsatz${unresolvedBank.length === 1 ? " ist" : "e sind"} noch nicht eindeutig einer Rechnung oder einem Kunden zugeordnet.` }, { status: 409 });
    for (const entry of bankRows) {
      const related = allocations.filter((allocation) => allocation.bankEntryId === entry.id && allocation.amountCents > 0);
      const byDebtor = new Map<string, number>();
      for (const allocation of related) {
        const invoice = allocationInvoiceMap.get(allocation.invoiceId), account = invoice ? debtor(studentMap.get(invoice.studentId), settings) : "";
        if (!account) return Response.json({ error: `Für eine Zahlung vom ${entry.bookingDate} fehlt das Debitorenkonto.` }, { status: 409 });
        byDebtor.set(account, (byDebtor.get(account) || 0) + allocation.amountCents);
      }
      const allocated = Array.from(byDebtor.values()).reduce((sum, value) => sum + value, 0);
      if (allocated > entry.amountCents) return Response.json({ error: `Die Zahlungszuordnung vom ${entry.bookingDate} überschreitet den Bankbetrag.` }, { status: 409 });
      const firstDebtor = byDebtor.keys().next().value as string;
      if (entry.amountCents > allocated) byDebtor.set(firstDebtor, (byDebtor.get(firstDebtor) || 0) + entry.amountCents - allocated);
      for (const [debtorAccount, value] of byDebtor) {
        const booking: DatevBooking = { amountCents: value, side: "S", account: settings.bankAccount, contraAccount: debtorAccount, documentDate: entry.bookingDate, documentNo: entry.bankReference || entry.id.slice(0, 12), text: entry.amountCents > allocated ? `Zahlung mit Kundenguthaben ${entry.counterparty}` : `Zahlung ${entry.counterparty}`, sourceType: "Bank", sourceId: entry.id };
        bookings.push(booking); control.push({ source: "Bank", date: booking.documentDate, document: booking.documentNo, text: booking.text, amountCents: value, account: booking.account, contraAccount: booking.contraAccount });
      }
      sources.push({ type: "bank", id: entry.id, updatedAt: entry.updatedAt });
    }
    for (const entry of transferRows) {
      if (!entry.fromAccount || !entry.toAccount || entry.fromAccount === entry.toAccount) return Response.json({ error: `Umbuchung vom ${entry.bookingDate} ist nicht vollständig kontiert.` }, { status: 409 });
      const booking: DatevBooking = { amountCents: entry.amountCents, side: "S", account: entry.toAccount, contraAccount: entry.fromAccount, documentDate: entry.bookingDate, documentNo: entry.receiptNo || entry.id.slice(0, 12), text: entry.description, sourceType: "Umbuchung", sourceId: entry.id };
      bookings.push(booking); control.push({ source: "Umbuchung", date: booking.documentDate, document: booking.documentNo, text: booking.text, amountCents: entry.amountCents, account: booking.account, contraAccount: booking.contraAccount });
      sources.push({ type: "transfer", id: entry.id });
    }
    if (!bookings.length || !sources.length) return Response.json({ error: "Für diesen Zeitraum sind keine neuen DATEV-Buchungen vorhanden." }, { status: 409 });

    const packageNo = `FTG-DATEV-${from.slice(0, 7).replace("-", "")}-${id.slice(0, 6).toUpperCase()}`;
    const files: Array<{name:string;bytes:Uint8Array}> = [];
    const bookingFile = datevBookingFile(bookings, settings, from, to, `FTG ${from.slice(0, 7)}`);
    files.push({ name: `EXTF_Buchungsstapel_${from.slice(0, 7)}.csv`, bytes: windows1252(bookingFile) });
    const invoiceDocuments = await Promise.all(invoiceRows.map(async (invoice) => ({ name: `Belege/Rechnung-${safeFile(invoice.invoiceNo)}.pdf`, bytes: await invoiceDocument(invoice, request.url) })));
    files.push(...invoiceDocuments);
    const controlCsv = ["Quelle;Datum;Beleg;Buchungstext;Betrag;Konto;Gegenkonto", ...control.map((row) => [row.source,row.date,row.document,row.text,(row.amountCents/100).toFixed(2).replace(".",","),row.account,row.contraAccount].map(csv).join(";"))].join("\r\n") + "\r\n";
    files.push({ name: "Kontrollliste.csv", bytes: windows1252(controlCsv) });
    const snapshot = { packageNo, period: { from, to }, exportTypes: selectedTypes, recordCount: bookings.length, sourceCount: sources.length, documentCount: invoiceDocuments.length, totalCents: bookings.reduce((sum, row) => sum + Math.abs(row.amountCents), 0), settings, createdAt: new Date().toISOString(), control };
    files.push({ name: "Kontrollprotokoll.json", bytes: new TextEncoder().encode(JSON.stringify(snapshot, null, 2)) });
    files.push({ name: "Anleitung.txt", bytes: windows1252(`DATEV-Übergabepaket ${packageNo}\r\nZeitraum: ${from} bis ${to}\r\n\r\n1. EXTF-Datei im DATEV-Rechnungswesen über Stapelverarbeitung importieren.\r\n2. Anzahl und Gesamtwerte mit Kontrollliste und Kontrollprotokoll abgleichen.\r\n3. Rechnungs-PDFs in DATEV Belege online ablegen und zuordnen.\r\n4. Erst nach erfolgreicher Prüfung den Import in der FTG-App bestätigen.\r\n\r\nWichtig: Dieses Paket nicht zweimal importieren. Bankdaten nur importieren, wenn sie nicht bereits über DATEV Bank online bereitstehen. Schüler-Barzahlungen werden separat über den Bereich Kassenbuch online übergeben.\r\n`) });
    const zip = exportZip(files), hash = await sha256(zip);
    objectKey = `datev-booking/${id}/${packageNo}.zip`;
    await env.DOCUMENTS.put(objectKey, zip, { httpMetadata: { contentType: "application/zip" }, customMetadata: { sha256: hash, packageNo } });

    const raw = rawDb(), now = new Date().toISOString(), statements: D1PreparedStatement[] = [];
    statements.push(raw.prepare("INSERT INTO datev_booking_packages(id,package_no,period_from,period_to,export_types,expected_count,record_count,document_count,total_cents,status,object_key,sha256,settings_snapshot,verified,created_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,'prepared',?,?,?,0,?,?)").bind(id,packageNo,from,to,JSON.stringify(selectedTypes),sources.length,bookings.length,invoiceDocuments.length,snapshot.totalCents,objectKey,hash,JSON.stringify(snapshot),now,actor(request)));
    for (const source of sources) {
      const itemId = `${source.type}:${source.id}`;
      if (source.type === "invoice") statements.push(raw.prepare("INSERT INTO datev_booking_items(id,package_id,source_type,source_id) SELECT ?,?,'invoice',id FROM invoices WHERE id=? AND datev_status='bereit' AND updated_at=?").bind(itemId,id,source.id,source.updatedAt));
      if (source.type === "bank") statements.push(raw.prepare("INSERT INTO datev_booking_items(id,package_id,source_type,source_id) SELECT ?,?,'bank',id FROM bank_entries WHERE id=? AND datev_status NOT IN ('vorbereitet','übertragen') AND updated_at=? AND status IN ('zugeordnet','teilzugeordnet')").bind(itemId,id,source.id,source.updatedAt));
      if (source.type === "transfer") statements.push(raw.prepare("INSERT INTO datev_booking_items(id,package_id,source_type,source_id) SELECT ?,?,'transfer',id FROM accounting_transfers WHERE id=? AND datev_status NOT IN ('vorbereitet','übertragen')").bind(itemId,id,source.id));
    }
    statements.push(raw.prepare("UPDATE datev_booking_packages SET verified=CASE WHEN (SELECT COUNT(*) FROM datev_booking_items WHERE package_id=?)=expected_count THEN 1 ELSE -1 END WHERE id=?").bind(id,id));
    statements.push(raw.prepare("UPDATE invoices SET datev_status='vorbereitet',datev_export_run_id=? WHERE id IN (SELECT source_id FROM datev_booking_items WHERE package_id=? AND source_type='invoice')").bind(id,id));
    statements.push(raw.prepare("UPDATE bank_entries SET datev_status='vorbereitet',datev_export_run_id=? WHERE id IN (SELECT source_id FROM datev_booking_items WHERE package_id=? AND source_type='bank')").bind(id,id));
    statements.push(raw.prepare("UPDATE accounting_transfers SET datev_status='vorbereitet',datev_export_run_id=? WHERE id IN (SELECT source_id FROM datev_booking_items WHERE package_id=? AND source_type='transfer')").bind(id,id));
    try { await raw.batch(statements); }
    catch (error) {
      const saved = await raw.prepare("SELECT id FROM datev_booking_packages WHERE id=?").bind(id).first();
      if (!saved) await env.DOCUMENTS.delete(objectKey);
      throw error;
    }
    const verification = await raw.prepare("SELECT verified FROM datev_booking_packages WHERE id=?").bind(id).first<{verified:number}>();
    if (verification?.verified !== 1) {
      await raw.batch([
        raw.prepare("UPDATE invoices SET datev_status='bereit',datev_export_run_id='' WHERE datev_export_run_id=? AND datev_status='vorbereitet'").bind(id),
        raw.prepare("UPDATE bank_entries SET datev_status='nicht_exportiert',datev_export_run_id='' WHERE datev_export_run_id=? AND datev_status='vorbereitet'").bind(id),
        raw.prepare("UPDATE accounting_transfers SET datev_status='nicht_exportiert',datev_export_run_id='' WHERE datev_export_run_id=? AND datev_status='vorbereitet'").bind(id),
        raw.prepare("DELETE FROM datev_booking_items WHERE package_id=?").bind(id),
        raw.prepare("UPDATE datev_booking_packages SET status='cancelled',confirmation='Erstellung wegen zeitgleicher Änderung abgebrochen' WHERE id=?").bind(id),
      ]);
      await env.DOCUMENTS.delete(objectKey);
      objectKey = "";
      throw new Error("Ein Datensatz wurde zeitgleich geändert. Das Paket wurde nicht freigegeben; bitte die Auswahl neu laden.");
    }
    await writeAuditLog({ entityType: "datev", entityId: id, action: "Paket vorbereitet", summary: `${packageNo}: ${bookings.length} Buchungen und ${invoiceDocuments.length} Belege vorbereitet.`, actor: auditActor(request), details: { reason: "DATEV-Übergabe vorbereitet", before: null, after: { packageNo, from, to, selectedTypes, recordCount: bookings.length, sha256: hash } } });
    const [saved] = await db.select().from(datevBookingPackages).where(eq(datevBookingPackages.id, id)).limit(1);
    return Response.json({ ok: true, package: packageView(saved) }, { status: 201 });
  } catch (error) {
    console.error("DATEV export POST", error);
    if (objectKey) { try { const persisted = await rawDb().prepare("SELECT id FROM datev_booking_packages WHERE object_key=?").bind(objectKey).first(); if (!persisted) await env.DOCUMENTS.delete(objectKey); } catch { /* retain uncertain artifact */ } }
    return Response.json({ error: error instanceof Error ? error.message : "DATEV-Paket konnte nicht erstellt werden." }, { status: 409 });
  }
}
