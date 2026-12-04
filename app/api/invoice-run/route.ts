import {billingCutoffError} from '@/lib/legacy-transition';
import {payerCategories, invoiceRunPayerCategory, hasExternalPayer} from '@/lib/payer-categories';
import { createInvoicesAtomically, InvoiceConflict, type InvoicePlan } from '@/lib/invoice-write';
import { eq, inArray } from "drizzle-orm";
import { getDb } from "../../../db";
import { appSettings, cashEntries, paymentAllocations, invoices, serviceEntries, students } from "../../../db/schema";

import { cashRemainders } from "@/lib/customer-credit";
import { auditActor, writeAuditLog } from "@/lib/audit-log";

const SETTINGS_KEY = "invoice_run_settings";
const defaults = { periodEnabled: true, periodDays: 30, amountEnabled: true, minimumGrossCents: 25000, serviceAgeEnabled: false, serviceAgeDays: 14, minimumItemsEnabled: false, minimumItems: 1, ruleMode: "any", activeOnly: true, branch: "alle", payerTypes: ["selbstzahler", "Eltern/Familie", "Arbeitgeber"], dueDays: 14 };
type RunSettings = typeof defaults;

function safeSettings(value: unknown): RunSettings {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const selectedPayers = Array.isArray(row.payerTypes)
    ? Array.from(new Set(row.payerTypes.filter((value): value is string => typeof value === "string" && payerCategories.includes(value as typeof payerCategories[number]))))
    : defaults.payerTypes;
  return {
    periodEnabled: row.periodEnabled !== false,
    periodDays: Math.min(365, Math.max(1, Math.round(Number(row.periodDays) || defaults.periodDays))),
    amountEnabled: row.amountEnabled !== false,
    minimumGrossCents: Math.min(10000000, Math.max(0, Math.round(Number.isFinite(Number(row.minimumGrossCents)) && row.minimumGrossCents != null ? Number(row.minimumGrossCents) : defaults.minimumGrossCents))),
    serviceAgeEnabled: row.serviceAgeEnabled === true,
    serviceAgeDays: Math.min(365, Math.max(1, Math.round(Number(row.serviceAgeDays) || defaults.serviceAgeDays))),
    minimumItemsEnabled: row.minimumItemsEnabled === true,
    minimumItems: Math.min(100, Math.max(1, Math.round(Number(row.minimumItems) || defaults.minimumItems))),
    ruleMode: row.ruleMode === "all" ? "all" : "any",
    activeOnly: row.activeOnly !== false,
    branch: typeof row.branch === "string" && row.branch ? row.branch.slice(0, 100) : "alle",
    payerTypes: selectedPayers.length ? selectedPayers : defaults.payerTypes,
    dueDays: Math.min(90, Math.max(1, Math.round(Number(row.dueDays) || defaults.dueDays))),
  };
}

async function readSettings() {
  const rows = await getDb().select().from(appSettings).where(eq(appSettings.key, SETTINGS_KEY)).limit(1);
  if (!rows[0]) return defaults;
  try { return safeSettings(JSON.parse(rows[0].value)); } catch { return defaults; }
}

function dateDaysAgo(value: string) { if (!value) return 99999; return Math.max(0, Math.floor((Date.now() - new Date(`${value.slice(0, 10)}T12:00:00`).getTime()) / 86400000)); }
function addDays(value: string, days: number) { const date = new Date(`${value}T12:00:00`); date.setDate(date.getDate() + days); return date.toISOString().slice(0, 10); }
function gross(entry: typeof serviceEntries.$inferSelect) { return Math.round(entry.quantity * entry.unitPriceCents * (1 + entry.taxRate / 100)); }
function isAzavDocumentation(entry: typeof serviceEntries.$inferSelect) { return entry.unitPriceCents <= 0 && entry.note.startsWith("AZAV-Leistungsnachweis ohne Einzelberechnung"); }

