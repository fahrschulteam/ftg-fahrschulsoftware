export const basicTheoryLessons = [
  "1 · Persönliche Voraussetzungen",
  "2 · Risikofaktor Mensch",
  "3 · Rechtliche Rahmenbedingungen",
  "4 · Straßenverkehrssystem und seine Nutzung",
  "5 · Vorfahrt und Verkehrsregelungen",
  "6 · Verkehrszeichen, Verkehrseinrichtungen und Bahnübergänge",
  "7 · Andere Teilnehmer im Straßenverkehr",
  "8 · Geschwindigkeit, Abstand und umweltschonende Fahrweise",
  "9 · Fahrmanöver und Verkehrsbeobachtung",
  "10 · Ruhender Verkehr",
  "11 · Besondere Situationen und Folgen von Verstößen",
  "12 · Lebenslanges Lernen",
];

const motorcycleLessons = [
  "1 · Fahrer, Beifahrer und Fahrzeug",
  "2 · Besonderes Verhalten beim Motorradfahren",
  "3 · Besondere Schwierigkeiten und Gefahren",
  "4 · Fahrtechnik und Fahrphysik",
];

const carLessons = [
  "1 · Technik, Personen- und Güterbeförderung, Umwelt",
  "2 · Fahren mit Solokraftfahrzeugen und Zügen",
];

const truckLessons = [
  "1 · Persönliche Voraussetzungen und Arbeitsplatz",
  "2 · Besondere Vorschriften und Transport",
  "3 · Kraftstrang",
  "4 · Fahrwerk und elektrische Anlagen",
  "5 · Lkw-Bremsanlagen",
  "6 · Bremsen, Fahrzeuguntersuchungen und Geschwindigkeitsregler",
  "7 · Fahrphysik und Kräfte",
  "8 · Ausrüstung, Beförderung und Sicherheit",
  "9 · Ladungssicherung und Abfahrtkontrolle",
  "10 · Wirtschaftlichkeit und Streckenplanung",
];

const truckTrailerLessons = [
  "1 · Zusammenstellung von Zügen",
  "2 · Lastzugbremsen I",
  "3 · Lastzugbremsen II",
  "4 · Fahren mit Zügen",
];

const busLessons = [
  "1 · Voraussetzungen und Personenbeförderung",
  "2 · Rahmen, Fahrwerk und elektrische Anlagen",
  "3 · Fahrerplatz, Innenraum und Zugang",
  "4 · Kraftstrang",
  "5 · Bremsanlagen I",
  "6 · Bremsanlagen II",
  "7 · Bremsanlagen III",
  "8 · Bremsanlagen IV und Gelenkbus",
  "9 · Personenbeförderung und Dokumente",
  "10 · Betrieb von Kraftfahrunternehmen im Personenverkehr",
  "11 · Vorschriften für Kraftomnibusse",
  "12 · Fahrphysik und Spiegel",
  "13 · Fahren mit Kraftomnibussen und Gefahrenlehre I",
  "14 · Fahren mit Kraftomnibussen und Gefahrenlehre II",
  "15 · Wirtschaftliches und umweltschonendes Fahren",
  "16 · Pannen, Unfälle und schwierige Situationen",
  "17 · Sozialvorschriften und Arbeitsrecht",
  "18 · Sicherheitskontrollen",
];

const agricultureLLessons = [
  "1 · Verkehrsbeobachtung, Verkehrsverhalten und Zusammenstellen von Zügen",
  "2 · Technik und Sicherungseinrichtungen",
];

const agricultureTLessons = [
  "1 · Verkehrsbeobachtung, Verkehrsverhalten und Zusammenstellen von Zügen",
  "2 · Technik und Sicherungseinrichtungen",
  "3 · Fahren mit Zügen und Zusammenstellen von Zügen",
  "4 · Wirkung von Kräften beim Fahren",
  "5 · Bremsanlagen",
  "6 · Bremsanlagen des Anhängers",
];

export function lessonsForClass(licenseClass: string, kind: string) {
  if (kind === "theorie_grundstoff") return basicTheoryLessons;
  if (kind !== "theorie_zusatzstoff") return [];

  const normalized = licenseClass.toUpperCase().trim();
  if (["D", "DE", "KOM"].includes(normalized)) return busLessons;
  if (["D1", "D1E"].includes(normalized)) return busLessons.slice(0, 10);
  if (normalized === "CE") return truckTrailerLessons;
  if (["C", "C1E"].includes(normalized)) return truckLessons;
  if (normalized === "C1") return truckLessons.slice(0, 6);
  if (normalized === "AM") return motorcycleLessons.slice(0, 2);
  if (["A", "A1", "A2"].includes(normalized)) return motorcycleLessons;
  if (["B", "B197"].includes(normalized)) return carLessons;
  if (normalized === "L") return agricultureLLessons;
  if (normalized === "T") return agricultureTLessons;
  return [];
}
