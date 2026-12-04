export function requestBalance(
  bills: Array<{ id: string; status: string; grossAmountCents: number }>,
  payments: Array<{ invoiceId: string; amountCents: number }>,
  services: Array<{ status: string; quantity: number; unitPriceCents: number; taxRate: number }>,
  unallocatedCreditCents = 0,
) {
  const invoicedCents = bills.filter((bill) => !["storniert", "entwurf"].includes(bill.status)).reduce((sum, bill) => {
    const paid = payments.filter((payment) => payment.invoiceId === bill.id).reduce((total, payment) => total + payment.amountCents, 0);
    return sum + bill.grossAmountCents - (bill.status === "bezahlt" && paid === 0 ? bill.grossAmountCents : paid);
  }, 0);
  const draftCents = bills.filter((bill) => bill.status === "entwurf").reduce((sum, bill) => sum + bill.grossAmountCents, 0);
  const unbilledCents = services.filter((entry) => entry.status === "offen").reduce((sum, entry) => sum + Math.round(entry.quantity * entry.unitPriceCents * (1 + entry.taxRate / 100)), 0);
  return { invoicedCents, draftCents, unbilledCents, balanceCents: invoicedCents + draftCents + unbilledCents - unallocatedCreditCents };
}
