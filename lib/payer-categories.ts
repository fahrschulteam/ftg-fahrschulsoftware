export const payerCategories = ["selbstzahler", "Ratenzahler", "Eltern/Familie", "Arbeitgeber", "Agentur für Arbeit", "Jobcenter", "Rentenversicherung", "Berufsgenossenschaft", "sonstiger Kostenträger"] as const;

const normalized = (value: unknown) => String(value || "").trim().toLocaleLowerCase("de-DE");
export function isInstallmentPayer(data: Record<string, unknown>) {
  return normalized(data.payerType) === "ratenzahler" || ["ratenzahlung", "raten", "ratenzahler"].includes(normalized(data.paymentModel));
}
export function payerCategory(value: unknown): string {
  const name = normalized(value);
  if (!name || ["selbstzahler", "privat"].includes(name)) return "selbstzahler";
  if (name.includes("eltern") || name.includes("familie") || name.includes("angehörige")) return "Eltern/Familie";
  return payerCategories.find(category => normalized(category) === name) ?? "sonstiger Kostenträger";
}
export function invoiceRunPayerCategory(data: Record<string, unknown>) {
  return isInstallmentPayer(data) ? "Ratenzahler" : payerCategory(data.payerType);
}
export function hasExternalPayer(value: unknown) {
  return !["selbstzahler", "Ratenzahler"].includes(payerCategory(value));
}
