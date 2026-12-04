import PrintDate from "./print-date";
import type { ReactNode } from "react";

type ConsentStudent = { studentNo:string;firstName:string;lastName:string;birthDate:string;licenseClass:string;data:Record<string,unknown> };
const fields = [
  ["Vor- und Nachname", "Identifikation des Fahrschülers"],
  ["Fahrschüler-Identifikationsnummer", "Interne Zuordnung"],
  ["Bereits vorhandene Fahrerlaubnisklassen", "Zum Beispiel Klasse B"],
  ["Geburtsdatum", "Identifikation des Fahrschülers"],
  ["Auflagen und Beschränkungen", "Zum Beispiel benötigte Sehhilfe"],
  ["Antragsdatum", "Eingang des Prüfantrags beim Straßenverkehrsamt"],
  ["Beantragte Fahrerlaubnisklasse", "Zum Beispiel Klasse B"],
  ["Rechtsgrundlage der Fahrerlaubnis", "Zum Beispiel Umschreibung einer ausländischen Fahrerlaubnis"],
  ["Bemerkungen zum Prüfantrag", "Zum Beispiel Prüfung auf einem Automatikfahrzeug"],
  ["Prüfort, Prüfungsart und Prüfungssprache", "Ort, theoretische / praktische Prüfung und gewählte Sprache"],
  ["Frühere Prüfungen und deren Datum", "Andere Fahrerlaubnisklassen und Wiederholungsprüfungen"],
  ["Prüfungsergebnisse", "Bestanden / nicht bestanden, Theorie-Fehlerpunkte, ggf. Grund des Nichtbestehens"],
  ["Zahlungsstand", "Prüfgebühr, Rechnungsnummer, bezahlt: ja / nein"],
];
export function TuevConsentBody({student}:{student:ConsentStudent}) {

  return <div className="tuev-consent">
    <div className="tuev-identity"><div><span>Fahrschüler/in</span><strong>{student.firstName} {student.lastName}</strong></div><div><span>Fahrschüler-Nr.</span><strong>{student.studentNo}</strong></div><div><span>Geburtsdatum</span><strong>{student.birthDate ? new Date(student.birthDate.slice(0,10)+"T12:00:00").toLocaleDateString("de-DE") : "—"}</strong></div></div>
    <p>Für die Fahrausbildung und die Anmeldung zur Fahrerlaubnisprüfung benötigen die Fahrschule und die <strong>TÜV NORD STRASSENVERKEHR GmbH &amp; Co. KG</strong> personenbezogene Daten. TÜV NORD erhält diese vom Straßenverkehrsamt und aktualisiert sie anhand der abgelegten Prüfungen.</p>
    <p>Mit Ihrer Einwilligung kann das <strong>Fahrschulteam Thorsten Gels</strong>, Rheiner Straße 158, 49809 Lingen (Ems), die für Ihre Ausbildung benötigten Daten beim TÜV NORD über das Internet einsehen. Der Abruf dient der Betreuung, zügigen Bearbeitung und Qualitätssicherung Ihrer Ausbildung. Er erfolgt ausschließlich zur Einsichtnahme, ohne Änderungsmöglichkeit, während der Ausbildung und <strong>bis höchstens drei Monate nach deren Abschluss</strong>.</p>
    <p>TÜV NORD trifft technische und organisatorische Maßnahmen, um unbefugten Zugriff und unbefugte Änderungen zu verhindern.</p>
    <h2>Daten, auf die sich die Einwilligung bezieht</h2>
    <table className="print-table"><thead><tr><th>Datenkategorie</th><th>Erläuterung</th></tr></thead><tbody>{fields.map(([label,example])=><tr key={label}><td>{label}</td><td>{example}</td></tr>)}</tbody></table>
    <section className="tuev-consent-choice"><h2>Ihre freiwillige Entscheidung</h2><p>☐ <strong>Ich willige ausdrücklich ein</strong>, dass TÜV NORD die oben bezeichneten Daten dem Fahrschulteam Thorsten Gels zu den genannten Zwecken und innerhalb des beschriebenen Zeitraums zur Einsichtnahme bereitstellt. Dies umfasst auch Angaben zu Auflagen und Beschränkungen, soweit daraus Informationen über meine Gesundheit hervorgehen.</p><p>Die Einwilligung ist freiwillig und unabhängig von der Unterschrift unter den Ausbildungsvertrag. Ich kann sie jederzeit mit Wirkung für die Zukunft gegenüber der Fahrschule widerrufen, beispielsweise per E-Mail an <strong>lingen@fahrschulteam.info</strong> oder schriftlich an die oben genannte Anschrift. Die Rechtmäßigkeit der bis zum Widerruf erfolgten Verarbeitung bleibt unberührt. Bei Nichtabgabe oder Widerruf erfolgt dieser Datenabruf nicht; die Abstimmung erforderlicher Prüfungsdaten erfolgt dann auf anderem zulässigem Weg.</p></section>
    <div className="tuev-signatures"><div><strong>Lingen, <PrintDate /></strong><span>Ort, Datum</span></div><div><span>Unterschrift Fahrschüler/in</span></div><div><span>Ggf. Name und Unterschrift der gesetzlichen Vertretung</span></div></div>
    <p className="tuev-source-note">Gesonderte Einwilligung zum TÜV-Datenabruf. Eine Vertragsunterschrift ersetzt diese Erklärung nicht.</p>
  </div>;
}
export default function TuevConsentDocument({student}:{student:ConsentStudent}) {
  return <article className="print-sheet contract-document-page tuev-standalone"><header className="print-brand-header compact"><img src="/ftg-logo.jpg" alt="Fahrschulteam" /><div><p>Fahrschulteam Thorsten Gels</p><h1>Einwilligung zum TÜV-Datenabruf</h1><span>Freiwillige Erklärung des Fahrschülers / der Fahrschülerin</span></div></header><TuevConsentBody student={student}/><footer className="contract-page-footer"><span>{student.studentNo} · Fahrschulteam Thorsten Gels</span><span>Seite 1 von 1</span></footer></article>;
}
