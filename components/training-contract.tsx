"use client";
import {serviceContractPrices,type ContractService} from "../lib/contract-costs";
import ContractPreparation from "./contract-preparation";


import { ContractForm } from "./contract-form";
import EditablePrintSection from "./editable-print-section";
import { TuevConsentBody } from "./tuev-consent";
import { useEffect, useState, type ReactNode } from "react";
import { contractClasses, type ContractPrice } from "../lib/contract-prices";

type Student = { id: string; studentNo: string; firstName: string; lastName: string; birthDate: string; email: string; phone: string; branch: string; licenseClass: string; data: Record<string, unknown> };
const school = { name: "Fahrschulteam Thorsten Gels", address: "Rheiner Straße 158, 49809 Lingen (Ems)", email: "lingen@fahrschulteam.info", phone: "0591 51403" };
const version = "FTG-AV-2026-09-30";
const money = (cents: number) => (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const date = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? new Date(v.slice(0, 10) + "T12:00:00").toLocaleDateString("de-DE") : "________________";
const text = (v: unknown) => typeof v === "string" || typeof v === "number" ? String(v) : "";
function Field({ label, value }: { label: string; value?: string }) { return <div className="print-field"><span>{label}</span><strong>{value || "________________________________"}</strong></div>; }
function Signatures({ labels }: { labels: string[] }) { return <section className="signature-grid">{labels.map(label => <div key={label}><span>{label}</span></div>)}</section>; }
function Clause({ title, children }: { title: string; children: ReactNode }) { return <section className="contract-clause"><h2>{title}</h2>{children}</section>; }

export default function TrainingContract({ student }: { student: Student }) {
  const [prices, setPrices] = useState<ContractPrice[] | null>(null);
  const [servicePrices, setServicePrices] = useState<Record<string,string>>({});
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError(""); setPrices(null);
    void (async () => {
      const [response,serviceResponse]=await Promise.all([fetch('/api/prices?studentId='+encodeURIComponent(student.id)),fetch('/api/students/'+student.id+'/services')]);
      const result=await response.json() as {prices?:ContractPrice[]};const serviceResult=await serviceResponse.json() as {services?:ContractService[]};
      if(!response.ok||!Array.isArray(result.prices)||!serviceResponse.ok||!Array.isArray(serviceResult.services))throw new Error('Preise oder Leistungen konnten nicht geladen werden.');
      if(active){setServicePrices(serviceContractPrices(serviceResult.services,contractClasses(student.data.licenseClasses,student.licenseClass)));setPrices(result.prices);}
    })().catch(()=>{if(active)setError('Preise oder individuelle Leistungen konnten nicht geladen werden. Bitte erneut versuchen; ohne Prüfung wird kein Vertrag erstellt.');});
    return () => { active = false; };
  }, [attempt, student.id]);
  if (prices === null) return <div className="contract-loading"><p role="status">{error || "Vertrag und Preisanlagen werden vorbereitet …"}</p>{error && <button onClick={() => setAttempt(attempt + 1)}>Erneut laden</button>}</div>;
  return <ContractPreparation student={{...student,data:{...student.data,contractServicePrices:servicePrices}}} prices={prices}>{filled => <ContractPages student={filled} prices={prices} />}</ContractPreparation>;
}

