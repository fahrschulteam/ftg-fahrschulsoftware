"use client";

import { useEffect, useState } from "react";
import { BookOpenCheck, CheckCircle2, CircleAlert, ExternalLink, KeyRound, ShieldCheck, Trash2 } from "lucide-react";

type Status = { configured: boolean; maskedKey: string; updatedAt?: string; unavailable?: boolean };

export default function ClickLearnSettings({ afterSave }: { afterSave: (text: string) => Promise<void> }) {
  const [status, setStatus] = useState<Status>({ configured: false, maskedKey: "" });
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/click-learn/settings", { cache: "no-store" });
    const result = await response.json() as Status & { error?: string };
    setStatus(result);
    if (!response.ok) setError(result.error || "Verbindungsstatus ist derzeit nicht verfügbar.");
  }
  useEffect(() => { void load(); }, []);

  async function save() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/click-learn/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ apiKey }) });
      const result = await response.json() as Status & { error?: string };
      if (!response.ok) throw new Error(result.error || "Speichern fehlgeschlagen.");
      setStatus(result); setApiKey("");
      await afterSave("CLICK-&-LEARN-API-Schlüssel wurde geschützt hinterlegt.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Speichern fehlgeschlagen."); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!confirm("CLICK-&-LEARN-Verbindung wirklich entfernen? Die Lernstände in den Schülerakten bleiben erhalten.")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/click-learn/settings", { method: "DELETE" });
      const result = await response.json() as Status & { error?: string };
      if (!response.ok) throw new Error(result.error || "Entfernen fehlgeschlagen.");
      setStatus(result);
      await afterSave("CLICK-&-LEARN-Verbindung wurde entfernt.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Entfernen fehlgeschlagen."); }
    finally { setBusy(false); }
  }

  return <div className="click-learn-settings">
    <section className="core-card click-learn-connection">
      <div className="click-learn-brand"><span><BookOpenCheck size={28} /></span><div><p>DEGENER</p><h2>CLICK &amp; LEARN 360°</h2><small>Lernstand mit der Fahrschulverwaltung verbinden</small></div></div>
      <div className={`click-learn-state ${status.configured ? "ready" : "pending"}`}>{status.configured ? <CheckCircle2 /> : <CircleAlert />}<div><strong>{status.configured ? "API-Schlüssel hinterlegt" : "Noch nicht eingerichtet"}</strong><span>{status.configured ? status.maskedKey : "Schlüssel aus CLICK & LEARN eintragen"}</span></div></div>
      <div className="click-learn-key-form"><label className="field-label"><span>API-Schlüssel</span><div className="click-learn-key-input"><KeyRound size={18} /><input className="form-control" type="password" autoComplete="new-password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={status.configured ? "Neuen Schlüssel eintragen" : "API-Schlüssel einfügen"} /></div></label><button className="primary-button" disabled={busy || apiKey.trim().length < 8} onClick={() => void save()}>{busy ? "Wird gespeichert …" : status.configured ? "Schlüssel ersetzen" : "Schlüssel speichern"}</button></div>
      {error && <p className="core-message core-message-error" role="alert">{error}</p>}
      <div className="click-learn-security"><ShieldCheck size={19} /></div>
      <div className="click-learn-actions"><a className="secondary-button" href="https://fahrschule.click-learn.info/" target="_blank" rel="noreferrer"><ExternalLink size={16} /> CLICK &amp; LEARN öffnen</a>{status.configured && <button className="secondary-button danger-button" disabled={busy} onClick={() => void remove()}><Trash2 size={16} /> Verbindung entfernen</button>}</div>
    </section>
    <section className="core-card click-learn-api-note"><CircleAlert size={21} /><div><h3>Technische Freigabe ausstehend</h3><p>Der Schlüssel kann bereits sicher hinterlegt und jeder Fahrschüler zugeordnet werden. Die automatische Synchronisierung startet, sobald DEGENER die API-Adresse und Feldbeschreibung bereitstellt. Bis dahin wird der Lernstand nachvollziehbar manuell gepflegt.</p><div className="click-learn-flow"><span>1 · Schlüssel</span><span>2 · Schüler zuordnen</span><span>3 · API freischalten</span><span>4 · Automatisch synchronisieren</span></div></div></section>
  </div>;
}
