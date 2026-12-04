"use client";
import DinLetterHeading from '@/components/din-letter-heading';
import SearchableSelect from '@/components/searchable-select';
import { useEffect, useState } from "react";
import { contractClasses, contractPrices, type ContractPrice } from "@/lib/contract-prices";
import { contractStart, anniversary } from "@/lib/price-change";

type Student = { id: string; studentNo: string; firstName: string; lastName: string; licenseClass: string; email: string; createdAt: string; data: Record<string, unknown> };
type Price = ContractPrice & { source: string };
const labels: Record<string, string> = { uebungsfahrt: "Übungsfahrt (45 Minuten)", ueberland: "Überlandfahrt (45 Minuten)", autobahn: "Autobahnfahrt (45 Minuten)", dunkelheit: "Nachtfahrt (45 Minuten)", theoriepruefung: "Vorstellung zur theoretischen Prüfung", praxispruefung: "Vorstellung zur praktischen Prüfung" };
const money = (cents: number) => (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const date = (value: string) => value ? value.split("-").reverse().join(".") : "__________";

export default function PriceAgreementPrint() {
  const [students, setStudents] = useState<Student[]>([]), [prices, setPrices] = useState<Price[]>([]), [error, setError] = useState("");
  const [listDate, setListDate] = useState(""), [effectiveDate, setEffectiveDate] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ids = params.get("bulk") === "1" ? JSON.parse(localStorage.getItem("ftg-price-offer-ids") || "[]") as string[] : [params.get("studentId")];
    Promise.all([fetch("/api/students?limit=2000"), fetch("/api/prices")]).then(async ([s, p]) => {
      if (!s.ok || !p.ok) throw Error("Fahrschüler oder Preislisten konnten nicht geladen werden.");
      const sj = await s.json() as { students: Student[] }, pj = await p.json() as { prices: Price[] };
      setStudents(sj.students.filter(student => ids.includes(student.id)));
      setPrices(pj.prices);
      if (!ids.length) setError("Bitte zuerst Fahrschüler in der Übersicht auswählen.");
    }).catch(e => setError(e.message));
  }, []);
  const versions = [...new Set(prices.filter(p => p.active).map(p => p.effectiveFrom))].sort().reverse();
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const valid = Boolean(listDate && effectiveDate && students.length && effectiveDate >= today && students.every(student => { const start = contractStart(student.data); return start && effectiveDate >= anniversary(start); }));
  return <main className="print-preview-page"><nav className="print-toolbar"><a href="/">Zurück zur Verwaltung</a><div><strong>Preisänderungsvereinbarung</strong><button disabled={!valid} onClick={() => window.print()}>Alle ausgewählten drucken / als PDF speichern</button></div></nav>
    <section className="core-card print-no-print price-offer-controls"><label>Neue Preisliste<SearchableSelect value={listDate} onChange={e => setListDate(e.target.value)}><option value="">Bitte wählen</option>{versions.map(v => <option key={v} value={v}>{prices.find(p => p.effectiveFrom === v)?.source} · {date(v)}</option>)}</SearchableSelect></label><label>Stichtag für künftige Leistungen<input type="date" value={effectiveDate} onChange={e => setEffectiveDate(e.target.value)} /></label><p>{students.length} Dokumente vorbereitet. Der Stichtag muss nach Ablauf der individuellen Preisgarantie liegen.</p>{error && <p role="alert">{error}</p>}</section>
    <div className="print-sheet-wrap">{listDate && effectiveDate && students.map(student => {
      const start = contractStart(student.data), end = start ? anniversary(start) : "";
      const classes = contractClasses(student.data.licenseClasses, student.licenseClass);
      const address = [student.data.street, student.data.houseNo, student.data.postalCode, student.data.city].filter(Boolean).join(" ");
      return <article className="print-sheet price-offer-sheet din-letter" key={student.id}><DinLetterHeading recipient={student.firstName+' '+student.lastName} address={[String(student.data.street||'')+' '+String(student.data.houseNo||''),String(student.data.postalCode||'')+' '+String(student.data.city||'')].join('\n')} date={date(today)} subject="Angebot zur Änderung der Ausbildungspreise" reference={student.studentNo}/><p>Ergänzung zum bestehenden Ausbildungsvertrag</p><p>Dein Ausbildungsvertrag wurde am {date(start)} geschlossen. Wir bieten dir an, für Leistungen ab dem <strong>{date(effectiveDate)}</strong> die folgenden neuen Preise zu vereinbaren. Eine vereinbarte Preisgarantie bleibt bis zu ihrem Ablauf bestehen. Bis zu deiner Zustimmung bleiben die bisherigen Preise maßgeblich.</p>
        {(!start || effectiveDate < end || effectiveDate < today) && <p className="price-offer-warning">Bitte Vertragsdatum und Stichtag in der Schülerakte prüfen. Dieses Angebot darf so nicht ausgegeben werden.</p>}
        <table className="print-table"><thead><tr><th>Klasse / Leistung</th><th className="num">Neuer Endpreis</th></tr></thead><tbody>{classes.flatMap(c => contractPrices(prices, c, listDate).filter(p => labels[p.category]).map(p => <tr key={c + p.category}><td>{c} · {labels[p.category]}</td><td className="num">{money(p.grossAmountCents)}</td></tr>))}</tbody></table>
        <p>Alle Beträge enthalten die anfallende Umsatzsteuer. Andere Leistungen und bereits erbrachte oder abgerechnete Leistungen bleiben von dieser Vereinbarung unberührt. Die bisherige Vereinbarung gilt weiter, wenn du dieses Angebot nicht annimmst.</p><p><strong>Vereinbarung:</strong> Ich stimme den oben aufgeführten neuen Preisen für Leistungen ab dem {date(effectiveDate)} zu. Ich habe eine Ausfertigung dieses Angebots erhalten.</p><div className="price-offer-signatures"><span>Ort, Datum und Unterschrift Fahrschüler/in</span><span>Bei Minderjährigen: gesetzliche Vertretung</span><span>Ort, Datum und Unterschrift Fahrschule</span></div><footer>Fahrschulteam Thorsten Gels · Rheiner Straße 158 · 49809 Lingen (Ems) · 0591 51403 · lingen@fahrschulteam.info</footer></article>;
    })}</div></main>;
}