export function ContractPages({ student, prices }: { student: Student; prices: ContractPrice[] }) {
  const d = student.data;
  const today = typeof d.priceListEffectiveFrom === "string" ? d.priceListEffectiveFrom : new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const classes = contractClasses(d.licenseClasses, student.licenseClass);
  const name = `${student.firstName} ${student.lastName}`;
  const address = [text(d.street) + " " + text(d.houseNo), text(d.postalCode) + " " + text(d.city)].map(s => s.trim()).filter(Boolean).join(", ");
  const pages: { title: string; subtitle?: string; content: ReactNode; form?: boolean }[] = [];
  for (let offset = 0; offset < classes.length; offset += 3) pages.push({ title: "Ausbildungsvertrag", form: true, content: <ContractForm student={student} prices={prices} classes={classes.slice(offset, offset + 3)} today={today} version={version} allClasses={classes} showShared={offset===0} /> });
  pages.push({ title: "Allgemeine Geschäftsbedingungen", subtitle: `Anlage zum Ausbildungsvertrag · ${version} · Teil 1`, content: <>
    <Clause title="1. Geltung, Vertragsschluss und Vertretung"><p>Diese Bedingungen ergänzen den zwischen Fahrschule und Fahrschüler geschlossenen Ausbildungsvertrag. Individuelle Vereinbarungen haben Vorrang. Der Vertrag enthält die gewählten Klassen und Preise. Bei Minderjährigen ist die erforderliche Zustimmung der gesetzlichen Vertretung einzuholen. Allein die Zustimmung oder Angabe als Rechnungsempfänger begründet keine persönliche Kostenübernahme; diese wird separat vereinbart.</p></Clause>
    <Clause title="2. Ausbildungsumfang und Mitwirkung"><p>Die Fahrschule unterrichtet nach den geltenden Ausbildungsvorschriften und dokumentiert die Ausbildung. Umfang und Reihenfolge werden anhand der gesetzlichen Anforderungen und des Lernstands geplant. Die Zulassung zur Prüfung setzt die jeweiligen gesetzlichen Voraussetzungen und eine verantwortbare Einschätzung der Ausbildungsreife voraus; über das Prüfungsergebnis entscheidet die Prüfstelle.</p><p>Der Fahrschüler liefert erforderliche Angaben und Unterlagen rechtzeitig, teilt relevante Änderungen mit und nimmt vereinbarte Termine zuverlässig wahr. Behördliche Bearbeitungszeiten und freie Prüfkapazitäten liegen nicht allein im Einfluss der Fahrschule.</p></Clause>
    <Clause title="3. Preise, Preisgarantie und Zusatzleistungen"><p>Die im Ausbildungsvertrag vereinbarten Preise bestimmen die Vergütung. Für Leistungen, die innerhalb von zwölf Monaten ab Vertragsschluss erbracht werden, garantiert die Fahrschule diese Preise. Ein praktischer Unterrichtsabschnitt wird in Einheiten von 45 Minuten abgerechnet; vereinbarte längere Abschnitte entsprechend zeitanteilig. Preis und Dauer sind vor Terminvereinbarung erkennbar. Theorie ist im vereinbarten Grundbetrag enthalten. Gesonderte Pakete benennen ihre enthaltenen Leistungen.</p><p>Dauert die Ausbildung länger als zwölf Monate, informiert die Fahrschule vor Ablauf der Preisgarantie über etwaige neue Preise. Diese gelten für spätere Leistungen nur, wenn beide Seiten die Änderung vereinbaren. Ohne eine solche Vereinbarung gelten die bisher vereinbarten Preise weiter. Bereits erbrachte Leistungen bleiben von einer Änderung unberührt.</p><p>Zusatzleistungen und externe Auslagen setzen einen Auftrag voraus. Bereits enthaltene Leistungen werden nicht nochmals berechnet. Ein weiterer Grundbetrag, eine Lizenzverlängerung oder ein Zuschlag entstehen nicht automatisch. Ein späterer Preisaushang ersetzt die vereinbarten Preise nicht einseitig.</p></Clause>
    <Clause title="4. Rechnungen und Zahlungen"><p>Rechnungen sind innerhalb von 14 Tagen nach Zugang zu zahlen. Abweichende Teilzahlungen oder Vorschüsse bedürfen einer gesonderten Vereinbarung. Rechnungen weisen die Leistungen nachvollziehbar aus; Zahlungen und Gutschriften werden angerechnet. Einwendungen können an das Büro gerichtet werden. Gesetzliche Rechte bei Zahlungsverzug bleiben bestehen. Eine Unterbrechung weiterer Leistungen wegen offener Forderungen erfolgt nur unter den gesetzlichen Voraussetzungen und nach vorheriger Information.</p></Clause>
    <Clause title="5. Termine, Absagen und Nichtantritt"><p>Fahrstunden sind mindestens 24 Stunden vor dem vereinbarten Beginn abzusagen. Maßgeblich ist der Zugang bei der Fahrschule, beispielsweise per E-Mail an lingen@fahrschulteam.info oder über einen ausdrücklich vereinbarten Kommunikationsweg. Bei rechtzeitiger Absage fällt kein Fahrstundenentgelt an.</p><p>Bei späterer Absage oder Nichterscheinen besteht kein automatischer Anspruch auf den vollen Fahrstundenpreis und keine pauschale Vertragsstrafe. Ein gesetzlich bestehender Vergütungs- oder Ersatzanspruch wird konkret erläutert; Ersparnisse und anderweitige Verwendung der frei gewordenen Zeit sind anzurechnen. Der Fahrschüler kann nachweisen, dass kein oder ein geringerer Anspruch besteht.</p><p>Prüfungstermine sind unverzüglich über das Büro abzusagen. Die 24-Stunden-Frist für Fahrstunden ersetzt nicht die Absagebedingungen der Prüforganisation. Deren ggf. anfallende Gebühren werden getrennt ausgewiesen.</p></Clause>
    <Clause title="6. Verspätung und Ausfall durch die Fahrschule"><p>Treffpunkt, Beginn und Dauer werden vereinbart. Von der Fahrschule verursachte Ausfallzeit wird nachgeholt oder gutgeschrieben. Fällt ein Termin durch die Fahrschule aus, entsteht dafür kein Unterrichtsentgelt. Bei Verspätungen stimmen sich beide Seiten unverzüglich ab. Gesetzliche Ansprüche bleiben unberührt.</p></Clause>
  </> });
  pages.push({ title: "Allgemeine Geschäftsbedingungen", subtitle: `Anlage zum Ausbildungsvertrag · ${version} · Teil 2`, content: <>
    <Clause title="7. Sicherheit und Ausbildungsfahrzeuge"><p>Den sicherheitsbezogenen Anweisungen des Fahrlehrers ist Folge zu leisten. Bei Alkohol- oder Drogeneinfluss, erheblicher Übermüdung oder sonstiger fehlender Fahrtüchtigkeit findet kein praktischer Unterricht statt. Sicherheitsrelevante Einschränkungen sind rechtzeitig mitzuteilen. Erforderliche Sehhilfen und bei Zweirädern die vorgeschriebene Schutzkleidung sind mitzubringen. Ausbildungsgeräte und Fahrzeuge sind sorgfältig zu behandeln. Ein etwaiger Ersatzanspruch richtet sich nach den gesetzlichen Voraussetzungen, nicht nach einer automatischen Pauschale.</p></Clause>
    <Clause title="8. Prüfung und erneute Vorstellung"><p>Die Prüfung wird mit dem Fahrschüler abgestimmt und bei erfüllten Voraussetzungen angemeldet. Das vereinbarte Entgelt der Fahrschule für die tatsächliche Vorstellung wird unabhängig vom Bestehen berechnet. Bei der praktischen Vorstellung ist die Prüfungsfahrt enthalten. Jede Wiederholung löst das jeweilige vereinbarte Vorstellungsentgelt erneut aus; Gebühren der Prüforganisation kommen gesondert hinzu. Zusätzliche Ausbildung wird nach tatsächlicher Leistung und vereinbartem Preis berechnet.</p></Clause>
    <Clause title="9. Vertragsende, Unterbrechung und Kündigung"><p>Mit Erreichen des vereinbarten Ausbildungsziels endet der Vertrag. Eine Unterbrechung führt nicht automatisch zu einer kostenpflichtigen Verlängerung oder einer erneuten Grundgebühr. Behördliche Gültigkeitsfristen bleiben hiervon unabhängig. Der Fahrschüler kann den Ausbildungsvertrag jederzeit kündigen. Die Fahrschule kann aus wichtigem Grund unter den gesetzlichen Voraussetzungen kündigen; soweit erforderlich, geht eine Abmahnung voraus. Die Erklärung ist in Textform möglich, insbesondere per E-Mail.</p><p>Bei Beendigung erfolgt eine nachvollziehbare Schlussabrechnung der geschuldeten Leistungen. Für den Grundbetrag werden nur die rechtlich geschuldeten, nachvollziehbar zugeordneten Leistungen berücksichtigt; eine pauschale Einbehaltung des gesamten Grundbetrags wird nicht vereinbart. Nicht verbrauchte Vorschüsse werden nach Abrechnung erstattet. Weitergehende gesetzliche Ansprüche, insbesondere bei Pflichtverletzung oder Widerruf, bleiben unberührt. Bei einem Wechsel wird der vorgeschriebene Nachweis des Ausbildungsstands ausgestellt.</p></Clause>
    <Clause title="10. Lernmittel, App und Daten"><p>Umfang, Zugangsdauer und Preis eines Lernmittelpakets werden im Vertrag konkret bezeichnet. Zusätzliche Käufe oder Verlängerungen erfordern eine neue Vereinbarung. Persönliche Zugänge sind vor Zugriff Dritter zu schützen. Die für Ausbildung und Abrechnung erforderliche Verarbeitung personenbezogener Daten wird in den gesonderten Datenschutzhinweisen erläutert; der Vertrag ist keine pauschale Werbe- oder Fotoeinwilligung.</p></Clause>
    <Clause title="11. Haftung, Beanstandungen und Streitigkeiten"><p>Es gelten die gesetzlichen Haftungsregeln. Diese AGB enthalten keinen Haftungsausschluss für Personen- oder sonstige Schäden. Beanstandungen bitte an die im Vertrag genannte Fahrschule richten. Gesetzlich erforderliche Informationen zu einer Verbraucherschlichtung werden gesondert bereitgestellt. Gesetzliche Verbraucherrechte und Gerichtsstände werden nicht eingeschränkt.</p></Clause>
    <Clause title="12. Widerruf und individuelle Abreden"><p>Bei Fernabsatz- oder außerhalb von Geschäftsräumen geschlossenen Verbraucherverträgen gelten die gesetzlichen Widerrufsrechte. Erforderliche Widerrufsinformationen sind vor Abschluss eines solchen Vertrags gesondert auszuhändigen; dies gilt auch für separat verkaufte Waren oder digitale Inhalte. Individuelle Abreden bleiben auch ohne vorgegebenes Formular wirksam. Im Übrigen gilt das Gesetz.</p></Clause>
  </> });
  pages.push({ title: "Einwilligung zum TÜV-Datenabruf", subtitle: "Freiwillige, gesondert zu unterzeichnende Anlage", content: <TuevConsentBody student={student} /> });
  const orderedPages = [...pages.filter(p => p.form), ...pages.filter(p => p.title === "Allgemeine Geschäftsbedingungen"), ...pages.filter(p => !p.form && p.title !== "Allgemeine Geschäftsbedingungen")];
  return <div className="contract-document">
    <aside className="contract-draft-notice print-no-print"><strong>Ausbildungsvertrag mit AGB und TÜV-Einwilligung</strong><button onClick={() => window.print()}>Vertrag mit allen Anlagen drucken / als PDF speichern</button></aside>
    {orderedPages.map((page, index) => <article className={`print-sheet contract-document-page ${page.form ? "contract-form-page" : ""}`} key={index}>{!page.form && <header className="print-brand-header compact"><img src="/ftg-logo.jpg" alt="Fahrschulteam" /><div><p>{school.name}</p><h1>{page.title}</h1><span>{page.subtitle}</span></div></header>}<EditablePrintSection title={page.title}>{page.content}</EditablePrintSection><footer className="contract-page-footer"><span>{student.studentNo} · {name} · {version}</span><span>Seite {index + 1} von {orderedPages.length}</span></footer></article>)}
  </div>;
}
