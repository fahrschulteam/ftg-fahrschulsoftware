export type InvoiceLine = { description: string; quantity: number; unitPriceCents: number; taxRate: number };
export type DisplayInvoiceLine = InvoiceLine & { netCents: number; taxCents: number; grossCents: number };

// Feste Reihenfolge auf Rechnungen (Wunsch Fahrschulteam). Alles andere folgt danach in der bisherigen Reihenfolge.
const ORDER: RegExp[] = [
  /^grundbetrag/,                       // Grundbetrag (auch „Grundbetrag Motorradaufstieg“)
  /unfallversicherung/,                 // Fahrschüler-Unfallversicherung
  /(ausnahmegenehmigung|antrag).*bf ?17|bf ?17.*antrag/, // Antrag BF 17
  /begleiter.*bf ?17|bf ?17.*begleiter/,                 // Begleiter BF 17
  /^(lernmaterial|lehrmaterial)/,       // Lehrmaterial
  /^übungsfahrt/,
  /^überlandfahrt/,
  /^autobahnfahrt/,
  /^nachtfahrt/,
  /vorstellung (zur )?theorieprüfung/,
  /vorstellung (zur )?praktische[n]? prüfung/,
];
export function invoiceLineRank(description: string): number {
  const d = description.trim().toLocaleLowerCase('de-DE');
  const i = ORDER.findIndex((re) => re.test(d));
  return i < 0 ? ORDER.length : i;
}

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
  // Stabil sortieren: gleiche Rangstufe behält die ursprüngliche Reihenfolge.
  return [...grouped.values()].map((line, index) => ({ line, index, rank: invoiceLineRank(line.description) })).sort((a, b) => a.rank - b.rank || a.index - b.index).map((x) => x.line);
}
