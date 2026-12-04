import { desc, eq, max, sum } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb, rawDb } from "../../../db";
import { cashEntries, invoices, paymentAllocations, students } from "../../../db/schema";
import { refreshInvoicePaymentState } from "../../../lib/payments";
import { auditActor, writeAuditLog } from "../../../lib/audit-log";

function text(value: unknown, maxLength = 120) { return typeof value === "string" ? value.trim().slice(0, maxLength) : ""; }
export async function GET() {
  try { const entries = await getDb().select().from(cashEntries).orderBy(desc(cashEntries.entryDate), desc(cashEntries.entryNo)); return Response.json({ entries }); }
  catch { return Response.json({ entries: [], error: "Das Kassenbuch konnte nicht geladen werden." }, { status: 500 }); }
}
export async function POST(request: Request) {
  let uploadedObjectKey = "";
  try {
    const isMultipart = request.headers.get("content-type")?.includes("multipart/form-data");
    let receiptFile: File | null = null;
    let body: Record<string, unknown>;
    if (isMultipart) {
      const formData = await request.formData();
      body = Object.fromEntries(Array.from(formData.entries()).filter(([, value]) => typeof value === "string")) as Record<string, unknown>;
      const candidate = formData.get("receipt");
      receiptFile = candidate instanceof File && candidate.size ? candidate : null;
    } else body = await request.json() as Record<string, unknown>;
    const amountCents = Math.round(Number(body.amountCents)); const kind = body.kind === "ausgabe" ? "ausgabe" : "einnahme";
    if (!text(body.entryDate) || !Number.isSafeInteger(amountCents) || amountCents <= 0 || amountCents > 999999999999) return Response.json({ error: "Datum und ein positiver Betrag sind erforderlich." }, { status: 400 });
    if(kind !== "einnahme") return Response.json({error:"Sonstige Barausgaben bitte direkt im führenden DATEV-Kassenbuch erfassen."},{status:409});
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text(body.entryDate)) || new Date(text(body.entryDate)).toISOString().slice(0,10)!==text(body.entryDate) || text(body.entryDate)>new Date().toLocaleDateString("sv-SE")) return Response.json({error:"Bitte ein gültiges Zahlungsdatum bis heute angeben."},{status:400});
    const requestId=text(body.requestId,80);
    if(!/^[a-f0-9-]{36}$/.test(requestId))return Response.json({error:"Zahlungskennung fehlt. Bitte die Seite neu laden."},{status:400});
    const db = getDb();
    const previous=(await db.select().from(cashEntries).where(eq(cashEntries.id,requestId)).limit(1))[0];
    if(previous){let m:Record<string,unknown>={};try{m=JSON.parse(previous.note)}catch{};if(previous.amountCents!==amountCents||previous.entryDate!==text(body.entryDate)||m.customerId!==text(body.customerId,80))return Response.json({error:"Zahlungskennung gehört zu einer anderen Buchung. Seite neu laden."},{status:409});if(m.invoiceId)await refreshInvoicePaymentState(String(m.invoiceId));return Response.json({entry:previous,receiptUrl:`/quittung/kasse/${previous.id}`,alreadyBooked:true});}
    const customer=(await db.select().from(students).where(eq(students.id,text(body.customerId,80))).limit(1))[0];
    if(!customer)return Response.json({error:"Bitte einen vorhandenen Fahrschüler auswählen."},{status:400});
    const [number] = await db.select({ value: max(cashEntries.entryNo) }).from(cashEntries); const entryNo = Number(number?.value || 0) + 1;
    const invoiceId = kind === "einnahme" ? text(body.invoiceId, 80) : "";
    const invoice = invoiceId ? (await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1))[0] : undefined;
    if (invoiceId && !invoice) return Response.json({ error: "Die ausgewählte Rechnung wurde nicht gefunden." }, { status: 404 });
    if(invoice && (invoice.studentId!==customer.id || !["offen","teilbezahlt"].includes(invoice.status)))return Response.json({error:"Die Rechnung gehört nicht zu diesem Schüler oder ist nicht offen."},{status:409});
    let paidBefore=0;
    let allocationCents = 0;
    let creditCents = invoice ? 0 : amountCents;
    if (invoice) {
      const [paid] = await db.select({ value: sum(paymentAllocations.amountCents) }).from(paymentAllocations).where(eq(paymentAllocations.invoiceId, invoice.id));
      paidBefore=Number(paid?.value || 0);
      const outstanding = Math.max(0, invoice.grossAmountCents - paidBefore);
      allocationCents = Math.min(amountCents, outstanding);
      creditCents = Math.max(0, amountCents - allocationCents);
    }
    const id = requestId;
    let receiptMeta: Record<string, unknown> | null = null;
    if (receiptFile) {
      const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
      if (!allowed.includes(receiptFile.type) || receiptFile.size > 10 * 1024 * 1024) return Response.json({ error: "Bitte ein Foto oder PDF bis 10 MB auswählen." }, { status: 400 });
      const safeName = receiptFile.name.replace(/[^a-zA-Z0-9äöüÄÖÜß._ -]/g, "_").slice(0, 120) || "Beleg";
      uploadedObjectKey = `cashbook/${text(body.entryDate, 10)}/${id}-${safeName}`;
      await env.DOCUMENTS.put(uploadedObjectKey, receiptFile.stream(), { httpMetadata: { contentType: receiptFile.type } });
      receiptMeta = { receiptObjectKey: uploadedObjectKey, receiptFileName: safeName, receiptContentType: receiptFile.type, receiptSize: receiptFile.size };
    }
    const receiptNo = text(body.receiptNo, 40) || (invoice ? `Q-${text(body.entryDate, 4)}-${String(entryNo).padStart(5, "0")}` : "");
    const customerName = `${customer.firstName} ${customer.lastName}`;
    const customerId = customer.id;
    const description = invoice ? `Barzahlung ${invoice.recipient} · Rechnung ${invoice.invoiceNo}${creditCents ? " · mit Kundenguthaben" : ""}` : customerName ? `Barzahlung ${customerName} · Kundenguthaben` : text(body.description);
    if (!description) return Response.json({ error: "Ein Buchungstext ist erforderlich." }, { status: 400 });
    const isCustomerPayment = kind === "einnahme" && Boolean(customerName);
    const paymentMeta = isCustomerPayment ? { invoiceId: invoice?.id || "", invoiceNo: invoice?.invoiceNo || "", customerId, customer: customerName, customerAddress: invoice?.recipientAddress || "", allocationCents, creditCents } : null;
    const note = paymentMeta ? JSON.stringify({ ...paymentMeta, ...(receiptMeta || {}) }) : receiptMeta ? JSON.stringify({ ...receiptMeta, note: text(body.note, 240) }) : text(body.note, 500);
    const entry = { id, entryNo, entryDate: text(body.entryDate, 10), kind, amountCents, taxRate: isCustomerPayment ? 0 : Math.max(0, Math.min(19, Math.round(Number(body.taxRate) || 0))), account: isCustomerPayment ? "" : text(body.account, 20), contraAccount: isCustomerPayment ? "" : text(body.contraAccount, 20), receiptNo: receiptNo || (isCustomerPayment ? `Q-${text(body.entryDate, 4)}-${String(entryNo).padStart(5, "0")}` : ""), description, note, status: "offen", lockedAt: "" };
    const columns=Object.keys(entry).map(k=>k.replace(/[A-Z]/g,c=>"_"+c.toLowerCase()));
    const insert=rawDb().prepare(`INSERT INTO cash_entries(${columns.join(",")}) VALUES(${columns.map(()=>"?").join(",")})`).bind(...Object.values(entry));
    const batch=[insert];
    if(invoice&&allocationCents>0){
      // Source change fails NOT NULL and rolls back the entire payment, avoiding over-allocation.
      batch.push(rawDb().prepare("UPDATE cash_entries SET amount_cents=NULL WHERE id=? AND ((SELECT COALESCE(SUM(amount_cents),0) FROM payment_allocations WHERE invoice_id=?)<>? OR NOT EXISTS(SELECT 1 FROM invoices WHERE id=? AND status IN ('offen','teilbezahlt') AND gross_amount_cents=?))").bind(id,invoice.id,paidBefore,invoice.id,invoice.grossAmountCents));
      batch.push(rawDb().prepare("INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),`cash:${id}`,invoice.id,allocationCents,new Date().toISOString()));
    }
    await rawDb().batch(batch);
    if(invoice&&allocationCents>0)await refreshInvoicePaymentState(invoice.id);
    await writeAuditLog({entityType:"cash",entityId:id,action:"gebucht",summary:`Kassenbuchung K-${entryNo}: ${description}`,actor:auditActor(request),details:{studentId:customerId,reason:"Barzahlung erfasst",before:null,after:{...entry,allocationCents,creditCents}}});
    return Response.json({ entry, allocationCents, creditCents, receiptUrl: isCustomerPayment ? `/quittung/kasse/${id}` : "" }, { status: 201 });
  } catch { /* Retain uploaded original on uncertain database outcome. */ return Response.json({ error: "Der Kasseneintrag oder Beleg konnte nicht gespeichert werden." }, { status: 500 }); }
}
export async function PUT() {
  return Response.json({error:"Der Kassenabschluss erfolgt im führenden DATEV-Kassenbuch. Schüler-Barzahlungen können im DATEV-Reiter vorbereitet werden."},{status:409});
}
