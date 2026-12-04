"use client";
import { useCallback, useEffect, useState } from "react";

type Alert = { studentId: string; name: string; studentNo: string; balanceCents: number; invoicedCents: number; draftCents: number; unbilledCents: number; requestedAt: string; requestedBy: string };
const money = (cents: number) => (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });

export default function InvoiceRequestPanel({ staffId }: { staffId?: string }) {
  const [alerts, setAlerts] = useState<Alert[]>([]), [error, setError] = useState(""), [busy, setBusy] = useState(""), [loaded, setLoaded] = useState(false);
  const reload = useCallback(async () => {
    try {
      const response = await fetch(`/api/invoice-requests${staffId ? `?staffId=${encodeURIComponent(staffId)}` : ""}`);
      const result = await response.json() as { alerts?: Alert[]; error?: string };
      if (!response.ok) throw new Error(result.error);
      setAlerts(result.alerts || []); setLoaded(true); setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Saldo konnte nicht geladen werden."); }
  }, [staffId]);
  useEffect(() => { void reload(); const timer = setInterval(() => { if (!document.hidden) void reload(); }, 30000); const focus = () => void reload(); window.addEventListener("focus", focus); return () => { clearInterval(timer); window.removeEventListener("focus", focus); }; }, [reload]);
  async function act(alert: Alert) {
    setBusy(alert.studentId); setError("");
    try {
      const response = await fetch("/api/invoice-requests", { method: staffId ? "POST" : "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ studentId: alert.studentId, staffId, requestedAt: alert.requestedAt }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error);
      await reload();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Anforderung konnte nicht gespeichert werden."); }
    finally { setBusy(""); }
  }
  if (staffId && loaded && !alerts.length && !error) return null;
  return <section className={`invoice-request-panel ${!staffId && loaded && !alerts.length && !error ? "invoice-request-empty" : ""}`} aria-label={staffId ? "Saldo-Hinweise" : "Rechnungsanforderungen"}>
    <div className="invoice-request-heading"><div><h2>{staffId ? "Saldo-Hinweise" : "Rechnungsanforderungen der Fahrlehrer"}</h2><p>{staffId ? "Bei mehr als 500 € Gesamtsaldo kannst du eine Rechnung beim Büro anfordern." : alerts.length ? `${alerts.length} offene Anforderungen · prüfen und Rechnung erstellen` : loaded ? "Keine offenen Anforderungen" : "Anforderungen werden geladen …"}</p></div><button className="secondary-button" onClick={() => void reload()}>Aktualisieren</button></div>
    {error && <p className="core-message core-message-error" role="alert">{error}</p>}
    {!loaded && !error && <p>Salden werden geladen …</p>}
    {alerts.map((alert) => <article className="invoice-request-card" key={alert.studentId}><div className="invoice-request-title"><a href={`/fahrschueler/${alert.studentId}?${staffId ? "from=mobile&" : ""}tab=payments`}><strong>{alert.name}</strong><small>{alert.studentNo}</small></a><div><span>Gesamtsaldo</span><strong>{money(alert.balanceCents)}</strong></div></div><p className="invoice-request-breakdown">Rechnungen abzüglich Zahlungen: {money(alert.invoicedCents)} · Entwürfe: {money(alert.draftCents)} · Noch nicht abgerechnet: {money(alert.unbilledCents)}</p>
      {alert.requestedAt && <p className="invoice-request-status" role="status">Rechnung angefordert · {new Date(alert.requestedAt).toLocaleString("de-DE")} · {alert.requestedBy}</p>}
      <div className="mobile-actions">{staffId ? <button className="primary-button" disabled={Boolean(alert.requestedAt) || Boolean(busy)} onClick={() => void act(alert)}>{busy === alert.studentId ? "Wird angefordert …" : alert.requestedAt ? "Bei der Verwaltung angefordert" : "Rechnung anfordern"}</button> : <><a className="secondary-button" href={`/fahrschueler/${alert.studentId}?tab=services`}>Leistungen prüfen</a><button className="primary-button" disabled={Boolean(busy)} onClick={() => void act(alert)}>{busy === alert.studentId ? "Wird gespeichert …" : "Als erledigt markieren"}</button></>}</div>
    </article>)}
  </section>;
}
