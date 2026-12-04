"use client";
import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import "./legacy-history.css";
import { list, obj, str } from "@/lib/full-export";

type History = { available: boolean; sourceKey: string; trainings: Array<{ id: string; licenseClass: string; trainingType: string; startDate: string; endDate: string; contractDate: string; priceListName: string; trainingProgress: string; billingProgress: string }>; invoices: Array<{ id: string; invoiceNo: string; issueDate: string; amountCents: number; openCents: number; cancelled: boolean }>; payments: Array<{ id: string; bookingDate: string; amountCents: number; description: string }>; notes: Array<Record<string, unknown>>; raw: Record<string, unknown> };
const euro = (cents: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(cents / 100);
const historicalServices = [
  ["Grundbetraege", "Grundbetrag"], ["Lehrmittel", "Lehrmittel"], ["TuevGebuehren", "TÜV-Gebühr"],
  ["Vorstellungsentgelte", "Vorstellung"], ["Fahrstunden", "Fahrstunde"],
  ["Pruefungsfahrten", "Prüfungsfahrt"], ["SonstigeLeistungen", "Sonstige Leistung"],
] as const;
const date = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value.slice(8,10)}.${value.slice(5,7)}.${value.slice(0,4)}` : value || "—";
const count = (value: number, singular: string, plural: string) => `${value} ${value === 1 ? singular : plural}`;

function HistoryDisclosure({ title, detail, expanded, children }: { title: string; detail?: string; expanded?: boolean; children: ReactNode }) {
  return <details className="legacy-history-disclosure" open={expanded || undefined}>
    <summary><span>{title}</span>{detail && <small>{detail}</small>}<ChevronDown size={18} aria-hidden="true" /></summary>
    <div className="legacy-history-body">{children}</div>
  </details>;
}

export default function LegacyHistory({ studentId, mode = "history", expanded=false }: { studentId: string; expanded?: boolean; mode?: "history" | "summary" | "services" | "invoices" | "payments" }) {
  const [history, setHistory] = useState<History | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { let active = true; fetch(`/api/students/${studentId}/legacy`).then(async response => { if (!response.ok) throw Error("Altbestand konnte nicht geladen werden."); return response.json() as Promise<History>; }).then(result => { if (active) setHistory(result); }).catch(cause => { if (active) setError(String(cause)); }); return () => { active = false; }; }, [studentId]);
  if (error) return <p role="alert">{error}</p>;
  if (!history?.available) return null;
  const services = history.trainings.flatMap(training => {
    const billing = obj(JSON.parse(training.billingProgress));
    return historicalServices.flatMap(([key, label]) => list(billing[key]).map((entry, index) => ({
      id: `${training.id}:${key}:${index}`, licenseClass: training.licenseClass, kind: label,
      date: str(entry.Datum), description: str(entry.Bezeichnung || entry.Art || label),
      amount: Number(entry.Betrag), paid: entry.Bezahlt === true,
    })));
  });
  if (mode !== "history") return <section className="detail-card" style={{ padding: 20, marginTop: 20 }}>
    <h2>Übernommener Altbestand</h2>

    {mode === "summary" && <><p>{services.length} frühere Leistungen · {history.invoices.length} Rechnungen · {history.payments.length} Zahlungen</p></>}
    {mode === "services" && <div className="record-table-wrap"><table className="record-table"><thead><tr><th>Datum</th><th>Klasse</th><th>Leistung</th><th>Betrag</th><th>Angabe im Export</th></tr></thead><tbody>{services.map(row => <tr key={row.id}><td>{date(row.date)}</td><td>{row.licenseClass}</td><td>{row.description}<small> · {row.kind}</small></td><td>{Number.isFinite(row.amount) ? euro(Math.round(row.amount * 100)) : "—"}</td><td>{row.paid ? "Als bezahlt markiert" : "Nicht als bezahlt markiert"}</td></tr>)}{!services.length && <tr><td colSpan={5}>Keine früheren Leistungspositionen im Export.</td></tr>}</tbody></table></div>}
    {mode === "invoices" && <><div className="record-table-wrap"><table className="record-table"><thead><tr><th>Datum</th><th>Rechnung</th><th>Betrag</th><th>Offen beim Export</th><th>Status beim Export</th></tr></thead><tbody>{history.invoices.map(row => <tr key={row.id}><td>{date(row.issueDate)}</td><td>{row.invoiceNo}</td><td>{euro(row.amountCents)}</td><td>{euro(row.openCents)}</td><td>{row.cancelled ? "Storniert" : row.openCents > 0 ? "Damals offen" : "Damals ausgeglichen"}</td></tr>)}{!history.invoices.length && <tr><td colSpan={5}>Keine früheren Rechnungen im Export.</td></tr>}</tbody></table></div></>}
    {mode === "payments" && <><div className="record-table-wrap"><table className="record-table"><thead><tr><th>Datum</th><th>Betrag</th><th>Bezeichnung</th></tr></thead><tbody>{history.payments.map(row => <tr key={row.id}><td>{date(row.bookingDate)}</td><td>{euro(row.amountCents)}</td><td>{row.description || "—"}</td></tr>)}{!history.payments.length && <tr><td colSpan={3}>Keine früheren Zahlungen im Export.</td></tr>}</tbody></table></div></>}
  </section>;
  return <section className="detail-card legacy-history">
    <header className="legacy-history-head">
      <h2>Übernommener Altbestand</h2>
      <p>DEGENER-Schülernummer <strong>{history.sourceKey || "Nicht vorhanden"}</strong></p>
    </header>
    <div className="legacy-history-overview">
      <span>{count(history.trainings.length, "Ausbildung", "Ausbildungen")}</span>
      <span>{count(history.invoices.length, "Rechnung", "Rechnungen")}</span>
      <span>{count(history.payments.length, "Zahlung", "Zahlungen")}</span>
    </div>

    <HistoryDisclosure title="Ausbildungen und Ausbildungsstand" expanded={expanded}>
      {!history.trainings.length && <p className="legacy-history-note">Keine Ausbildungen im Export.</p>}
      {history.trainings.map(training => {
        const progress = obj(JSON.parse(training.trainingProgress));
        return <article className="legacy-history-training" key={training.id}>
          <h3><span className="legacy-history-class">Klasse {training.licenseClass}</span>{training.trainingType && <span>{training.trainingType}</span>}</h3>
          <dl className="legacy-history-facts">
            <div><dt>Ausbildungszeitraum</dt><dd>{date(training.startDate)} bis {training.endDate ? date(training.endDate) : "offen"}</dd></div>
            <div><dt>Vertragsabschluss</dt><dd>{training.contractDate ? date(training.contractDate) : "Nicht dokumentiert"}</dd></div>
            <div><dt>Preisliste</dt><dd>{training.priceListName || "Ohne Bezeichnung"}</dd></div>
          </dl>
          <div className="legacy-history-overview">
            <span>{count(list(progress.Theoriebesuche).length, "Theoriebesuch", "Theoriebesuche")}</span>
            <span>{count(list(progress.Fahrstunden).length, "Fahrstunde", "Fahrstunden")}</span>
            <span>{count(list(progress.Theoriepruefungen).length, "Theorieprüfung", "Theorieprüfungen")}</span>
            <span>{count(list(progress.Praxispruefungen).length, "Praxisprüfung", "Praxisprüfungen")}</span>
          </div>
          <HistoryDisclosure title="Ausbildungs- und Abrechnungsdaten">
            <pre>{JSON.stringify({ Ausbildungsstand: progress, Abrechnungsstand: JSON.parse(training.billingProgress) }, null, 2)}</pre>
          </HistoryDisclosure>
        </article>;
      })}
    </HistoryDisclosure>

    <HistoryDisclosure title="Alte Rechnungen und Zahlungen" expanded={expanded}>

      <div className="record-table-wrap">
        <table className="record-table legacy-history-table" aria-label="Alte Rechnungen">
          <thead><tr><th scope="col">Datum</th><th scope="col">Rechnung</th><th scope="col" className="legacy-history-amount">Betrag</th><th scope="col" className="legacy-history-amount">Offen beim Export</th></tr></thead>
          <tbody>{history.invoices.map(invoice => <tr key={invoice.id}>
            <td className="legacy-history-date">{date(invoice.issueDate)}</td>
            <td><strong>{invoice.invoiceNo}</strong>{invoice.cancelled && <small className="legacy-history-invoice-status">Storniert</small>}</td>
            <td className="legacy-history-amount">{euro(invoice.amountCents)}</td>
            <td className="legacy-history-amount">{euro(invoice.openCents)}</td>
          </tr>)}{!history.invoices.length && <tr><td colSpan={4}>Keine früheren Rechnungen im Export.</td></tr>}</tbody>
        </table>
      </div>
      <HistoryDisclosure title="Alte Zahlungen" detail={count(history.payments.length, "Eintrag", "Einträge")} expanded={expanded}>
        <div className="record-table-wrap">
          <table className="record-table legacy-history-table" aria-label="Alte Zahlungen">
            <thead><tr><th scope="col">Datum</th><th scope="col">Bezeichnung</th><th scope="col" className="legacy-history-amount">Betrag</th></tr></thead>
            <tbody>{history.payments.map(payment => <tr key={payment.id}>
              <td className="legacy-history-date">{date(payment.bookingDate)}</td><td>{payment.description || "Ohne Bezeichnung"}</td>
              <td className="legacy-history-amount">{euro(payment.amountCents)}</td>
            </tr>)}{!history.payments.length && <tr><td colSpan={3}>Keine früheren Zahlungen im Export.</td></tr>}</tbody>
          </table>
        </div>
      </HistoryDisclosure>
    </HistoryDisclosure>

    <HistoryDisclosure title="Alte Notizen und Quelldaten" detail={count(history.notes.length, "Notiz", "Notizen")} expanded={expanded}>
      {history.notes.length ? <ul className="legacy-history-notes">{history.notes.map((note, index) => <li key={index}>
        <strong>{date(str(note.Datum))}</strong><span>{str(note.Text || note.Bezeichnung || JSON.stringify(note))}</span>
      </li>)}</ul> : <p className="legacy-history-note">Keine früheren Notizen im Export.</p>}
      <HistoryDisclosure title="Vollständigen Originaldatensatz anzeigen">
        <pre>{JSON.stringify(history.raw, null, 2)}</pre>
      </HistoryDisclosure>
    </HistoryDisclosure>
  </section>;
}
