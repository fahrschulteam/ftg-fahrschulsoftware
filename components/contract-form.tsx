import {contractCost,sharedContractCosts} from "../lib/contract-costs";
import { discountLabel, discountScope, normalizeDiscounts } from '@/lib/discounts';
import PrintDate from "./print-date";
import type { ReactNode } from "react";
import { contractPrices, type ContractPrice } from "../lib/contract-prices";

type Student = { studentNo:string; firstName:string; lastName:string; birthDate:string; email:string; phone:string; data:Record<string,unknown> };
const str = (v:unknown) => typeof v === "string" ? v : "";
function Box({label,children}:{label:string;children?:ReactNode}) { return <div className="cf-field"><strong>{children || "Nicht angegeben"}</strong><span>{label}</span></div>; }
export const contractRows = [
  {heading:"Grundbetrag"},
  {label:"Allgemeine Aufwendungen einschließlich Theorieunterricht",key:"grundbetrag"},
  {label:"Weitere Theorieausbildung nach Nichtbestehen",key:"teilgrundbetrag"},
  {label:"Vereinbarter Aufpreis / Kombirabatt bei mehreren Klassen",key:"kombination"},
  {heading:"Vorstellungsentgelte · je Vorstellung, ohne externe Prüfgebühr"},
  {label:"Theoretische Prüfung",key:"theoriepruefung"},
  {label:"Praktische Prüfung komplett, einschließlich Prüfungsfahrt",key:"praxispruefung"},
  {label:"Teilprüfung: Fahren und Grundfahraufgaben",key:"teilpruefung_fahren"},
  {label:"Teilprüfung: Abfahrtkontrolle / Handfertigkeiten",key:"teilpruefung_abfahrt"},
  {label:"Teilprüfung: Verbinden und Trennen",key:"teilpruefung_verbinden"},
  {heading:"Fahrstunden · je 45 Minuten"},
  {label:"Übungsstunden / Grundfahraufgaben",key:"uebungsfahrt"},
  {label:"Überlandfahrt",key:"ueberland"},
  {label:"Autobahnfahrt",key:"autobahn"},
  {label:"Fahrt bei Dämmerung / Dunkelheit",key:"dunkelheit"},
  {label:"Unterweisung am Fahrzeug",key:"unterweisung"},
  {label:"Testfahrt / Perfektionsfahrt (Umfang gesondert vereinbaren)",key:"testfahrt"},
  {heading:"Weitere Fahrschulleistungen"},
  {label:"Lernmaterial / Lern-App",key:"lernmaterial"},
  {label:"Bearbeitung Fahrerlaubnisantrag (ohne Behördengebühren)",key:"antrag"},
  {label:"Zusätzliche Unfallversicherung · nur bei Beauftragung",key:"unfallversicherung"},
];
export function ContractForm({student,prices,classes,today,version,allClasses=classes,showShared=true}:{student:Student;prices:ContractPrice[];classes:string[];today:string;version:string;allClasses?:string[];showShared?:boolean}) {
  const d=student.data;
  const address=[`${str(d.street)} ${str(d.houseNo)}`.trim(),`${str(d.postalCode)} ${str(d.city)}`.trim()].filter(Boolean).join(", ");
  const trainingType=str(d.trainingType).toLowerCase();
  const options=[["Ersterwerb","ersterwerb"],["Erweiterung","erweiterung"],["Umschreibung","umschreibung"],["Wiedererteilung","wiedererteilung"],["Aufhebung Automatikauflage","schaltung"],["Begleitetes Fahren ab 17","bf17"],["Auffrischung","auffrischung"],["B96","B96"],["B196","B196"],["B197","B197"]];
  const choices=classes.map(c=>contractPrices(prices,c,today));
  return <div className="contract-form">
    <header className="cf-brand"><img src="/ftg-logo.jpg" alt="Fahrschulteam" /><div><p>FAHRSCHULTEAM THORSTEN GELS</p><h1>Ausbildungsvertrag</h1><span>Fahrerlaubnisklasse(n): {classes.join(", ")}</span></div></header>
    <div className="cf-parties">
      <div><div className="cf-split"><Box label="Name, Vorname">{student.lastName}, {student.firstName}</Box><Box label="Schülernummer">{student.studentNo}</Box></div><div className="cf-split three"><Box label="Geburtstag">{student.birthDate ? new Date(student.birthDate.slice(0,10)+"T12:00:00").toLocaleDateString("de-DE") : "—"}</Box><Box label="Geburtsort">{str(d.birthPlace)}</Box><Box label="Nationalität">{str(d.nationality)}</Box></div><Box label="Anschrift (Straße, Postleitzahl und Ort)">{address}</Box><div className="cf-split"><Box label="Telefon">{student.phone}</Box><Box label="E-Mail">{student.email}</Box></div></div>
      <div><Box label="Fahrschule / Vertragspartner">Fahrschulteam Thorsten Gels</Box><Box label="Anschrift (Straße, Postleitzahl und Ort)">Rheiner Straße 158, 49809 Lingen (Ems)</Box><div className="cf-split"><Box label="Telefon">0591 51403</Box><Box label="E-Mail">lingen@fahrschulteam.info</Box></div><Box label="Zahlungsverbindung">Bitte die Bankverbindung auf der Rechnung verwenden.</Box></div>
    </div>
    <section className="cf-panel"><h2>Gegenstand des Vertrags</h2><p>Anmeldung zur Ausbildung für die oben genannte(n) Fahrerlaubnisklasse(n) als:</p><div className="cf-options">{options.map(([label,value])=><span key={value}><b>{trainingType===value.toLowerCase()||classes.includes(value)||(value==="bf17" && d.contractBf17 === true)?"☒":"☐"}</b> {label}</span>)}</div><p><strong>Ausbildungsbeginn:</strong> {str(d.trainingStart) ? new Date(str(d.trainingStart)+"T12:00:00").toLocaleDateString("de-DE") : "Bitte ergänzen"} · <strong>Fahrzeug:</strong> {str(d.transmission) && str(d.transmission)!=="offen" ? (str(d.transmission)==="B197"?"Schaltung und Automatik (B197)":str(d.transmission)) : "Bitte ergänzen"}</p><p>Die beigefügten AGB ({version}) sind Vertragsbestandteil. Die TÜV-Einwilligung ist eine freiwillige, gesonderte Erklärung.</p></section>
    <section className="cf-panel cf-costs"><h2>Ausbildungskosten <span>Endpreise inkl. anfallender Umsatzsteuer</span></h2><table><thead><tr><th>Klasse, Fahrzeug und Art</th>{classes.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{contractRows.map((row,i)=>{
 if(row.heading){const next=contractRows.slice(i+1).findIndex(r=>r.heading);const entries=contractRows.slice(i+1,next<0?undefined:i+1+next);const has=entries.some(r=>r.key&&(!sharedContractCosts.has(r.key)||showShared)&&classes.some(c=>contractCost(prices,sharedContractCosts.has(r.key!)?allClasses:classes,today,d,r.key!,c)!==undefined));return has?<tr key={i} className="cf-group"><th colSpan={classes.length+1}>{row.heading}</th></tr>:null;}
 const key=row.key!;if(sharedContractCosts.has(key)){if(!showShared)return null;const value=contractCost(prices,allClasses,today,d,key,classes[0]);return value===undefined?null:<tr key={i}><td>{row.label} · einmal insgesamt</td><td colSpan={classes.length}>{value}</td></tr>;}
 const values=classes.map(c=>contractCost(prices,classes,today,d,key,c));return values.every(v=>v===undefined)?null:<tr key={i}><td>{row.label}</td>{values.map((value,j)=><td key={j}>{value??"—"}</td>)}</tr>;
 })}</tbody></table><p className="cf-fine">Lernmaterial, Vorstellung zur theoretischen Prüfung Antragsverfahren und Fahrschüler-Unfallversicherung werden bei mehreren Klassen jeweils nur einmal berechnet. Weitere Leistungen nur nach gesonderter Vereinbarung.</p></section>
    {showShared&&normalizeDiscounts(d.discounts).filter(x=>x.active).length>0&&<section className="cf-panel cf-discount"><h2>Vereinbarter Rabatt</h2>{normalizeDiscounts(d.discounts).filter(x=>x.active).map(x=><p key={x.id}><strong>{discountLabel(x)}</strong> {discountScope(x)}.</p>)}<p>Der Rabatt wird auf jeder Rechnung als eigene Zeile ausgewiesen und von den oben genannten Preisen abgezogen.</p></section>}
    <section className="cf-panel cf-accept"><h2>Fristen, weitere Kosten und Vereinbarungen</h2><p><strong>Absage Fahrstunden: mindestens 24 Stunden vorher. Zahlung: 14 Tage nach Rechnungszugang.</strong> Keine Ausfallpauschale vereinbart; konkrete Ansprüche nach AGB Ziffer 5.</p><p>Behörden- und TÜV-/DEKRA-Gebühren, Erste Hilfe, Sehtest, Passbild und ggf. ärztliche Nachweise sind nicht enthalten. Prüfungsgebühren und Vorstellungsentgelte können bei Wiederholung erneut anfallen. Gesamtkosten hängen vom Ausbildungsbedarf ab.</p><p><strong>Lern-App:</strong> {str(d.learningAppScope) || "Lernzugang für die vereinbarten Fahrerlaubnisklassen"} · <strong>Laufzeit: 1 Jahr ab Freischaltung.</strong></p><p><strong>Weitere Vereinbarungen:</strong> {str(d.contractAgreements) || "Keine weiteren Vereinbarungen."}</p></section>
    <section className="cf-declaration"><h2>Erklärung und Unterschriften</h2><p>Ich stimme der Geltung der beigefügten AGB in der Fassung {version} zu. Die AGB wurden mir vor Vertragsschluss zum Lesen zur Verfügung gestellt. Individuelle Abreden haben Vorrang.</p><div className="cf-signatures"><div>Lingen, <PrintDate /> · Unterschrift Fahrschüler/in</div><div>Fahrschule</div><div>Gesetzliche Vertretung(en), falls erforderlich</div><div>Name der gesetzlichen Vertretung: {[str(d.guardianName),str(d.guardianName2)].filter(Boolean).join(", ") || "Nicht erforderlich"}</div></div></section>
  </div>;
}
