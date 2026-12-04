import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { accountingTransfers, appSettings, bankEntries, cashEntries, invoices, students } from "../../../db/schema";

const SETTINGS_KEY = "datev_export_settings";
const defaults = {
  consultantNo: "", clientNo: "", chart: "SKR03", fiscalYearStart: "2026-01-01",
  defaultDebtor: "10000", revenueAccount19: "8400", revenueAccount7: "8300",
  revenueAccount0: "8100", cashAccount: "1000", bankAccount: "1200", transferAccount: "1360",
};

type JournalRow = {
  id: string;
  source: "rechnung" | "storno" | "kasse" | "bank" | "umbuchung";
  bookingDate: string;
  documentNo: string;
  text: string;
  account: string;
  contraAccount: string;
  taxRate: number;
  amountCents: number;
  status: string;
  datevStatus: string;
  issue: string;
};

function json(value: string) {
  try { return JSON.parse(value || "{}"); } catch { return {}; }
}

function invoiceItems(value: string) {
  try { return JSON.parse(value || "[]") as Array<{ description: string; quantity: number; unitPriceCents: number; taxRate: number }>; }
  catch { return []; }
}

function revenueAccount(config: typeof defaults, taxRate: number) {
  return taxRate === 19 ? config.revenueAccount19 : taxRate === 7 ? config.revenueAccount7 : config.revenueAccount0;
}

function debtor(student: typeof students.$inferSelect | undefined, config: typeof defaults) {
  if (!student) return config.defaultDebtor;
  const data = json(student.data) as Record<string, unknown>;
  const value = String(data.datevDebtorNo || "");
  return /^\d{5}$/.test(value) ? value : config.defaultDebtor;
}

