export type TuevClassFeeRow = {
  licenseClass: string;
  theoryCents?: number;
  practiceCents?: number;
  repeatDriveCents?: number;
  repeatInspectionCents?: number;
  repeatCouplingCents?: number;
};

export type TuevFee = {
  id: string;
  licenseClass: string;
  category: string;
  description: string;
  grossAmountCents: number;
};

export const tuevFeeSource = "TÜV Gebührenliste 2024";
export const tuevFeeEffectiveFrom = "2024-01-31";

export const tuevClassFeeRows: TuevClassFeeRow[] = [
  { licenseClass: "AM", theoryCents: 2499, practiceCents: 12983, repeatDriveCents: 12983 },
  { licenseClass: "A1", theoryCents: 2499, practiceCents: 16267, repeatDriveCents: 16267 },
  { licenseClass: "A2", theoryCents: 2499, practiceCents: 16267, repeatDriveCents: 16267 },
  { licenseClass: "A2 (Stufenregelung)", practiceCents: 14113, repeatDriveCents: 14113 },
  { licenseClass: "A", theoryCents: 2499, practiceCents: 16267, repeatDriveCents: 16267 },
  { licenseClass: "A (Stufenregelung)", practiceCents: 14113, repeatDriveCents: 14113 },
  { licenseClass: "B", theoryCents: 2499, practiceCents: 12983, repeatDriveCents: 12983 },
  { licenseClass: "BE", practiceCents: 12983, repeatDriveCents: 10674, repeatCouplingCents: 2309 },
  { licenseClass: "C", theoryCents: 2499, practiceCents: 19576, repeatDriveCents: 17267, repeatInspectionCents: 2309 },
  { licenseClass: "CE", theoryCents: 2499, practiceCents: 19576, repeatDriveCents: 17267, repeatCouplingCents: 2309 },
  { licenseClass: "C1", theoryCents: 2499, practiceCents: 19576, repeatDriveCents: 17267, repeatInspectionCents: 2309 },
  { licenseClass: "C1E", practiceCents: 19576, repeatDriveCents: 17267, repeatCouplingCents: 2309 },
  { licenseClass: "D", theoryCents: 2499, practiceCents: 19576, repeatDriveCents: 16125, repeatInspectionCents: 3451 },
  { licenseClass: "DE", practiceCents: 18648, repeatDriveCents: 16339, repeatCouplingCents: 2309 },
  { licenseClass: "D1", theoryCents: 2499, practiceCents: 19576, repeatDriveCents: 16125, repeatInspectionCents: 3451 },
  { licenseClass: "D1E", practiceCents: 18648, repeatDriveCents: 16339, repeatCouplingCents: 2309 },
  { licenseClass: "T", theoryCents: 2499, practiceCents: 16268, repeatDriveCents: 11650, repeatInspectionCents: 2309, repeatCouplingCents: 2309 },
  { licenseClass: "L", theoryCents: 2499 },
  { licenseClass: "MOFA", theoryCents: 1726 },
];

export const tuevAdditionalFees: TuevFee[] = [
  { id: "tuev-audio-gebaerden", licenseClass: "Allgemein", category: "zusatz", description: "Einzelprüfung in Deutsch mit Audiounterstützung / Gebärdendolmetscher (ohne Dolmetschergebühr)", grossAmountCents: 14375 },
  { id: "tuev-weitere-klasse", licenseClass: "Allgemein", category: "zusatz", description: "Je weitere Fahrerlaubnisklasse in einem Termin", grossAmountCents: 3594 },
  { id: "tuev-eignung-umfangreich", licenseClass: "Allgemein", category: "zusatz", description: "Eignungsgutachten gemäß § 11 FeV: umfangreiche Fahrprobe", grossAmountCents: 21325 },
  { id: "tuev-eignung-einfach", licenseClass: "Allgemein", category: "zusatz", description: "Eignungsgutachten gemäß § 11 FeV: einfache Fahrprobe", grossAmountCents: 10651 },
  { id: "tuev-mofa-bescheinigung", licenseClass: "Allgemein", category: "zusatz", description: "Ausstellung einer MOFA-Prüfbescheinigung", grossAmountCents: 928 },
  { id: "tuev-mofa-ersatz", licenseClass: "Allgemein", category: "zusatz", description: "Ausstellung einer MOFA-Ersatzbescheinigung", grossAmountCents: 3439 },
  { id: "tuev-zusatzzeit", licenseClass: "Allgemein", category: "zusatz", description: "Zusätzliche Prüftätigkeit je angefangene 15 Minuten", grossAmountCents: 3594 },
  { id: "tuev-automatik-a", licenseClass: "Allgemein", category: "zusatz", description: "Aufhebung Automatikbeschränkung Klassen A1, A2 und A", grossAmountCents: 13947 },
  { id: "tuev-automatik-b", licenseClass: "Allgemein", category: "zusatz", description: "Aufhebung Automatikbeschränkung Klassen B und BE", grossAmountCents: 10627 },
  { id: "tuev-automatik-cd", licenseClass: "Allgemein", category: "zusatz", description: "Aufhebung Automatikbeschränkung Klassen C, CE, C1, C1E, D und D1", grossAmountCents: 17279 },
  { id: "tuev-automatik-de", licenseClass: "Allgemein", category: "zusatz", description: "Aufhebung Automatikbeschränkung Klassen DE und D1E", grossAmountCents: 16315 },
];

export function tuevFeesForClass(licenseClass: string): TuevFee[] {
  const row = tuevClassFeeRows.find((entry) => entry.licenseClass === licenseClass);
  if (!row) return [];
  const fees: TuevFee[] = [];
  const add = (category: string, description: string, grossAmountCents?: number) => {
    if (grossAmountCents === undefined) return;
    fees.push({ id: `tuev-${licenseClass}-${category}`.toLocaleLowerCase("de-DE").replace(/[^a-z0-9]+/g, "-"), licenseClass, category, description, grossAmountCents });
  };
  add("theorie", "Theoretische Prüfung am PC", row.theoryCents);
  add("praxis", "Praktische Prüfung", row.practiceCents);
  add("wiederholung-pruefungsfahrt", "Wiederholung: Prüfungsfahrt mit Grundfahraufgaben", row.repeatDriveCents);
  add("wiederholung-abfahrtkontrolle", "Wiederholung: Abfahrtkontrolle / Handfertigkeiten", row.repeatInspectionCents);
  add("wiederholung-verbinden-trennen", "Wiederholung: Verbinden und Trennen von Fahrzeugen", row.repeatCouplingCents);
  return fees;
}

export function tuevFeeById(id: string) {
  return [...tuevClassFeeRows.flatMap((row) => tuevFeesForClass(row.licenseClass)), ...tuevAdditionalFees].find((fee) => fee.id === id);
}
