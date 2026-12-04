export function contractStart(data: Record<string, unknown>): string {
  // A start date is not proof of the date on which a contract was signed.
  const value = data.contractSignedAt ?? data.contractDate;
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : '';
}

export function anniversary(start: string): string {
  const [year, month, day] = start.split('-').map(Number);
  const date = new Date(Date.UTC(year + 1, month - 1, day));
  return date.toISOString().slice(0, 10);
}

export function isPriceChangeEligible(data: Record<string, unknown>, today: string): boolean {
  const start = contractStart(data);
  return Boolean(start && anniversary(start) <= today);
}

export type AgreedPriceChange = { listDate: string; effectiveDate: string; agreedAt: string; recordedAt: string; source: string };
export function agreedPriceList(data: Record<string, unknown>, serviceDate: string): string {
  const changes = Array.isArray(data.agreedPriceChanges) ? data.agreedPriceChanges as AgreedPriceChange[] : [];
  return changes.filter(change => /^\d{4}-\d{2}-\d{2}$/.test(change.effectiveDate) && change.effectiveDate <= serviceDate)
    .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))[0]?.listDate ?? '';
}
