"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

type CashEntry = { id: string; kind?: string; entryDate: string; amountCents: number; receiptNo: string; description: string; note: string };
type Meta = { invoiceNo?: string; customer?: string; customerAddress?: string; allocationCents?: number; creditCents?: number; reversalOf?: string; reason?: string; movementType?: string };
const euro = (value = 0) => (value / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const date = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("de-DE");

export default function CashReceiptPage() {
  const params = useParams<{ id: string }>();
  const [entry, setEntry] = useState<CashEntry | null>(null);
  const [all, setAll] = useState<CashEntry[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { fetch("/api/cashbook").then((response) => response.json() as Promise<{ entries?: CashEntry[] }>).then((result: { entries?: CashEntry[] }) => { setAll(result.entries || []); setEntry(result.entries?.find((item) => item.id === decodeURIComponent(String(params.id))) || null); }).finally(() => setLoading(false)); }, [params.id]);
  if (loading) return <main className="agreement-loading">Quittung wird geladen …</main>;
  if (!entry) return <main className="agreement-loading">Die Quittung wurde nicht gefunden.</main>;
  let meta: Meta = {}; try { meta = JSON.parse(entry.note || "{}"); } catch { meta = {}; }
  if (meta.reversalOf) {
    const original = all.find((item) => item.id === meta.reversalOf);
    const payout = entry.kind === "ausgabe";
    const title = payout && meta.customer ? "Auszahlungsbeleg" : "Storno-Eigenbeleg";
    return <main className="installment-agreement-page receipt-page">
      <div className="agreement-actions no-print"><a href="/"><ArrowLeft size={17} /> Zurück zur Verwaltung</a><button onClick={() => window.print()}><Printer size={17} /> {title} drucken</button></div>
      <article className="agreement-paper receipt-paper">
        <header className="agreement-letterhead"><img src="/ftg-logo.jpg" alt="Fahrschulteam" /><div><strong>Fahrschulteam Thorsten Gels</strong><span>Rheiner Str. 158 · 49809 Lingen (Ems)</span></div></header>
        <div className="agreement-title"><p>{payout ? "Barauszahlung aus der Kasse" : "Korrektur einer Kassenbuchung"}</p><h1>{title}</h1><span>Belegnummer {entry.receiptNo}</span></div>
        <section className="receipt-intro"><p>{payout && meta.customer ? "Der Empfänger bestätigt mit seiner Unterschrift, den folgenden Betrag bar erhalten zu haben:" : "Mit dieser Gegenbuchung wird die unten genannte Kassenbuchung berichtigt:"}</p><div className="receipt-total"><span>{payout ? "Ausgezahlter Betrag" : "Betrag der Gegenbuchung"}</span><strong>{euro(entry.amountCents)}</strong></div></section>
        <section><h2>Angaben</h2><div className="receipt-details">{meta.customer && <><span>{payout ? "Auszahlung an" : "Betrifft"}</span><strong>{meta.customer}</strong></>}<span>Datum</span><strong>{date(entry.entryDate)}</strong><span>Zahlungsart</span><strong>Bar</strong><span>Grund</span><strong>{meta.reason || entry.description}</strong><span>Bezug</span><strong>{original ? `${original.receiptNo || "K-Buchung"} vom ${date(original.entryDate)} über ${euro(original.amountCents)}` : "Ursprüngliche Kassenbuchung"}</strong>{meta.invoiceNo && <><span>Betroffene Rechnung</span><strong>{meta.invoiceNo}</strong></>}</div></section>
        <footer className="receipt-footer"><div><i></i><strong>{payout && meta.customer ? "Ort, Datum, Unterschrift Empfänger" : "Ort, Datum"}</strong></div><div><i></i><strong>Stempel / Unterschrift Fahrschule</strong></div></footer>
      </article>
    </main>;
  }
  return <main className="installment-agreement-page receipt-page">
    <div className="agreement-actions no-print"><a href="/"><ArrowLeft size={17} /> Zurück zur Verwaltung</a><button onClick={() => window.print()}><Printer size={17} /> Quittung drucken</button></div>
    <article className="agreement-paper receipt-paper">
      <header className="agreement-letterhead"><img src="/ftg-logo.jpg" alt="Fahrschulteam" /><div><strong>Fahrschulteam Thorsten Gels</strong><span>Rheiner Str. 158 · 49809 Lingen (Ems)</span></div></header>
      <div className="agreement-title"><p>Zahlungsbeleg</p><h1>Quittung</h1><span>Quittungsnummer {entry.receiptNo}</span></div>
      <section className="receipt-intro"><p>Hiermit bestätigen wir den Erhalt der folgenden Barzahlung:</p><div className="receipt-total"><span>Erhaltener Betrag</span><strong>{euro(entry.amountCents)}</strong></div></section>
      <section><h2>Zahlungsangaben</h2><div className="receipt-details"><span>Zahlung von</span><strong>{meta.customer || "Kunde"}</strong><span>Zahlungsdatum</span><strong>{date(entry.entryDate)}</strong><span>Zahlungsart</span><strong>Barzahlung</strong><span>Buchungstext</span><strong>{entry.description}</strong>{meta.invoiceNo && <><span>Zugeordnete Rechnung</span><strong>{meta.invoiceNo}</strong></>}{Boolean(meta.allocationCents) && <><span>Auf Rechnung verrechnet</span><strong>{euro(meta.allocationCents)}</strong></>}{Boolean(meta.creditCents) && <><span>Verbleibendes Kundenguthaben</span><strong>{euro(meta.creditCents)}</strong></>}</div></section>
      <footer className="receipt-footer"><div><i></i><strong>Ort, Datum</strong></div><div><i></i><strong>Stempel / Unterschrift</strong></div></footer>
    </article>
  </main>;
}