export async function GET() {
  try {
    const db = getDb();
    const [settingRows, invoiceRows, studentRows, cashRows, bankRows, transferRows] = await Promise.all([
      db.select().from(appSettings).where(eq(appSettings.key, SETTINGS_KEY)).limit(1),
      db.select().from(invoices).orderBy(desc(invoices.issueDate)),
      db.select().from(students),
      db.select().from(cashEntries).orderBy(desc(cashEntries.entryDate)),
      db.select().from(bankEntries).orderBy(desc(bankEntries.bookingDate)),
      db.select().from(accountingTransfers).orderBy(desc(accountingTransfers.bookingDate)),
    ]);
    const stored = settingRows[0] ? json(settingRows[0].value) as Partial<typeof defaults> : {};
    const config = { ...defaults, ...stored };
    const studentMap = new Map(studentRows.map((student) => [student.id, student]));
    const invoiceMap = new Map(invoiceRows.map((invoice) => [invoice.id, invoice]));
    const rows: JournalRow[] = [];

    for (const invoice of invoiceRows) {
      const items = invoiceItems(invoice.items);
      const grouped = new Map<number, { gross: number; names: string[] }>();
      for (const item of items) {
        const net = Math.round(item.quantity * item.unitPriceCents);
        const group = grouped.get(item.taxRate) || { gross: 0, names: [] };
        group.gross += Number.isInteger(item.unitPriceCents) ? net + Math.round(net * item.taxRate / 100) : Math.round(item.quantity * item.unitPriceCents * (1 + item.taxRate / 100));
        group.names.push(item.description);
        grouped.set(item.taxRate, group);
      }
      if (!grouped.size) grouped.set(0, { gross: invoice.grossAmountCents, names: [invoice.notes || "Rechnung"] });
      for (const [taxRate, group] of grouped) {
        rows.push({
          id: `${invoice.id}-${taxRate}`,
          source: invoice.documentType === "storno" ? "storno" : "rechnung",
          bookingDate: invoice.issueDate,
          documentNo: invoice.invoiceNo,
          text: `${invoice.recipient} · ${group.names.slice(0, 2).join(", ")}`,
          account: revenueAccount(config, taxRate),
          contraAccount: debtor(studentMap.get(invoice.studentId), config),
          taxRate,
          amountCents: group.gross,
          status: invoice.status,
          datevStatus: invoice.datevStatus,
          issue: invoice.datevStatus === "nicht_bereit" && invoice.status !== "entwurf" ? "Nicht für DATEV freigegeben" : "",
        });
      }
    }

    for (const entry of cashRows) rows.push({
      id: entry.id, source: "kasse", bookingDate: entry.entryDate,
      documentNo: entry.receiptNo || `K-${entry.entryNo}`, text: entry.description,
      account: entry.account, contraAccount: entry.contraAccount, taxRate: entry.taxRate,
      amountCents: entry.kind === "ausgabe" ? -Math.abs(entry.amountCents) : Math.abs(entry.amountCents),
      status: entry.status, datevStatus: entry.datevStatus,
      issue: !entry.account || !entry.contraAccount ? "Kontierung unvollständig" : entry.status !== "festgeschrieben" ? "Noch nicht festgeschrieben" : "",
    });

    for (const entry of bankRows) {
      const invoice = entry.invoiceId ? invoiceMap.get(entry.invoiceId) : undefined;
      rows.push({
        id: entry.id, source: "bank", bookingDate: entry.bookingDate,
        documentNo: entry.bankReference || entry.id.slice(0, 8), text: entry.purpose || entry.counterparty,
        account: config.bankAccount, contraAccount: invoice ? debtor(studentMap.get(invoice.studentId), config) : "",
        taxRate: 0, amountCents: entry.amountCents, status: entry.status, datevStatus: entry.datevStatus,
        issue: !invoice ? "Noch keiner Rechnung zugeordnet" : "",
      });
    }

    for (const entry of transferRows) rows.push({
      id: entry.id, source: "umbuchung", bookingDate: entry.bookingDate,
      documentNo: entry.receiptNo || entry.id.slice(0, 8), text: entry.description,
      account: entry.toAccount, contraAccount: entry.fromAccount, taxRate: 0,
      amountCents: entry.amountCents, status: "erfasst", datevStatus: entry.datevStatus,
      issue: !entry.toAccount || !entry.fromAccount ? "Kontierung unvollständig" : "",
    });

    const debtorMissing = new Set(invoiceRows.filter((invoice) => {
      const student = studentMap.get(invoice.studentId);
      const data = student ? json(student.data) as Record<string, unknown> : {};
      return !/^\d{5}$/.test(String(data.datevDebtorNo || ""));
    }).map((invoice) => invoice.studentId)).size;
    const checks = [
      { key: "consultant", label: "Beraternummer", ok: Boolean(config.consultantNo), detail: config.consultantNo || "fehlt" },
      { key: "client", label: "Mandantennummer", ok: Boolean(config.clientNo), detail: config.clientNo || "fehlt" },
      { key: "accounts", label: "Sachkonten", ok: [config.revenueAccount19, config.revenueAccount7, config.revenueAccount0, config.cashAccount, config.bankAccount].every(Boolean), detail: config.chart },
      { key: "debtors", label: "Debitorenkonten", ok: debtorMissing === 0, detail: debtorMissing ? `${debtorMissing} fehlen` : "vollständig" },
      { key: "bank", label: "Bankzuordnung", ok: bankRows.every((entry) => entry.status === "zugeordnet" || entry.amountCents < 0), detail: `${bankRows.filter((entry) => entry.amountCents > 0 && entry.status !== "zugeordnet").length} offen` },
      { key: "cash", label: "Kassenfestschreibung", ok: cashRows.every((entry) => entry.status === "festgeschrieben"), detail: `${cashRows.filter((entry) => entry.status !== "festgeschrieben").length} offen` },
    ];

    rows.sort((a, b) => b.bookingDate.localeCompare(a.bookingDate) || b.documentNo.localeCompare(a.documentNo));
    return Response.json({ rows: rows.slice(0, 3000), checks, settings: config });
  } catch (error) {
    console.error("Accounting journal failed", error);
    return Response.json({ rows: [], checks: [], error: "Das Buchungsjournal konnte nicht geladen werden." }, { status: 500 });
  }
}
