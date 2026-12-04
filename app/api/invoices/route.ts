import { createInvoicesAtomically, InvoiceConflict } from '@/lib/invoice-write';
import { desc, eq, inArray, sum } from "drizzle-orm";
import { getDb, rawDb } from "../../../db";
import { invoices, paymentAllocations, serviceEntries, cashEntries } from "../../../db/schema";

import { cashRemainders } from "@/lib/customer-credit";
import { auditActor, writeAuditLog } from "@/lib/audit-log";

function clean(value: unknown, max = 250) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

type InvoiceItem = { description: string; quantity: number; unitPriceCents: number; taxRate: number };
function items(value: unknown): InvoiceItem[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 50).map((item) => { const row = item && typeof item === "object" ? item as Record<string, unknown> : {}; return { description: clean(row.description, 250), quantity: Math.max(.01, Number(row.quantity) || 1), unitPriceCents: Math.max(0, Number(row.unitPriceCents) || 0), taxRate: [0, 7, 19].includes(Number(row.taxRate)) ? Number(row.taxRate) : 19 }; }).filter((item) => item.description && item.unitPriceCents >= 0);
}

export async function GET() {
  try { const db = getDb(); const [rows, paidRows, cash, allocations, pdfRows] = await Promise.all([db.select().from(invoices).orderBy(desc(invoices.createdAt)), db.select({ invoiceId: paymentAllocations.invoiceId, amountCents: sum(paymentAllocations.amountCents) }).from(paymentAllocations).groupBy(paymentAllocations.invoiceId),db.select().from(cashEntries),db.select().from(paymentAllocations),rawDb().prepare("SELECT x.invoice_id,p.package_no,p.created_at,p.confirmed_at,p.status FROM datev_pdf_items x JOIN datev_pdf_packages p ON p.id=x.package_id").all<{invoice_id:string;package_no:string;created_at:string;confirmed_at:string;status:string}>()]); const paid = new Map(paidRows.map((row) => [row.invoiceId, Number(row.amountCents || 0)])); return Response.json({ invoices: rows.map((row) => ({ ...row, pdfExport: pdfRows.results.find(p=>p.invoice_id===row.id) || null, items: JSON.parse(row.items || "[]"), creditAppliedCents: allocations.filter(p=>p.invoiceId===row.id&&p.id.startsWith('credit:')).reduce((n,p)=>n+Math.max(0,p.amountCents+allocations.filter(r=>r.invoiceId===row.id&&(r.id==='release:'+p.id||r.bankEntryId==='cash:storno:'+p.bankEntryId.slice(5))).reduce((t,r)=>t+r.amountCents,0)),0), projectedCreditCents: row.status==='entwurf'?Math.min(Math.max(0,row.grossAmountCents-(paid.get(row.id)||0)),Math.max(0,cashRemainders(row.studentId,cash,allocations).reduce((n,p)=>n+p.amountCents,0))):0, paidCents: paid.get(row.id) || 0, openCents: Math.max(0, row.grossAmountCents - (paid.get(row.id) || 0)) })) }); }
  catch { return Response.json({ invoices: [], unavailable: true }); }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>;
    const studentId = clean(payload.studentId, 80); if (!studentId) return Response.json({ error: "Fahrschüler fehlt." }, { status: 400 });
    const serviceEntryIds = Array.isArray(payload.serviceEntryIds) ? payload.serviceEntryIds.filter((value): value is string => typeof value === "string").slice(0, 100) : [];
    const db = getDb();
    let linked: (typeof serviceEntries.$inferSelect)[] = [];
    if (serviceEntryIds.length) { linked = await db.select().from(serviceEntries).where(inArray(serviceEntries.id, serviceEntryIds)); if (linked.length !== serviceEntryIds.length || linked.some((entry) => entry.studentId !== studentId || entry.status !== "offen" || !!entry.invoiceId)) return Response.json({ error: "Mindestens eine ausgewählte Leistung ist nicht mehr offen." }, { status: 409 }); if (linked.some((entry) => entry.unitPriceCents <= 0)) return Response.json({ error: "Bitte für alle ausgewählten Leistungen zuerst einen Preis hinterlegen." }, { status: 400 }); }
    const invoiceItems = items(payload.items); if (!invoiceItems.length) return Response.json({ error: "Mindestens eine Rechnungsposition ist erforderlich." }, { status: 400 });
    const netAmountCents = invoiceItems.reduce((sum, item) => sum + Math.round(item.quantity * item.unitPriceCents), 0);
    const taxAmountCents = invoiceItems.reduce((sum, item) => sum + (Math.round(item.quantity * item.unitPriceCents * (1 + item.taxRate / 100)) - Math.round(item.quantity * item.unitPriceCents)), 0);
    const id = crypto.randomUUID(); const now = new Date().toISOString();
    let invoiceNo = `RE-${now.slice(0, 4)}-${id.slice(0, 6).toUpperCase()}`;
    await createInvoicesAtomically([{ entries: linked, invoice: { id, invoiceNo, studentId, recipient: clean(payload.recipient, 180), recipientAddress: clean(payload.recipientAddress, 500), issueDate: clean(payload.issueDate, 10) || now.slice(0, 10), serviceDate: clean(payload.serviceDate, 10), items: JSON.stringify(invoiceItems), netAmountCents, taxAmountCents,
      grossAmountCents: netAmountCents + taxAmountCents, dueDate: clean(payload.dueDate, 10), notes: clean(payload.notes, 1000),
      status: "entwurf", datevStatus: "nicht_bereit", documentType: "rechnung", relatedInvoiceId: "", paidAt: "", createdAt: now, updatedAt: now } }]);
    invoiceNo = (await db.select().from(invoices).where(eq(invoices.id, id)))[0].invoiceNo;
    await writeAuditLog({ entityType: "invoice", entityId: id, action: "angelegt", summary: `Rechnungsentwurf ${invoiceNo} wurde angelegt.`, actor: auditActor(request), details: { studentId, reason: "Rechnung erstellt", before: null, after: { invoiceNo, studentId, recipient: clean(payload.recipient, 180), status: "entwurf", items: invoiceItems, netAmountCents, taxAmountCents, grossAmountCents: netAmountCents + taxAmountCents, dueDate: clean(payload.dueDate, 10) } } });
    return Response.json({ ok: true, id, invoiceNo }, { status: 201 });
  } catch (error) { if (error instanceof InvoiceConflict) return Response.json({ error: error.message }, { status: 409 }); return Response.json({ error: "Rechnung konnte nicht angelegt werden. Bitte die Übersicht vor einem erneuten Versuch aktualisieren." }, { status: 500 }); }
}