async function candidates(settings: RunSettings) {
  const db = getDb();
  const [studentRows, serviceRows, invoiceRows, cash, allocations] = await Promise.all([db.select().from(students), db.select().from(serviceEntries), db.select().from(invoices),db.select().from(cashEntries),db.select().from(paymentAllocations)]);
  const open = serviceRows.filter((entry) => entry.status === "offen" && !entry.invoiceId);
  return studentRows.flatMap((student) => {
    if (settings.activeOnly && student.status !== "aktiv") return [];
    if (settings.branch !== "alle" && student.branch !== settings.branch) return [];
    let data: Record<string, unknown> = {}; try { data = JSON.parse(student.data || "{}"); } catch { data = {}; }
    const payerType = invoiceRunPayerCategory(data);
    if (!settings.payerTypes.includes(payerType)) return [];
    const entries = open.filter((entry) => entry.studentId === student.id && !isAzavDocumentation(entry) && !billingCutoffError(data,[entry.serviceDate])).sort((a, b) => a.serviceDate.localeCompare(b.serviceDate));
    if (!entries.length) return [];
    const related = invoiceRows.filter((invoice) => invoice.studentId === student.id && invoice.status !== "storniert");
    const lastInvoiceDate = related.map((invoice) => invoice.issueDate || invoice.createdAt.slice(0, 10)).sort().at(-1) || "";
    const oldestOpenDate = entries[0].serviceDate;
    const invoiceAge = dateDaysAgo(lastInvoiceDate || oldestOpenDate);
    const serviceAge = dateDaysAgo(oldestOpenDate);
    const openGrossCents = entries.reduce((sum, entry) => sum + gross(entry), 0);
    const creditCents=Math.max(0,cashRemainders(student.id,cash,allocations).reduce((n,p)=>n+p.amountCents,0));
    const remainingCents=Math.max(0,openGrossCents-creditCents);
    const checks = [
      settings.periodEnabled ? { ok: invoiceAge >= settings.periodDays, reason: lastInvoiceDate ? `Seit ${invoiceAge} Tagen keine Rechnung` : `Noch keine Rechnung, erste Leistung vor ${invoiceAge} Tagen` } : null,
      settings.amountEnabled ? { ok: remainingCents >= settings.minimumGrossCents, reason: `Forderung nach Guthaben ${(remainingCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}` } : null,
      settings.serviceAgeEnabled ? { ok: serviceAge >= settings.serviceAgeDays, reason: `Älteste offene Leistung vor ${serviceAge} Tagen` } : null,
      settings.minimumItemsEnabled ? { ok: entries.length >= settings.minimumItems, reason: `${entries.length} offene Positionen` } : null,
    ].filter((item): item is { ok: boolean; reason: string } => Boolean(item));
    const eligible = checks.length > 0 && (settings.ruleMode === "all" ? checks.every((item) => item.ok) : checks.some((item) => item.ok));
    if (!eligible) return [];
    const missingPrices = entries.filter((entry) => entry.unitPriceCents <= 0).length;
    const draftExists = related.some((invoice) => invoice.status === "entwurf");
    const separateRecipient = hasExternalPayer(data.payerType);
    const incompletePayer = separateRecipient && (!String(data.payerName || "").trim() || !String(data.billingStreet || "").trim());
    return [{ studentId: student.id, studentNo: student.studentNo, name: `${student.lastName}, ${student.firstName}`, branch: student.branch, payerType, recipient: String(data.payerName || `${student.firstName} ${student.lastName}`), serviceCount: entries.length, openGrossCents, creditCents, remainingCents, oldestOpenDate, lastInvoiceDate, reasons: checks.filter((item) => item.ok).map((item) => item.reason), blockedReason: missingPrices ? `${missingPrices} Position${missingPrices === 1 ? "" : "en"} ohne Preis` : draftExists ? "Rechnungsentwurf bereits vorhanden" : incompletePayer ? "Rechnungsempfänger oder Rechnungsanschrift fehlt" : "" }];
  }).sort((a, b) => b.openGrossCents - a.openGrossCents);
}

export async function GET() {
  try { const settings = await readSettings(); return Response.json({ settings, candidates: await candidates(settings) }); }
  catch { return Response.json({ settings: defaults, candidates: [], error: "Rechnungslauf konnte nicht geprüft werden." }, { status: 500 }); }
}

