"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

type CashEntry = { id: string; entryDate: string; amountCents: number; receiptNo: string; description: string; note: string };
type Meta = { invoiceNo?: string; customer?: string; customerAddress?: string; allocationCents?: number; creditCents?: number };
const euro = (value = 0) => (value / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const date = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("de-DE");

export default function CashReceiptPage() {
  const params = useParams<{ id: string }>();
  const [entry, setEntry] = useState<CashEntry | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { fetch("/api/cashbook").then((response) => response.json() as Promise<{ entries?: CashEntry[] }>).then((result: { entries?: CashEntry[] }) => setEntry(result.entries?.find((item) => item.id === params.id) || null)).finally(() => setLoading(false)); }, [params.id]);
  if (loading) return <main className="agreement-loading">Quittung wird geladen …</main>;
  if (!entry) return <main className="agreement-loading">Die Quittung wurde nicht gefunden.</main>;
  let meta: Meta = {}; try { meta = JSON.parse(entry.note || "{}"); } catch { meta = {}; }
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
