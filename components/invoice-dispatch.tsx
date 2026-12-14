"use client";
// Sammelversand nach dem Rechnungslauf: Entwürfe abhaken, freigeben und als E-Rechnung verschicken.
// Jede Rechnung wird einzeln an den Server geschickt – so bleibt der Fortschritt sichtbar und
// ein Fehler bei einem Schüler hält die übrigen nicht auf.
import { useEffect, useState } from "react";
import { CheckCircle2, Mail, MessageSquareText, Send, Smartphone, TriangleAlert } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { channelResultLabel, type ChannelResult, type InvoiceDispatchSettings } from "@/lib/invoice-dispatch";

type Draft = { id: string; invoiceNo: string; issueDate: string; grossAmountCents: number; recipient: string; studentName: string; studentNo: string; email: string; phone: string; smsReady: boolean };
type Outcome = { id: string; invoiceNo: string; studentName: string; grossAmountCents: number; status?: string; email?: ChannelResult; portal?: ChannelResult; sms?: ChannelResult; error?: string; failure?: string };

const money = (cents: number) => (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const deDate = (iso: string) => iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "";

function Chip({ ok, children }: { ok: boolean | null; children: React.ReactNode }) {
  return <span className={ok === null ? "dispatch-chip dispatch-chip-off" : ok ? "candidate-reason dispatch-chip" : "candidate-warning dispatch-chip"}>{children}</span>;
}
function ResultChip({ label, value }: { label: string; value?: ChannelResult }) {
  if (!value) return null;
  const text = value === "fehlt" ? (label === "SMS" ? "keine Handynummer" : "keine E-Mail-Adresse") : channelResultLabel[value];
  return <Chip ok={value === "aus" ? null : value === "versendet"}>{label}: {text}</Chip>;
}

export default function InvoiceDispatchPanel({ refreshKey, onDone }: { refreshKey: number; onDone?: () => Promise<void> }) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [settings, setSettings] = useState<InvoiceDispatchSettings | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      const r = await fetch("/api/invoice-dispatch", { cache: "no-store" });
      const j = await r.json() as { drafts?: Draft[]; settings?: InvoiceDispatchSettings; error?: string };
      if (!r.ok) throw Error(j.error || "Rechnungsentwürfe konnten nicht geladen werden.");
      setDrafts(j.drafts ?? []); setSettings(j.settings ?? null);
      setSelection((j.drafts ?? []).map((d) => d.id));
      setError("");
    } catch (e) { setError((e as Error).message); }
  }
  // Neu laden, sobald der Rechnungslauf neue Entwürfe angelegt hat.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [refreshKey]);

  const running = progress !== null && progress.done < progress.total;
  const chosen = drafts.filter((d) => selection.includes(d.id));
  const allChosen = drafts.length > 0 && chosen.length === drafts.length;
  const missingMail = chosen.filter((d) => !d.email).length;

  async function start() {
    setConfirming(false); setOutcomes([]); setError("");
    const list = chosen; const results: Outcome[] = [];
    setProgress({ done: 0, total: list.length });
    for (const [index, draft] of list.entries()) {
      const base = { id: draft.id, invoiceNo: draft.invoiceNo, studentName: draft.studentName, grossAmountCents: draft.grossAmountCents };
      try {
        const r = await fetch("/api/invoice-dispatch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ invoiceId: draft.id }) });
        const j = await r.json() as Omit<Outcome, "id" | "studentName" | "grossAmountCents"> & { error?: string };
        results.push(r.ok ? { ...base, ...j } : { ...base, error: j.error || "Nicht verarbeitet." });
      } catch { results.push({ ...base, error: "Keine Verbindung – bitte später erneut versuchen." }); }
      setOutcomes([...results]); setProgress({ done: index + 1, total: list.length });
    }
    // Ergebnisliste bleibt stehen; Rechnungsliste und Kennzahlen der App leise im Hintergrund aktualisieren.
    await load();
    await onDone?.().catch(() => undefined);
  }

  const sentMail = outcomes.filter((o) => o.email === "versendet").length;
  const sentSms = outcomes.filter((o) => o.sms === "versendet").length;
  const problems = outcomes.filter((o) => o.error || o.email === "fehlgeschlagen" || o.email === "fehlt" || o.sms === "fehlgeschlagen" || o.sms === "unklar" || o.sms === "fehlt");

  return <section className="core-card invoice-candidates invoice-dispatch" aria-busy={running}>
    <div className="billing-tool-head">
      <div>
        <h2>Entwürfe freigeben und versenden</h2>
        <p>{drafts.length === 1 ? "1 Rechnungsentwurf" : `${drafts.length} Rechnungsentwürfe`}. Abgehakte Rechnungen werden freigegeben (danach nur noch per Storno änderbar) und als E-Rechnung verschickt.</p>
      </div>
      {drafts.length > 0 && <button className="primary-button" disabled={running || !chosen.length || !settings} onClick={() => setConfirming(true)}>
        <Send size={16} /> {chosen.length} freigeben und versenden
      </button>}
    </div>

    {settings && <div className="dispatch-channels" aria-label="Versandwege">
      <Chip ok={settings.email ? true : null}><Mail size={13} /> E-Mail mit E-Rechnung {settings.email ? "an" : "aus"}</Chip>
      <Chip ok={settings.portal ? true : null}><Smartphone size={13} /> Hinweis in der Fahrschüler-App {settings.portal ? "an" : "aus"}</Chip>
      <Chip ok={settings.sms ? true : null}><MessageSquareText size={13} /> SMS {settings.sms ? "an" : "aus"}</Chip>
      <small>Ändern unter Einstellungen → Automatische Nachrichten</small>
    </div>}

    {confirming && <div className="dispatch-confirm" role="alertdialog" aria-label="Versand bestätigen">
      <TriangleAlert size={20} />
      <div>
        <strong>{chosen.length} Rechnungen über zusammen {money(chosen.reduce((s, d) => s + d.grossAmountCents, 0))} jetzt endgültig freigeben und versenden?</strong>
        <span>Nach der Freigabe sind die Rechnungen „Offen“ und DATEV-bereit. Ein Zurück zum Entwurf gibt es nicht mehr.{settings?.email && missingMail > 0 ? ` ${missingMail} ${missingMail === 1 ? "Rechnung hat" : "Rechnungen haben"} keine E-Mail-Adresse und ${missingMail === 1 ? "wird" : "werden"} nur freigegeben – bitte per Post versenden.` : ""}</span>
      </div>
      <div className="dispatch-confirm-actions">
        <button className="secondary-button" onClick={() => setConfirming(false)}>Abbrechen</button>
        <button className="primary-button" onClick={() => void start()}><CheckCircle2 size={16} /> Ja, freigeben und versenden</button>
      </div>
    </div>}

    {progress && <div className="dispatch-progress" role="status">
      <div><strong>{running ? `Wird versendet: ${progress.done} von ${progress.total}` : `Fertig: ${progress.total - outcomes.filter((o) => o.error).length} von ${progress.total} freigegeben`}</strong>
        {!running && <span>{sentMail} E-Mails · {sentSms} SMS verschickt{problems.length ? ` · ${problems.length} mit Hinweis (unten rot markiert)` : " · alles in Ordnung"}</span>}</div>
      <div className="dispatch-progress-bar"><i style={{ width: `${progress.total ? progress.done / progress.total * 100 : 0}%` }} /></div>
    </div>}

    {error && <p className="record-note" role="alert">{error}</p>}

    {outcomes.length > 0 && <div className="candidate-list dispatch-results">
      {outcomes.map((o) => <div className={`candidate-row dispatch-row ${o.error ? "candidate-blocked" : ""}`} key={o.id}>
        {o.error ? <TriangleAlert size={17} className="dispatch-icon-bad" /> : <CheckCircle2 size={17} className="dispatch-icon-ok" />}
        <div><strong>{o.studentName}</strong><span>{o.invoiceNo}</span></div>
        <div><strong>{money(o.grossAmountCents)}</strong><span>{o.error ? "nicht freigegeben" : o.status === "bezahlt" ? "freigegeben · mit Guthaben bezahlt" : "freigegeben · offen"}</span></div>
        <div>{o.error ? <Chip ok={false}>{o.error}</Chip> : <><ResultChip label="E-Mail" value={o.email} /><ResultChip label="App" value={o.portal} /><ResultChip label="SMS" value={o.sms} />{o.failure && <span className="dispatch-failure">{o.failure}</span>}</>}</div>
      </div>)}
    </div>}

    {!running && drafts.length > 0 && <>
      <div className="candidate-head">
        <input type="checkbox" aria-label="Alle Entwürfe auswählen" checked={allChosen} onChange={(e) => setSelection(e.target.checked ? drafts.map((d) => d.id) : [])} />
        <span>Fahrschüler / Rechnung</span><span>Betrag</span><span>Versand</span>
      </div>
      <div className="candidate-list">
        {drafts.map((d) => <label className="candidate-row" key={d.id}>
          <input type="checkbox" checked={selection.includes(d.id)} onChange={(e) => setSelection(e.target.checked ? [...selection, d.id] : selection.filter((id) => id !== d.id))} />
          <div><strong>{d.studentName}{d.studentNo ? ` · ${d.studentNo}` : ""}</strong><span>{d.invoiceNo} · {d.recipient}</span></div>
          <div><strong>{money(d.grossAmountCents)}</strong><span>Rechnung vom {deDate(d.issueDate)}</span></div>
          <div>
            {settings?.email !== false && <Chip ok={Boolean(d.email)}>{d.email ? `E-Mail: ${d.email}` : "Keine E-Mail-Adresse"}</Chip>}
            {settings?.sms !== false && <Chip ok={d.smsReady}>{d.smsReady ? "SMS möglich" : "Keine Handynummer"}</Chip>}
          </div>
        </label>)}
      </div>
    </>}
    {!running && !drafts.length && !outcomes.length && <p className="dispatch-empty">Keine Rechnungsentwürfe vorhanden. Nach „Entwürfe anlegen“ erscheinen sie hier.</p>}
  </section>;
}

