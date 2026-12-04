import {allocateRates,berlinToday} from './installment-dates';
import {installmentPaidTotal} from './installment-control';
import { and, eq, inArray, sum } from "drizzle-orm";
import { getDb } from "../db";
import { installmentAgreementInvoices, installmentAgreements, installmentSchedule, invoices, paymentAllocations, serviceEntries } from "../db/schema";

export async function invoicePaidCents(invoiceId: string) {
  const rows = await getDb().select({ value: sum(paymentAllocations.amountCents) }).from(paymentAllocations).where(eq(paymentAllocations.invoiceId, invoiceId));
  return Number(rows[0]?.value || 0);
}

export async function refreshInvoicePaymentState(invoiceId: string) {
  const db = getDb();
  const invoice = (await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1))[0];
  if (!invoice || invoice.status === "storniert" || invoice.status === "entwurf") return;
  const paid = await invoicePaidCents(invoiceId);
  const now = new Date().toISOString();
  const status = paid >= invoice.grossAmountCents ? "bezahlt" : paid > 0 ? "teilbezahlt" : "offen";
  await db.update(invoices).set({ status, paidAt: status === "bezahlt" ? now : "", updatedAt: now }).where(eq(invoices.id, invoiceId));
  if (status === "bezahlt") await db.update(serviceEntries).set({ status: "bezahlt", updatedAt: now }).where(eq(serviceEntries.invoiceId, invoiceId));
  if (status !== "bezahlt") await db.update(serviceEntries).set({ status: "in_rechnung_gestellt", updatedAt: now }).where(and(eq(serviceEntries.invoiceId, invoiceId), eq(serviceEntries.status, "bezahlt")));
  await refreshInstallmentState(invoiceId, paid);
}

export async function refreshInstallmentState(invoiceId: string, paidCents?: number) {
  const db = getDb();
  const [direct, linked] = await Promise.all([
    db.select({ id: installmentAgreements.id }).from(installmentAgreements).where(eq(installmentAgreements.invoiceId, invoiceId)),
    db.select({ id: installmentAgreementInvoices.agreementId }).from(installmentAgreementInvoices).where(eq(installmentAgreementInvoices.invoiceId, invoiceId)),
  ]);
  const agreementIds = Array.from(new Set([...direct.map((row) => row.id), ...linked.map((row) => row.id)]));
  for (const agreementId of agreementIds) await refreshInstallmentAgreementState(agreementId, direct.some((row) => row.id === agreementId) && !linked.some((row) => row.id === agreementId) ? paidCents : undefined);
}

export async function refreshInstallmentAgreementState(agreementId: string, legacyPaidCents?: number) {
  const db = getDb();
  const agreement = (await db.select().from(installmentAgreements).where(eq(installmentAgreements.id, agreementId)).limit(1))[0];
  if (!agreement) return;
  const paid = agreement.basis === 'vorauszahlung' || legacyPaidCents === undefined ? await installmentPaidTotal(agreement) : legacyPaidCents;
  const now = new Date().toISOString();
  const rows = await db.select().from(installmentSchedule).where(eq(installmentSchedule.agreementId, agreement.id));
  for (const row of allocateRates(rows,paid,berlinToday())) {
    await db.update(installmentSchedule).set({ paidCents: row.paidCents, status:row.status, updatedAt: now }).where(eq(installmentSchedule.id,row.id));
  }
  const agreementStatus = paid >= agreement.totalCents ? "bezahlt" : agreement.status === "pausiert" ? "pausiert" : agreement.status === "beendet" ? "beendet" : "aktiv";
  await db.update(installmentAgreements).set({ status: agreementStatus, updatedAt: now }).where(eq(installmentAgreements.id, agreement.id));
}

export function addMonthsClamped(isoDate: string, months: number, preferredDay: number) {
  const [year, month] = isoDate.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(Math.max(1, preferredDay), lastDay));
  return target.toISOString().slice(0, 10);
}
