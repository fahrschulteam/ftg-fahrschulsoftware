// Bedingungen zur Ratenzahlung in der Online-Anmeldung (Einstellungen → Online-Anmeldung)
export type InstallmentTerms = { enabled: boolean; minRateEur: number };
export const defaultInstallmentTerms: InstallmentTerms = { enabled: true, minRateEur: 300 };
export const INSTALLMENT_TERMS_KEY = "registration_installment_terms";
export function normalizeInstallmentTerms(input: unknown): InstallmentTerms {
  const value = input && typeof input === "object" ? input as Partial<InstallmentTerms> : {};
  const min = Number(value.minRateEur);
  return { enabled: value.enabled !== false, minRateEur: Number.isFinite(min) && min >= 0 ? Math.min(5000, Math.round(min)) : defaultInstallmentTerms.minRateEur };
}
export const installmentTermsText = (t: InstallmentTerms) => [
  "Die Raten werden im Voraus gezahlt. Ausbildungsleistungen erbringen wir im Rahmen der bereits gezahlten Beträge.",
  ...(t.minRateEur > 0 ? [`Die monatliche Rate beträgt mindestens ${t.minRateEur.toLocaleString("de-DE")} €.`] : []),
  "Bleiben Raten aus, kann die Ausbildung ruhen, bis der Rückstand ausgeglichen ist.",
  "Die Ratenzahlung ist zinslos – es fallen keine Zinsen oder Ratengebühren an.",
];
export const parseEuro = (value: unknown) => { const n = Number(String(value ?? "").replace(/\s|€/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return Number.isFinite(n) ? n : NaN; };
