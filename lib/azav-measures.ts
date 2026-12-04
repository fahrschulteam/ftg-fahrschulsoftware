export type AzavTransportType = "gueterverkehr" | "personenverkehr";

export type AzavMeasure = {
  id: string;
  transportType: AzavTransportType;
  classification: string;
  title: string;
  kind: "Maßnahme" | "Maßnahmebaustein";
  participants: number;
  instructionHours: number;
  practicalHours: number;
  totalCostCents: number;
  hourlyRateCents: number;
};

export const azavMeasures: AzavMeasure[] = [
  { id: "AZAV-FbW-10660-2185", transportType: "gueterverkehr", classification: "52122_TQ1", title: "Anschlussfähige Teilqualifikation Berufskraftfahrer TQ 1 – Güter befördern", kind: "Maßnahme", participants: 12, instructionHours: 720, practicalHours: 240, totalCostCents: 1586880, hourlyRateCents: 2204 },
  { id: "AZAV-FbW-10660-2186", transportType: "gueterverkehr", classification: "52122_TQ1", title: "Anschlussfähige Teilqualifikation Berufskraftfahrer TQ 1 Plus – Güter befördern inkl. 100 UE Deutschförderung", kind: "Maßnahme", participants: 12, instructionHours: 820, practicalHours: 240, totalCostCents: 1807280, hourlyRateCents: 2204 },
  { id: "AZAV-FbW-10660-2189.1", transportType: "gueterverkehr", classification: "52122_CuCE", title: "Erwerb der FS-Klasse C/CE in einem Ausbildungsgang", kind: "Maßnahmebaustein", participants: 12, instructionHours: 161, practicalHours: 0, totalCostCents: 599081, hourlyRateCents: 3721 },
  { id: "AZAV-FbW-10660-2189.2", transportType: "gueterverkehr", classification: "52122_bG", title: "Beschleunigte Grundqualifikation Güterverkehr", kind: "Maßnahmebaustein", participants: 12, instructionHours: 194, practicalHours: 0, totalCostCents: 247932, hourlyRateCents: 1278 },
  { id: "AZAV-FbW-10660-2189.3", transportType: "gueterverkehr", classification: "52122_Wb5", title: "Berufskraftfahrerweiterbildung LKW", kind: "Maßnahmebaustein", participants: 12, instructionHours: 50, practicalHours: 0, totalCostCents: 56300, hourlyRateCents: 1126 },
  { id: "AZAV-FbW-10660-2189.4", transportType: "gueterverkehr", classification: "52122_L", title: "Weiterbildung Ladungssicherung", kind: "Maßnahmebaustein", participants: 12, instructionHours: 16, practicalHours: 0, totalCostCents: 25904, hourlyRateCents: 1619 },
  { id: "AZAV-FbW-10660-2189.5", transportType: "gueterverkehr", classification: "52531", title: "Ausbildung Flurförderzeug (Gabelstapler)", kind: "Maßnahmebaustein", participants: 12, instructionHours: 24, practicalHours: 0, totalCostCents: 19896, hourlyRateCents: 829 },
  { id: "AZAV-FbW-10660-2189.6", transportType: "gueterverkehr", classification: "52532", title: "Ladekran", kind: "Maßnahmebaustein", participants: 12, instructionHours: 22, practicalHours: 0, totalCostCents: 35662, hourlyRateCents: 1621 },
  { id: "AZAV-FbW-10660-2189.7", transportType: "gueterverkehr", classification: "52122_ADR B", title: "Gefahrgutausbildung (GGVSEB) ADR Basis", kind: "Maßnahmebaustein", participants: 12, instructionHours: 24, practicalHours: 0, totalCostCents: 31896, hourlyRateCents: 1329 },
  { id: "AZAV-FbW-10660-2189.8", transportType: "gueterverkehr", classification: "52122_ADR_T", title: "Gefahrgutausbildung (GGVSEB) ADR Basis und Aufbau Tank", kind: "Maßnahmebaustein", participants: 12, instructionHours: 36, practicalHours: 0, totalCostCents: 54972, hourlyRateCents: 1527 },
  { id: "AZAV-FbW-10660-2189.9", transportType: "gueterverkehr", classification: "52112_BE", title: "Erwerb der FE-Klasse BE", kind: "Maßnahmebaustein", participants: 12, instructionHours: 20, practicalHours: 0, totalCostCents: 91600, hourlyRateCents: 4580 },
  { id: "AZAV-FbW-10660-2189.10", transportType: "gueterverkehr", classification: "52122_P", title: "Perfektionstraining LKW", kind: "Maßnahmebaustein", participants: 12, instructionHours: 51, practicalHours: 0, totalCostCents: 195840, hourlyRateCents: 3840 },
  { id: "AZAV-FbW-10660-2189.11", transportType: "gueterverkehr", classification: "522122_C1mB", title: "Erwerb der FE-Klasse C1", kind: "Maßnahmebaustein", participants: 12, instructionHours: 124, practicalHours: 0, totalCostCents: 347448, hourlyRateCents: 2802 },
  { id: "AZAV-FbW-10660-2189.12", transportType: "gueterverkehr", classification: "52122_C1uC1E", title: "Erwerb der FE-Klasse C1 und C1E", kind: "Maßnahmebaustein", participants: 12, instructionHours: 128, practicalHours: 0, totalCostCents: 430464, hourlyRateCents: 3363 },
  { id: "AZAV-FbW-10660-2187", transportType: "personenverkehr", classification: "52132_TQ3", title: "Anschlussfähige Teilqualifikation Berufskraftfahrer TQ 3 – Personen befördern", kind: "Maßnahme", participants: 12, instructionHours: 616, practicalHours: 240, totalCostCents: 1545544, hourlyRateCents: 2509 },
  { id: "AZAV-FbW-10660-2188", transportType: "personenverkehr", classification: "52132_TQ3", title: "Anschlussfähige Teilqualifikation Berufskraftfahrer TQ 3 Plus – Personen befördern inkl. 100 UE Deutschförderung", kind: "Maßnahme", participants: 12, instructionHours: 716, practicalHours: 240, totalCostCents: 1796444, hourlyRateCents: 2509 },
  { id: "AZAV-FbW-10660-2190.1", transportType: "personenverkehr", classification: "52132_DmC>2", title: "Erwerb der FE-Klasse D mit Vorbesitz C > 2 Jahre", kind: "Maßnahmebaustein", participants: 12, instructionHours: 108, practicalHours: 0, totalCostCents: 447336, hourlyRateCents: 4142 },
  { id: "AZAV-FbW-10660-2190.2", transportType: "personenverkehr", classification: "52132_DmC<2", title: "Erwerb der FE-Klasse D mit Vorbesitz C < 2 Jahre", kind: "Maßnahmebaustein", participants: 12, instructionHours: 156, practicalHours: 0, totalCostCents: 632112, hourlyRateCents: 4052 },
  { id: "AZAV-FbW-10660-2190.3", transportType: "personenverkehr", classification: "52132_DmB>2", title: "Erwerb der FE-Klasse D mit Vorbesitz B > 2 Jahre", kind: "Maßnahmebaustein", participants: 12, instructionHours: 210, practicalHours: 0, totalCostCents: 812070, hourlyRateCents: 3867 },
  { id: "AZAV-FbW-10660-2190.4", transportType: "personenverkehr", classification: "52132_DmB<2", title: "Erwerb der FE-Klasse D mit Vorbesitz B < 2 Jahre", kind: "Maßnahmebaustein", participants: 12, instructionHours: 278, practicalHours: 0, totalCostCents: 1019704, hourlyRateCents: 3668 },
  { id: "AZAV-FbW-10660-2190.5", transportType: "personenverkehr", classification: "52132_DE", title: "Erwerb der FE-Klasse DE, Vorbesitz Klasse D", kind: "Maßnahmebaustein", participants: 12, instructionHours: 36, practicalHours: 0, totalCostCents: 224136, hourlyRateCents: 6226 },
  { id: "AZAV-FbW-10660-2190.6", transportType: "personenverkehr", classification: "52132_bG", title: "Beschleunigte Grundqualifikation Personenverkehr", kind: "Maßnahmebaustein", participants: 12, instructionHours: 194, practicalHours: 0, totalCostCents: 247932, hourlyRateCents: 1278 },
  { id: "AZAV-FbW-10660-2190.7", transportType: "personenverkehr", classification: "52132_bGU", title: "Beschleunigte Grundqualifikation Umsteiger LKW-Bus", kind: "Maßnahmebaustein", participants: 12, instructionHours: 50, practicalHours: 0, totalCostCents: 113950, hourlyRateCents: 2279 },
  { id: "AZAV-FbW-10660-2190.8", transportType: "personenverkehr", classification: "52132_Wb5", title: "Berufskraftfahrerweiterbildung gem. BKrFQG (insgesamt 5 Module Bus, 35 Zeitstunden)", kind: "Maßnahmebaustein", participants: 12, instructionHours: 50, practicalHours: 0, totalCostCents: 55650, hourlyRateCents: 1113 },
  { id: "AZAV-FbW-10660-2190.9", transportType: "personenverkehr", classification: "52132_L", title: "Weiterbildung Ladungssicherung", kind: "Maßnahmebaustein", participants: 12, instructionHours: 16, practicalHours: 0, totalCostCents: 25904, hourlyRateCents: 1619 },
  { id: "AZAV-FbW-10660-2190.10", transportType: "personenverkehr", classification: "52132_P", title: "Perfektionstraining Bus", kind: "Maßnahmebaustein", participants: 12, instructionHours: 42, practicalHours: 0, totalCostCents: 161280, hourlyRateCents: 3840 },
];

export function azavMeasureById(id: unknown) {
  return typeof id === "string" ? azavMeasures.find((measure) => measure.id === id) : undefined;
}
