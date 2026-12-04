"use client";
import ContextHelp from '@/components/context-help';
import SearchableSelect from '@/components/searchable-select';
import {displayName,descriptionName} from "@/lib/display-labels";


import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, BookOpenCheck, CheckCircle2, CircleAlert, FileText, Landmark, Printer, ReceiptText, RefreshCw, Settings, WalletCards } from "lucide-react";

type Check = { key: string; label: string; ok: boolean; detail: string };
type JournalRow = {
  id: string; source: string; bookingDate: string; documentNo: string; text: string;
  account: string; contraAccount: string; taxRate: number; amountCents: number;
  status: string; datevStatus: string; issue: string;
};

const euro = (value: number) => (value / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const date = (value: string) => value ? new Date(`${value}T12:00:00`).toLocaleDateString("de-DE") : "—";
const label = displayName;

export function FinanceOverview({
  invoiceCount, draftCount, openCents, readyCount, unmatchedBankCount, openCashCount,
  onNavigate, children, bookingEnabled=false,
}: {
  invoiceCount: number; draftCount: number; openCents: number; readyCount: number;
  unmatchedBankCount: number; openCashCount: number; onNavigate: (tab: string) => void;
  children?: ReactNode; bookingEnabled?:boolean;
}) {
  const [checks, setChecks] = useState<Check[]|null>(null),[checkError,setCheckError]=useState(false);
  useEffect(() => {let active=true;void (async () => {try{const r=await fetch('/api/accounting-journal');if(!r.ok)throw Error();const result=await r.json() as {checks?:Check[]};if(!result.checks)throw Error();if(active)setChecks(result.checks);}catch{if(active)setCheckError(true);}})();return()=>{active=false;};},[]);
  const incomplete = checks?.filter(check=>(bookingEnabled||['consultant','client'].includes(check.key))&&!check.ok).length;
  const cards = [
    { label: "Rechnungsentwürfe", value: String(draftCount), note: "prüfen und freigeben", tab: "invoices", icon: <FileText /> },
    { label: "Offene Forderungen", value: euro(openCents), note: `${invoiceCount} offene Rechnungen`, tab: "open", icon: <ReceiptText /> },
    { label: "Ungeklärte Bankumsätze", value: String(unmatchedBankCount), note: "Zahlungen zuordnen", tab: "payments", icon: <Landmark /> },
    { label: "Offene Kassenbuchungen", value: String(openCashCount), note: "prüfen und festschreiben", tab: "cash", icon: <WalletCards /> },
    { label: "Belege ohne Export", value: String(readyCount), note: "noch kein Belegpaket erstellt", tab: "datev", icon: <CheckCircle2 /> },
    { label: "Einrichtung offen", value: incomplete===undefined?"—":String(incomplete), note: checkError?"Prüfung nicht verfügbar":bookingEnabled?"Stammdaten oder Kontierung":"Berater- und Mandantennummer", tab: "datev", icon: <Settings /> },
  ];
  return <div className="finance-overview">
    <section className="finance-action-grid">
      {cards.map((card) => <button className="finance-action-card" key={card.label} onClick={() => { if (card.label === "Einrichtung offen") window.location.href = "/?bereich=einstellungen&abschnitt=datev"; else onNavigate(card.tab); }}>
        <span className="finance-action-icon">{card.icon}</span><span><b>{card.label}</b><strong>{card.value}</strong><small>{card.note}</small></span>
      </button>)}
    </section>
    {children}
  </div>;
}


export function DatevReadiness({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const [bookingEnabled,setBookingEnabled]=useState<boolean|null>(null);
  useEffect(()=>{fetch('/api/datev/policy',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const p=await r.json() as {bookingExports:boolean};setBookingEnabled(p.bookingExports);}).catch(()=>setBookingEnabled(false));},[]);
  const [checks, setChecks] = useState<Check[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => { let active = true; void (async () => {
    try {
      const response = await fetch("/api/accounting-journal");
      if (!response.ok) throw new Error("Die DATEV-Prüfung konnte nicht geladen werden.");
      const result = await response.json() as { checks?: Check[] };
      if (active) setChecks(result.checks || []);
    } catch { if (active) setError("Die DATEV-Prüfung konnte nicht geladen werden. Bitte die Seite erneut öffnen."); }
    finally { if (active) setLoading(false); }
  })(); return () => { active = false; }; }, []);
  if(bookingEnabled!==true)return (
    <section className="core-card finance-readiness datev-light-overview">
      <div className="datev-light-overview-head">
        <span className="datev-light-overview-icon"><BookOpenCheck size={24}/></span>
        <div><h2>{bookingEnabled===null?'DATEV wird geprüft …':'DATEV Light'}</h2></div>
        <span className="datev-light-overview-badge">Ohne Buchungssätze</span>
      </div>
      <ContextHelp label="So funktioniert die Übergabe">
      <div className="datev-light-overview-grid">
        <div><FileText size={20}/><div><h3>Rechnungsbelege</h3></div></div>
        <div><WalletCards size={20}/><div><h3>Kassenübergabe</h3></div></div>
      </div>
      <div className="datev-light-overview-note"><CircleAlert size={17}/></div>
      </ContextHelp>
      <div className="datev-light-overview-actions"><a className="secondary-button" href="#datev-stammdaten"><Settings size={17}/>DATEV-Stammdaten</a><button className="primary-button" onClick={()=>onNavigate('datev')}><BookOpenCheck size={17}/>Belege &amp; Kasse öffnen</button></div>
    </section>
  );
  return (
    <section className="core-card finance-readiness">
      <div className="billing-tool-head"><div><h2>DATEV-Bereitschaft</h2></div><BookOpenCheck size={24} /></div>
      <div className="finance-check-grid">
        {checks.map((check) => <button key={check.key} className={check.ok ? "finance-check is-ok" : "finance-check is-open"} onClick={() => onNavigate(check.key === "bank" ? "payments" : check.key === "cash" ? "cash" : "datev")}>
          {check.ok ? <CheckCircle2 size={19} /> : <CircleAlert size={19} />}<span><strong>{check.label}</strong><small>{check.detail}</small></span>
        </button>)}
        {loading && <span className="finance-loading"><RefreshCw size={18} /> Prüfung wird geladen …</span>}
      </div>
      {error && <p role="alert" className="core-message core-message-error">{error}</p>}

    </section>
  );
}

export function AccountingJournal() {
  const today = new Date().toISOString().slice(0, 10);
  const [rows, setRows] = useState<JournalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("alle");
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  useEffect(() => { void (async () => { try { const result = await fetch("/api/accounting-journal").then((response) => response.json()) as { rows?: JournalRow[] }; setRows(result.rows || []); } finally { setLoading(false); } })(); }, []);
  const filtered = useMemo(() => rows.filter((row) => {
    const haystack = `${row.documentNo} ${row.text} ${row.account} ${row.contraAccount}`.toLocaleLowerCase("de-DE");
    return row.bookingDate >= from && row.bookingDate <= to && (source === "alle" || row.source === source) && haystack.includes(query.toLocaleLowerCase("de-DE"));
  }), [rows, query, source, from, to]);
  const total = filtered.reduce((sum, row) => sum + row.amountCents, 0);
  return <div className="journal-page">
    <section className="core-card journal-card">
      <div className="billing-tool-head journal-heading"><div><h2>Buchungsjournal</h2></div><button className="secondary-button" onClick={() => window.print()}><Printer size={17} /> Drucken</button></div>
      <div className="journal-filters">
        <label className="field-label">Von<input className="form-control" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="field-label">Bis<input className="form-control" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <label className="field-label">Bereich<SearchableSelect className="form-control" value={source} onChange={(event) => setSource(event.target.value)}><option value="alle">Alle Buchungen</option><option value="rechnung">Rechnungen</option><option value="storno">Stornos</option><option value="kasse">Kasse</option><option value="bank">Bank</option><option value="umbuchung">Umbuchungen</option></SearchableSelect></label>
        <label className="field-label journal-search">Suche<input className="form-control" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Beleg, Text oder Konto" /></label>
      </div>
      <div className="journal-summary"><span><strong>{filtered.length}</strong> Buchungszeilen</span><span>Saldo <strong>{euro(total)}</strong></span><span className={filtered.some((row) => row.issue) ? "has-issues" : "is-complete"}>{filtered.filter((row) => row.issue).length} Prüfpunkte</span></div>
      <div className="journal-table-wrap">
        <div className="journal-table-head"><span>Datum / Beleg</span><span>Buchungstext</span><span>Konto / Gegenkonto</span><span>USt.</span><span>Status</span><span>Betrag</span></div>
        {filtered.map((row) => <div className="journal-row" key={row.id}>
          <div><strong>{date(row.bookingDate)}</strong><span>{row.documentNo} · {label(row.source)}</span></div>
          <div><strong>{row.text || "Ohne Buchungstext"}</strong>{row.issue && <span className="journal-issue"><CircleAlert size={13} /> {row.issue}</span>}</div>
          <div><strong>{row.account || "—"} / {row.contraAccount || "—"}</strong></div>
          <div>{row.taxRate} %</div>
          <div><span className={`finance-chip finance-chip-${row.datevStatus}`}>{label(row.datevStatus)}</span></div>
          <div className={row.amountCents < 0 ? "amount-negative" : "amount-positive"}><strong>{euro(row.amountCents)}</strong></div>
        </div>)}
        {!loading && !filtered.length && <div className="payment-empty"><BookOpenCheck size={24} /><span>Für diese Auswahl sind keine Buchungen vorhanden</span></div>}
        {loading && <div className="payment-empty"><RefreshCw size={22} /><span>Buchungsjournal wird geladen …</span></div>}
      </div>
    </section>
  </div>;
}