// Schalter unter Einstellungen → Automatische Nachrichten
export function InvoiceDispatchSettingsCard() {
  const [settings, setSettings] = useState<InvoiceDispatchSettings | null>(null);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/invoice-dispatch?nur=einstellungen", { cache: "no-store" }).then(async (r) => { const j = await r.json() as { settings?: InvoiceDispatchSettings; error?: string }; if (!r.ok || !j.settings) throw Error(j.error || "Einstellungen konnten nicht geladen werden."); setSettings(j.settings); }).catch((e) => setError((e as Error).message));
  }, []);
  async function change(key: keyof InvoiceDispatchSettings, value: boolean) {
    if (!settings) return;
    const previous = settings; setSettings({ ...settings, [key]: value }); setSaving(key); setError("");
    try {
      const r = await fetch("/api/invoice-dispatch", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ [key]: value }) });
      const j = await r.json() as { error?: string };
      if (!r.ok) throw Error(j.error || "Einstellung konnte nicht gespeichert werden.");
    } catch (e) { setSettings(previous); setError((e as Error).message); }
    setSaving("");
  }
  const rows: { key: keyof InvoiceDispatchSettings; title: string; when: string; info: string }[] = [
    { key: "email", title: "E-Mail mit der Rechnung", when: "Beim Sammelversand nach dem Rechnungslauf.", info: "Die Rechnungs-PDF geht an die Rechnungs-E-Mail des Schülers (sonst an seine E-Mail). Die PDF ist zugleich E-Rechnung (ZUGFeRD), wenn sie unter Rechnungsangaben eingeschaltet ist." },
    { key: "portal", title: "Hinweis „Neue Rechnung“ in der Fahrschüler-App", when: "Beim Sammelversand nach dem Rechnungslauf.", info: "Der Schüler sieht auf der Startseite seiner App 30 Tage lang „Neue Rechnung“ mit Nummer und Betrag und kommt per Tipp zu „Leistungen & Finanzen“." },
    { key: "sms", title: "SMS an den Fahrschüler", when: "Beim Sammelversand nach dem Rechnungslauf.", info: "Kurze SMS: „Deine Rechnung … ist da“ mit Betrag. Braucht eine gültige Handynummer und Brevo-Guthaben; jede SMS kostet Guthaben." },
  ];
  return <section className="core-card output-settings-group" style={{ marginTop: 18 }}>
    <header><div><h2>Rechnungsversand nach dem Sammellauf</h2><p>Ab Werk eingeschaltet · gilt für „Entwürfe freigeben und versenden“</p></div></header>
    {error && <p className="record-note" role="alert" style={{ margin: 12 }}>{error}</p>}
    <div className="output-settings-list">{rows.map((row) => <div key={row.key}><span><strong>{row.title}</strong><small>{row.when}</small><small>{row.info}</small></span><Switch checked={Boolean(settings?.[row.key])} disabled={!settings || Boolean(saving)} onCheckedChange={(value) => void change(row.key, value)} aria-label={`${row.title} ein- oder ausschalten`} /></div>)}</div>
  </section>;
}