export async function PUT(request: Request) {
  try {
    const settings = safeSettings(await request.json()); const now = new Date().toISOString();
    await getDb().insert(appSettings).values({ key: SETTINGS_KEY, value: JSON.stringify(settings), updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value: JSON.stringify(settings), updatedAt: now } });
    return Response.json({ ok: true, settings, candidates: await candidates(settings) });
  } catch { return Response.json({ error: "Einstellungen konnten nicht gespeichert werden." }, { status: 500 }); }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as { studentIds?: unknown }; const selected = Array.isArray(payload.studentIds) ? payload.studentIds.filter((id): id is string => typeof id === "string").slice(0, 100) : [];
    if (!selected.length) return Response.json({ error: "Bitte mindestens einen Fahrschüler auswählen." }, { status: 400 });
    const settings = await readSettings(); const available = await candidates(settings); const allowed = new Map(available.filter((item) => !item.blockedReason).map((item) => [item.studentId, item]));
    if (selected.some((id) => !allowed.has(id))) return Response.json({ error: "Mindestens ein ausgewählter Vorschlag ist nicht mehr abrechenbar. Bitte den Prüflauf aktualisieren." }, { status: 409 });
    const db = getDb(); const [studentRows, allServices] = await Promise.all([db.select().from(students).where(inArray(students.id, selected)), db.select().from(serviceEntries).where(inArray(serviceEntries.studentId, selected))]);
    const plans: InvoicePlan[] = []; const created: string[] = []; const today = new Date().toISOString().slice(0, 10); const now = new Date().toISOString();
    for (const student of studentRows) {
      const entries = allServices.filter((entry) => entry.studentId === student.id && entry.status === "offen" && !entry.invoiceId && entry.unitPriceCents > 0); if (!entries.length) continue;
      let data: Record<string, unknown> = {}; try { data = JSON.parse(student.data || "{}"); } catch { data = {}; }
      const invoiceItems = entries.map((entry) => ({ description: entry.description, quantity: entry.quantity, unitPriceCents: entry.unitPriceCents, taxRate: entry.taxRate }));
      const netAmountCents = invoiceItems.reduce((sum, item) => sum + Math.round(item.quantity * item.unitPriceCents), 0); const taxAmountCents = invoiceItems.reduce((sum, item) => sum + (Math.round(item.quantity * item.unitPriceCents * (1 + item.taxRate / 100)) - Math.round(item.quantity * item.unitPriceCents)), 0);
      const id = crypto.randomUUID(); const invoiceNo = `RE-${today.slice(0, 4)}-${id.slice(0, 6).toUpperCase()}`;
      const recipientAddress = [data.billingStreet || `${data.street || ""} ${data.houseNo || ""}`.trim(), `${data.billingPostalCode || data.postalCode || ""} ${data.billingCity || data.city || ""}`.trim()].filter(Boolean).join("\n");
      plans.push({ entries, blockExistingDraft: true, invoice: { id, invoiceNo, studentId: student.id, recipient: String(data.payerName || `${student.firstName} ${student.lastName}`), recipientAddress, issueDate: today, serviceDate: entries.map((entry) => entry.serviceDate).sort().at(-1) || today, items: JSON.stringify(invoiceItems), netAmountCents, taxAmountCents, grossAmountCents: netAmountCents + taxAmountCents, dueDate: addDays(today, settings.dueDays), status: "entwurf", datevStatus: "nicht_bereit", notes: "", paidAt: "", createdAt: now, updatedAt: now } });
      created.push(invoiceNo);
    }
    await createInvoicesAtomically(plans);
    created.splice(0, created.length, ...plans.map(plan => plan.invoice.invoiceNo));
    for (const plan of plans) {
      await writeAuditLog({ entityType: "invoice", entityId: plan.invoice.id, action: "created", summary: `Rechnungsentwurf ${plan.invoice.invoiceNo} durch Rechnungslauf erstellt`, actor: auditActor(request), details: { before: null, after: plan.invoice, serviceIds: plan.entries.map(entry => entry.id) } });
    }
    return Response.json({ ok: true, created, count: created.length });
  } catch (error) { if (error instanceof InvoiceConflict) return Response.json({ error: error.message }, { status: 409 }); return Response.json({ error: "Rechnungsentwürfe konnten nicht erstellt werden. Bitte die Übersicht aktualisieren." }, { status: 500 }); }
}
