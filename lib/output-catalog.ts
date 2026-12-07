export type OutputKind = "ausdruck" | "auswertung";

export type OutputCatalogItem = {
  id: string;
  title: string;
  description: string;
  group: string;
  kind: OutputKind;
};

export const outputCatalog: OutputCatalogItem[] = [
  { id: "report-registrations", title: "Anmeldungen", description: "Zeitraum, Fahrerlaubnisklasse und Standort", group: "Schüler & Ausbildung", kind: "auswertung" },
  { id: "report-birthdays", title: "Geburtstagsliste", description: "Geburtstage im gewählten Zeitraum", group: "Schüler & Ausbildung", kind: "auswertung" },
  { id: "report-addresses", title: "Adressenliste", description: "Anschriften und Kontaktdaten", group: "Schüler & Ausbildung", kind: "auswertung" },
  { id: "report-training", title: "Ausbildungsstände", description: "Stunden und Mindestumfang", group: "Schüler & Ausbildung", kind: "auswertung" },
  { id: "report-delivery", title: "Zustellungsarten", description: "Versandwünsche und Empfänger", group: "Schüler & Ausbildung", kind: "auswertung" },
  { id: "report-doubleclass", title: "Doppelklassen", description: "Zweite Klasse noch nicht begonnen", group: "Schüler & Ausbildung", kind: "auswertung" },
  { id: "report-open-invoices", title: "Offene Rechnungen", description: "Restbeträge einschließlich Teilzahlungen", group: "Finanzen", kind: "auswertung" },
  { id: "report-overdue", title: "Überfällige Rechnungen", description: "Fälligkeit und Tage im Verzug", group: "Finanzen", kind: "auswertung" },
  { id: "report-balances", title: "Saldenliste", description: "Forderungen, offene Leistungen und Guthaben", group: "Finanzen", kind: "auswertung" },
  { id: "report-minimum", title: "Saldenliste mit Mindestsaldo", description: "Forderungen ab einem frei wählbaren Betrag", group: "Finanzen", kind: "auswertung" },
  { id: "report-services", title: "Saldenliste nach Leistungen", description: "Offene Leistungen mit Einzelpositionen", group: "Finanzen", kind: "auswertung" },
  { id: "report-debtors", title: "Debitorenliste", description: "Debitorennummern und Rechnungsanschriften", group: "Finanzen", kind: "auswertung" },
  { id: "report-payers", title: "Externe Kostenträger", description: "Abweichende Rechnungsempfänger", group: "Finanzen", kind: "auswertung" },
  { id: "report-hours", title: "Stundenaufstellung", description: "Unterrichts- und Fahrstunden je Fahrlehrer", group: "Fahrlehrer", kind: "auswertung" },
  { id: "report-revenue", title: "Fahrlehrerumsätze", description: "Umsätze je Fahrlehrer", group: "Fahrlehrer", kind: "auswertung" },
  { id: "report-details", title: "Umsätze detailliert", description: "Leistungspositionen und Beträge", group: "Fahrlehrer", kind: "auswertung" },
  { id: "report-exams", title: "Prüfungsquote", description: "Ergebnisse und Erfolgsquoten", group: "Fahrlehrer", kind: "auswertung" },
  { id: "report-work", title: "Arbeitszeitanalyse", description: "Fahrstunden, Tätigkeiten und Arbeitszeiten", group: "Fahrlehrer", kind: "auswertung" },
  { id: "leistungen", title: "Leistungs- und Zahlungsübersicht", description: "Leistungen, Zahlungen und Saldo eines Schülers", group: "Schülerausdrucke", kind: "ausdruck" },
  { id: "theorie", title: "Theoretische Unterrichte", description: "Themen, Einheiten und Dozenten", group: "Schülerausdrucke", kind: "ausdruck" },
  { id: "praxis", title: "Praktische Ausbildung", description: "Fahrten, Dauer, Fahrlehrer und Fahrzeug", group: "Schülerausdrucke", kind: "ausdruck" },
  { id: "ausbildungsnachweis", title: "Ausbildungsnachweis", description: "Gesetzlicher Ausbildungsnachweis", group: "Schülerausdrucke", kind: "ausdruck" },
  { id: "ausbildungsvertrag", title: "Ausbildungsvertrag mit AGB", description: "Vertrag und vereinbarte Preise", group: "Verträge", kind: "ausdruck" },
  { id: "kostenuebernahme", title: "Kostenübernahmeerklärung", description: "Erklärung für Arbeitgeber oder Kostenträger", group: "Verträge", kind: "ausdruck" },
  { id: "ratenzahlung", title: "Ratenzahlungsvereinbarung", description: "Zahlungsplan und Fälligkeiten", group: "Verträge", kind: "ausdruck" },
  { id: "kooperation-anzeige", title: "Anzeige Fahrschulkooperation", description: "Ausfüllbares PDF für die zuständige Behörde", group: "Kooperationen", kind: "ausdruck" },
  { id: "kooperation-vertrag", title: "Kooperationsvertrag", description: "Ausfüllbares PDF zwischen zwei Fahrschulen", group: "Kooperationen", kind: "ausdruck" },
  { id: "tuev-einwilligung", title: "TÜV-Einwilligung", description: "Freiwillige Einwilligung zum Datenabruf", group: "Verträge", kind: "ausdruck" },
  { id: "fahrerlaubnisantrag-emsland", title: "Fahrerlaubnisantrag Landkreis Emsland", description: "Vorausfüllbare Originalvorlage", group: "Behördenformulare", kind: "ausdruck" },
  { id: "fahrerlaubnisantrag-grafschaft", title: "Fahrerlaubnisantrag Grafschaft Bentheim", description: "Vorausfüllbarer Antrag", group: "Behördenformulare", kind: "ausdruck" },
  { id: "fahrerlaubnisantrag-stadt-os", title: "Fahrerlaubnisantrag Stadt Osnabrück", description: "Vorausfüllbare Behördenvorlage", group: "Behördenformulare", kind: "ausdruck" },
  { id: "fahrerlaubnisantrag-lk-os", title: "Fahrerlaubnisantrag Landkreis Osnabrück", description: "Vorausfüllbare Behördenvorlage, Stand 01.01.2025", group: "Behördenformulare", kind: "ausdruck" },
  { id: "fahrerlaubnisantrag-steinfurt", title: "Fahrerlaubnisantrag Kreis Steinfurt", description: "Vorausfüllbare Behördenvorlage", group: "Behördenformulare", kind: "ausdruck" },
  { id: "bf17-anlage-1", title: "BF17 · Anlage 1", description: "Antrag und gesetzliche Vertretung", group: "Behördenformulare", kind: "ausdruck" },
  { id: "bf17-anlage-2", title: "BF17 · Begleitpersonen", description: "Eine Anlage je Begleitperson", group: "Behördenformulare", kind: "ausdruck" },
  { id: "bf17-anlage-3", title: "BF17 · Anlage 3", description: "Ergänzende Angaben", group: "Behördenformulare", kind: "ausdruck" },
  { id: "bf17-info", title: "BF17 · Informationsblatt", description: "Informationen zum Direktversand", group: "Behördenformulare", kind: "ausdruck" },
  { id: "entschuldigung", title: "Bescheinigung Arbeitgeber / Schule", description: "Prüfungs- oder Terminbescheinigung", group: "Weitere Ausdrucke", kind: "ausdruck" },
];

export const outputIds = new Set(outputCatalog.map((item) => item.id));
