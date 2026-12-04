import { legacyProfile } from "./price-display";
/** Browser-safe price selection for new contract drafts; never historical contract prices. */
export type ContractPrice = { id: string; profile: string; category: string; description: string; grossAmountCents: number; taxRate: number; active: boolean; effectiveFrom: string; sortOrder: number };
export function contractProfile(licenseClass: string) {
  return ({ A: "A2 / A", A2: "A2 / A", B197: "B", B78: "B", BF17: "B" } as Record<string, string>)[licenseClass] ?? licenseClass;
}
export function contractClasses(value: unknown, fallback: string): string[] {
  const classes = Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && !!v.trim()).map(v => v.trim()) : [];
  return [...new Set(classes.length ? classes : [fallback])];
}
export function contractPrices(prices: ContractPrice[], licenseClass: string, date: string) {
  const candidates = prices.filter(p => (p.profile === licenseClass || p.profile === legacyProfile(licenseClass)) && (!p.effectiveFrom || p.effectiveFrom <= date) && Number.isSafeInteger(p.grossAmountCents) && p.grossAmountCents >= 0)
    .sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom)||Number(b.profile===licenseClass)-Number(a.profile===licenseClass));
  const seen=new Set<string>();return candidates.filter(p=>!seen.has(p.category)&&!!seen.add(p.category)).filter(p=>p.active).sort((a,b)=>a.sortOrder-b.sortOrder);
}
export const contractCoreCosts = [
  { key: "grundbetrag", title: "Grundbetrag einschließlich theoretischem Unterricht", unit: "einmal je vereinbarter Klasse" },
  { key: "uebungsfahrt", title: "Praktischer Unterricht / Übungsfahrt", unit: "je 45 Minuten" },
  { key: "ueberland", title: "Überlandfahrt", unit: "je 45 Minuten" },
  { key: "autobahn", title: "Autobahnfahrt", unit: "je 45 Minuten" },
  { key: "dunkelheit", title: "Fahrt bei Dämmerung / Dunkelheit", unit: "je 45 Minuten" },
  { key: "theoriepruefung", title: "Vorstellung zur Theorieprüfung", unit: "je tatsächlicher Vorstellung" },
  { key: "praxispruefung", title: "Vorstellung zur praktischen Prüfung einschließlich Prüfungsfahrt", unit: "je tatsächlicher Vorstellung" },
  { key: "lernmaterial", title: "Lernmaterial / Lern-App (genauen Umfang eintragen)", unit: "je vereinbartem Paket" },
  { key: "antrag", title: "Bearbeitung Fahrerlaubnisantrag durch die Fahrschule", unit: "je beauftragtem Antrag" },
  { key: "unfallversicherung", title: "Fahrschüler-Unfallversicherung (freiwillig, nur bei Beauftragung)", unit: "je vereinbartem Abschluss" },
] as const;
