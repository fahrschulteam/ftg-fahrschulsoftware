import {assignBankInstallment,bankUsedCents} from '@/lib/bank-installments';
import { desc, eq, inArray, sum } from "drizzle-orm";
import { getDb } from "../../../db";
import { bankEntries, installmentAgreementInvoices, installmentAgreements, installmentReceipts, invoices, paymentAllocations } from "../../../db/schema";
import { refreshInstallmentAgreementState, refreshInvoicePaymentState } from "../../../lib/payments";

function text(value: unknown, maxLength = 180) { return typeof value === "string" ? value.trim().slice(0, maxLength) : ""; }

async function invoiceBalances() {
  const db = getDb();
  const [invoiceRows, allocated] = await Promise.all([
    db.select().from(invoices).where(inArray(invoices.status, ["offen", "teilbezahlt"])),
    db.select({ invoiceId: paymentAllocations.invoiceId, amountCents: sum(paymentAllocations.amountCents) }).from(paymentAllocations).groupBy(paymentAllocations.invoiceId),
  ]);
  const amounts = new Map(allocated.map((row) => [row.invoiceId, Number(row.amountCents || 0)]));
  return invoiceRows.map((invoice) => ({ ...invoice, paidCents: amounts.get(invoice.id) || 0, openCents: Math.max(0, invoice.grossAmountCents - (amounts.get(invoice.id) || 0)) }));
}

export async function GET() {
  try {
    const db = getDb();
    const [entries, allocations, balances, receipts] = await Promise.all([
      db.select().from(bankEntries).orderBy(desc(bankEntries.bookingDate), desc(bankEntries.createdAt)),
      db.select().from(paymentAllocations).orderBy(desc(paymentAllocations.createdAt)),
      invoiceBalances(),
      db.select().from(installmentReceipts),
    ]);
    return Response.json({ entries, allocations, balances, receipts:receipts.filter(r=>r.bankEntryId&&!r.reversedAt) });
  } catch { return Response.json({ entries: [], allocations: [], balances: [], error: "Das Bankbuch konnte nicht geladen werden." }, { status: 500 }); }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const amountCents = Math.round(Number(body.amountCents));
    if (!text(body.bookingDate) || !Number.isInteger(amountCents) || amountCents === 0) return Response.json({ error: "Buchungsdatum und Betrag sind erforderlich." }, { status: 400 });
    const now = new Date().toISOString();
    const entry = { id: crypto.randomUUID(), bookingDate: text(body.bookingDate, 10), valueDate: text(body.valueDate, 10), amountCents, counterparty: text(body.counterparty, 120), purpose: text(body.purpose, 8000), iban: text(body.iban, 34), bankReference: text(body.bankReference, 80), invoiceId: null, importRunId: "", fingerprint: "", matchNote: "", status: amountCents < 0 ? "ausgang" : "offen", createdAt: now, updatedAt: now };
    await getDb().insert(bankEntries).values(entry);
    return Response.json({ entry }, { status: 201 });
  } catch { return Response.json({ error: "Der Bankumsatz konnte nicht gespeichert werden." }, { status: 500 }); }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json() as { id?: string; invoiceId?: string; agreementId?: string; amountCents?: number; action?: string };
    if (!body.id) return Response.json({ error: "Bankumsatz ist erforderlich." }, { status: 400 });
    const db = getDb();
    const protectedEntry = (await db.select({ datevStatus: bankEntries.datevStatus }).from(bankEntries).where(eq(bankEntries.id, body.id)).limit(1))[0];
    if (["vorbereitet", "übertragen"].includes(protectedEntry?.datevStatus || "")) return Response.json({ error: protectedEntry?.datevStatus === "vorbereitet" ? "Der Bankumsatz ist in einem vorbereiteten DATEV-Paket gesperrt. Verwirf zuerst das Paket." : "Der Bankumsatz wurde bereits an DATEV übergeben und kann nicht mehr verändert werden." }, { status: 409 });
    if (body.action === "unassign") {
      const receipts=await db.select().from(installmentReceipts).where(eq(installmentReceipts.bankEntryId,body.id));
      if(receipts.some(r=>!r.reversedAt))return Response.json({error:'Bitte den Zahlungsnachweis in der Ratenvereinbarung als Fehlzuordnung korrigieren.'},{status:409});
      const affected = await db.select().from(paymentAllocations).where(eq(paymentAllocations.bankEntryId, body.id));
      await db.delete(paymentAllocations).where(eq(paymentAllocations.bankEntryId, body.id));
      await db.update(bankEntries).set({ invoiceId: null, status: "offen", matchNote: "", updatedAt: new Date().toISOString() }).where(eq(bankEntries.id, body.id));
      for (const row of affected) await refreshInvoicePaymentState(row.invoiceId);
      return Response.json({ ok: true });
    }
    if (body.agreementId) {
      try{return Response.json(await assignBankInstallment(body.id,body.agreementId));}catch(e){return Response.json({error:(e as Error).message},{status:409});}
    }
    if (!body.invoiceId) return Response.json({ error: "Rechnung ist erforderlich." }, { status: 400 });
    const entry = (await db.select().from(bankEntries).where(eq(bankEntries.id, body.id)).limit(1))[0];
    const invoice = (await db.select().from(invoices).where(eq(invoices.id, body.invoiceId)).limit(1))[0];
    if (!entry || !invoice || entry.amountCents <= 0) return Response.json({ error: "Zahlung oder Rechnung ist nicht zuordnungsfähig." }, { status: 400 });
    const usedRows = await db.select({ value: sum(paymentAllocations.amountCents) }).from(paymentAllocations).where(eq(paymentAllocations.bankEntryId, entry.id));
    const alreadyUsed = await bankUsedCents(entry.id);
    const invoiceRows = await db.select({ value: sum(paymentAllocations.amountCents) }).from(paymentAllocations).where(eq(paymentAllocations.invoiceId, invoice.id));
    const invoicePaid = Number(invoiceRows[0]?.value || 0);
    const available = Math.max(0, entry.amountCents - alreadyUsed);
    const outstanding = Math.max(0, invoice.grossAmountCents - invoicePaid);
    const requested = Math.round(Number(body.amountCents || 0));
    const allocation = requested > 0 ? Math.min(requested, available, outstanding) : Math.min(available, outstanding);
    if (allocation <= 0) return Response.json({ error: "Für diese Zuordnung ist kein offener Betrag vorhanden." }, { status: 400 });
    await db.insert(paymentAllocations).values({ id: crypto.randomUUID(), bankEntryId: entry.id, invoiceId: invoice.id, amountCents: allocation, createdAt: new Date().toISOString() });
    const fullyUsed = alreadyUsed + allocation >= entry.amountCents;
    await db.update(bankEntries).set({ invoiceId: fullyUsed ? invoice.id : null, status: fullyUsed ? "zugeordnet" : "teilzugeordnet", matchNote: "Manuell zugeordnet", updatedAt: new Date().toISOString() }).where(eq(bankEntries.id, entry.id));
    await refreshInvoicePaymentState(invoice.id);
    return Response.json({ ok: true, allocationCents: allocation, remainderCents: available - allocation });
  } catch { return Response.json({ error: "Die Zuordnung konnte nicht gespeichert werden." }, { status: 500 }); }
}
