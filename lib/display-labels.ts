const labels:Record<string,string>={
 theorie_grundstoff:'Theorie · Grundstoff',theorie_zusatzstoff:'Theorie · Zusatzstoff',grundstoff:'Grundstoff',spezialstoff:'Zusatzstoff',
 uebungsfahrt:'Übungsfahrt',grundfahraufgabe:'Grundfahraufgaben',ueberland:'Überlandfahrt',autobahn:'Autobahnfahrt',dunkelheit:'Nachtfahrt',
 unterweisung:'Unterweisung',pruefungsfahrt:'Prüfungsfahrt',testfahrt:'Testfahrt',perfektionsfahrt:'Perfektionsfahrt',b197_schaltung:'B197 · Schaltstunde',b197_test:'B197 · Kompetenzfeststellung',
 pruefung_theorie:'Theorieprüfung',pruefung_praxis:'Praktische Prüfung',theoriepruefung:'Vorstellung zur Theorieprüfung',praxispruefung:'Vorstellung zur praktischen Prüfung',
 fahrstunde:'Fahrstunde',theorie:'Theorieunterricht',notiz:'Notiz',gruppenfahrt:'Gruppenfahrt',kurs:'Kurs',gemeinsam:'Klassenübergreifend',
 grundbetrag:'Grundbetrag',lernmaterial:'Lernmaterial',antrag:'Antragsverfahren',unfallversicherung:'Fahrschüler-Unfallversicherung',ausfall:'Ausfallentschädigung',
 aktiv:'Aktiv',inaktiv:'Inaktiv',archiviert:'Archiviert',geplant:'Geplant',bestätigt:'Bestätigt',durchgeführt:'Durchgeführt',abgesagt:'Abgesagt',versäumt:'Versäumt',nicht_erschienen:'Nicht erschienen',
 offen:'Offen',bezahlt:'Bezahlt',teilbezahlt:'Teilweise bezahlt',entwurf:'Entwurf',storniert:'Storniert',in_rechnung_gestellt:'In Rechnung gestellt',überfällig:'Überfällig',ueberfaellig:'Überfällig',
 bestanden:'Bestanden',nicht_bestanden:'Nicht bestanden',ausstehend:'Ausstehend',zur_unterschrift:'Zur Unterschrift',unterzeichnet:'Unterzeichnet',
 selbstzahler:'Selbstzahler',einzelabrechnung:'Einzelabrechnung',ratenzahlung:'Ratenzahlung',urlaub:'Urlaub',krankheit:'Krankheit',fortbildung:'Fortbildung',buero:'Bürotätigkeit',fahrzeugpflege:'Fahrzeugpflege',vor_nachbereitung:'Vor- und Nachbereitung',sonstiges:'Sonstige Tätigkeiten'
};
export function displayName(value:string):string {
 if(labels[value])return labels[value];
 // Technische Leistungsschlüssel lesbar machen, z. B. „B197:grundbetrag“ → „Grundbetrag · Klasse B197“
 const compound=value.match(/^([^:]+):(.+)$/);
 if(compound){const [,scope,key]=compound;const name=displayName(key);return scope==='gemeinsam'?name:`${name} · Klasse ${scope}`;}
 if(/^aufnahme_[0-9a-f]{16,}$/i.test(value))return ''; // Freie Aufnahmeleistung: Bezeichnung steht bereits in der Beschreibung
 if(/^azav_/i.test(value))return 'AZAV-Maßnahme';
 return labels[value] || value.replaceAll('_',' ').replace(/^./,letter=>letter.toLocaleUpperCase('de-DE'));
}
// Free-text descriptions stay intact; only exact technical keys are translated.
export function descriptionName(value:string):string {return labels[value] || value;}
