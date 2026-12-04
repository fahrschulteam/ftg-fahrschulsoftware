export type InvoiceLine = { description: string; quantity: number; unitPriceCents: number; taxRate: number };
export type DisplayInvoiceLine = InvoiceLine & { netCents: number; taxCents: number; grossCents: number };

// Merge only the same named service at the same net unit price and VAT rate.
// Tax is summed from the original positions so rounding and the booked invoice total stay unchanged.
export function groupInvoiceLines(lines: InvoiceLine[]): DisplayInvoiceLine[] {
  const grouped = new Map<string, DisplayInvoiceLine>();
  for (const line of lines) {
    const description = line.description.trim().replace(/\s+/g, ' ');
    const key = JSON.stringify([description.toLocaleLowerCase('de-DE'), line.unitPriceCents, line.taxRate]);
    const netCents = Math.round(line.quantity * line.unitPriceCents);
    const taxCents = Number.isInteger(line.unitPriceCents)
      ? Math.round(line.quantity * line.unitPriceCents * line.taxRate / 100)
      : Math.round(line.quantity * line.unitPriceCents * (1 + line.taxRate / 100)) - netCents;
    const existing = grouped.get(key);
    if (existing) {
      existing.quantity += line.quantity;
      existing.netCents += netCents;
      existing.taxCents += taxCents;
      existing.grossCents += netCents + taxCents;
    } else grouped.set(key, { description, quantity: line.quantity, unitPriceCents: line.unitPriceCents, taxRate: line.taxRate, netCents, taxCents, grossCents: netCents + taxCents });
  }
  return [...grouped.values()];
}
