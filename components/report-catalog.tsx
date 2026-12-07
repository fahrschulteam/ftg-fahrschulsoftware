"use client";
import {useEffect,useState} from 'react';
import {ArrowRight,CalendarDays,UsersRound,MapPin,GraduationCap,ReceiptText,Mail,Wallet,Building2,ClipboardList,BarChart3,Clock3,CheckCircle2} from 'lucide-react';
import '@/app/auswertungen/reports.css';
const groups=[
 {title:'Schüler & Ausbildung',description:'Anmeldungen, Kontaktdaten und Ausbildungsfortschritt.',items:[
  ['report-registrations','Anmeldungen','Zeitraum, Fahrerlaubnisklasse und Standort','/auswertungen/uebersicht',ClipboardList],
  ['report-birthdays','Geburtstagsliste','Geburtstage im gewählten Zeitraum','/auswertungen/listen?kind=birthdays',CalendarDays],
  ['report-addresses','Adressenliste','Anschriften und Kontaktdaten','/auswertungen/listen?kind=addresses',MapPin],
  ['report-training','Ausbildungsstände','Erfasste Stunden und gesetzlicher Mindestumfang','/auswertungen/listen?kind=training',GraduationCap],
  ['report-delivery','Zustellungsarten','Hinterlegte Versandwünsche und Empfänger','/auswertungen/listen?kind=delivery',Mail],
  ['report-doubleclass','Doppelklassen','Erste Klasse bestanden, zweite Klasse noch nicht begonnen','/auswertungen/listen?kind=doubleclass',UsersRound]]},
 {title:'Finanzen & Kostenträger',description:'Forderungen, Guthaben und Rechnungsempfänger.',items:[
  ['report-open-invoices','Offene Rechnungen','Restbeträge einschließlich Teilzahlungen, nach Standort','/auswertungen/rechnungen?kind=open',ReceiptText],
  ['report-overdue','Überfällige Rechnungen','Fälligkeit überschritten, mit Tagen im Verzug','/auswertungen/rechnungen?kind=overdue',Clock3],
  ['report-balances','Saldenliste','Gesamtsalden einschließlich offener Leistungen, mit oder ohne Guthaben','/auswertungen/listen?kind=balances',Wallet],
  ['report-minimum','Saldenliste mit Mindestsaldo','Forderungen ab einem frei wählbaren Betrag','/auswertungen/listen?kind=minimum',ReceiptText],
  ['report-services','Saldenliste nach Leistungen','Mit offenen Leistungen und Leistungsdetails','/auswertungen/listen?kind=services',ClipboardList],
  ['report-debtors','Debitorenliste','Debitorennummern und Rechnungsanschriften','/auswertungen/listen?kind=debtors',UsersRound],
  ['report-payers','Externe Kostenträger','Schüler mit abweichendem Rechnungsempfänger','/auswertungen/listen?kind=payers',Building2]]},
 {title:"Fahrlehrer",description:"Arbeitszeiten, Umsätze und Prüfungsquoten.",items:[["report-hours","Stundenaufstellung","Unterrichts- und Fahrstunden im gewählten Zeitraum","/?bereich=auswertungen&auswertung=hours#fahrlehrerauswertungen",Clock3],
["report-revenue","Fahrlehrerumsätze","Umsätze je Fahrlehrer im Überblick","/?bereich=auswertungen&auswertung=revenue#fahrlehrerauswertungen",Wallet],
["report-details","Umsätze detailliert","Einzelne Leistungspositionen und Beträge","/?bereich=auswertungen&auswertung=details#fahrlehrerauswertungen",ReceiptText],
["report-exams","Prüfungsquote","Prüfungsergebnisse und Erfolgsquoten","/?bereich=auswertungen&auswertung=exams#fahrlehrerauswertungen",CheckCircle2],
["report-work","Arbeitszeitanalyse","Fahrstunden, Tätigkeiten und Arbeitszeiten","/?bereich=auswertungen&auswertung=work#fahrlehrerauswertungen",BarChart3]]}
 ] as const;
export default function ReportCatalog(){const [visibility,setVisibility]=useState<Record<string,boolean>>({});useEffect(()=>{fetch('/api/settings',{cache:'no-store'}).then(r=>r.json() as Promise<{outputVisibility?:Record<string,boolean>}>).then(r=>setVisibility(r.outputVisibility||{})).catch(()=>{})},[]);return <section className="report-catalog print-no-print" aria-label="Bericht auswählen"><header className="settings-section-heading report-catalog-head"><div className="settings-section-icon"><BarChart3 size={20} aria-hidden="true"/></div><div className="settings-section-copy"><span>Auswertungen</span><h2>Welchen Bericht möchtest du erstellen?</h2></div></header>{groups.map(g=>{const items=g.items.filter(([id])=>visibility[id]!==false);return items.length?<section className="report-catalog-group" key={g.title}><header><h2>{g.title}</h2><p>{g.description}</p></header><div className="report-catalog-grid">{items.map(([id,title,description,href,Icon])=><a className="report-catalog-card" href={href} key={id}><span className="report-catalog-icon"><Icon size={21}/></span><span><strong>{title}</strong><small>{description}</small></span><ArrowRight className="report-catalog-arrow" size={18}/></a>)}</div></section>:null})}</section>}
