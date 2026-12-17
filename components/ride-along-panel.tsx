"use client";
import { useCallback, useEffect, useState } from "react";
import { PenLine, Trash2, UserPlus, Users } from "lucide-react";
import SignaturePad from "@/app/fahrlehrer/signature-pad";

// Beifahrer einer Fahrstunde (Bildungsmaßnahmen). Wird in der Fahrlehrer-App und im Terminfenster der Verwaltung genutzt.
type Api = <T>(url: string, method?: string, body?: unknown) => Promise<T>;
type Row = { id: string; studentId: string; studentName: string; studentNo: string; signedAt: string; status: string };
type Candidate = { id: string; firstName: string; lastName: string; studentNo: string; measureTitle: string; target: number };

export const fetchApi: Api = async <T,>(url: string, method = "GET", body?: unknown) => {
  const response = await fetch(url, { method, cache: "no-store", headers: body === undefined ? {} : { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Aktion fehlgeschlagen.");
  return data;
};

export default function RideAlongPanel({ appointmentId, appointmentDate, driverId, api, compact = false }: { appointmentId: string; appointmentDate: string; driverId?: string | null; api: Api; compact?: boolean }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [adding, setAdding] = useState(false);
  const [signing, setSigning] = useState<Row | null>(null);
  const [ink, setInk] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const load = useCallback(async () => {
    try { const r = await api<{ enabled: boolean; rideAlongs: Row[] }>(`/api/ride-alongs?appointmentId=${encodeURIComponent(appointmentId)}`); setEnabled(r.enabled !== false); setRows(r.rideAlongs || []); }
    catch { setEnabled(false); }
  }, [api, appointmentId]);
  useEffect(() => { if (appointmentId && !appointmentId.startsWith("offline_")) void load(); }, [appointmentId, load]);
  useEffect(() => {
    if (!adding || query.trim().length < 2) { setCandidates([]); return; }
    const timer = window.setTimeout(() => { api<{ candidates: Candidate[] }>(`/api/ride-alongs?candidates=${encodeURIComponent(query.trim())}`).then((r) => setCandidates((r.candidates || []).filter((c) => c.id !== driverId && !rows.some((row) => row.studentId === c.id)))).catch(() => setCandidates([])); }, 250);
    return () => window.clearTimeout(timer);
  }, [adding, query, api, driverId, rows]);
  async function run(task: () => Promise<void>, done: string) { setBusy(true); setMessage(""); try { await task(); await load(); setMessage(done); } catch (error) { setMessage(error instanceof Error ? error.message : "Aktion fehlgeschlagen."); } finally { setBusy(false); } }
  if (!enabled || !appointmentId || appointmentId.startsWith("offline_")) return null;
  return <section className={`ride-along-panel${compact ? " is-compact" : ""}`} aria-label="Beifahrer">
    <header><span className="ride-along-icon"><Users size={18} /></span><div><h3>Beifahrer</h3><small>{rows.length ? `${rows.length} eingetragen` : "Bildungsmaßnahme"}</small></div>{!adding && <button type="button" className="secondary-button" disabled={busy} onClick={() => { setAdding(true); setQuery(""); setMessage(""); }}><UserPlus size={16} /> Hinzufügen</button>}</header>
    {rows.length > 0 && <ul className="ride-along-list">{rows.map((row) => <li key={row.id}><div><strong>{row.studentName}</strong><small>{row.studentNo}{row.signedAt ? ` · unterschrieben am ${new Date(row.signedAt).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })}` : " · Unterschrift fehlt"}</small></div>{row.signedAt ? <span className="ride-along-ok">Bestätigt</span> : <div className="ride-along-actions"><button type="button" className="primary-button" disabled={busy || appointmentDate > today} title={appointmentDate > today ? "Erst am Tag der Fahrstunde möglich" : "Beifahrer unterschreiben lassen"} onClick={() => { setSigning(row); setInk(""); setMessage(""); }}><PenLine size={16} /> Unterschrift</button><button type="button" className="icon-button danger" aria-label={`${row.studentName} entfernen`} disabled={busy} onClick={() => void run(() => api("/api/ride-alongs", "DELETE", { id: row.id }), `${row.studentName} wurde entfernt.`)}><Trash2 size={16} /></button></div>}</li>)}</ul>}
    {!rows.length && !adding && <p className="ride-along-empty">Kein Beifahrer eingetragen.</p>}
    {adding && <div className="ride-along-add"><label className="field-label">Teilnehmer suchen<input className="form-control" autoFocus value={query} placeholder="Name oder Schülernummer" onChange={(e) => setQuery(e.target.value)} /></label>
      {query.trim().length >= 2 && <ul className="ride-along-candidates">{candidates.length ? candidates.map((c) => <li key={c.id}><button type="button" disabled={busy} onClick={() => void run(async () => { await api("/api/ride-alongs", "POST", { appointmentId, studentId: c.id }); setAdding(false); setQuery(""); }, `${c.firstName} ${c.lastName} fährt als Beifahrer mit.`)}><strong>{c.lastName}, {c.firstName}</strong><small>{c.studentNo}{c.measureTitle ? ` · ${c.measureTitle}` : ""}{c.target ? ` · Soll ${c.target} Beifahrten` : ""}</small></button></li>) : <li className="ride-along-none">Kein Teilnehmer einer Bildungsmaßnahme gefunden.</li>}</ul>}
      <button type="button" className="secondary-button" onClick={() => setAdding(false)}>Abbrechen</button></div>}
    {signing && <div className="ride-along-sign"><p><strong>{signing.studentName}</strong> bestätigt mit der Unterschrift, bei dieser Fahrstunde als Beifahrer mitgefahren zu sein.</p><SignaturePad label="Unterschrift des Beifahrers" value={ink} onChange={setInk} /><div className="ride-along-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => setSigning(null)}>Abbrechen</button><button type="button" className="primary-button" disabled={busy || !ink} onClick={() => void run(async () => { await api("/api/ride-alongs", "PUT", { id: signing.id, signature: ink }); setSigning(null); }, "Beifahrt bestätigt.")}>Bestätigen</button></div></div>}
    {message && <p className="ride-along-message" role="status">{message}</p>}
  </section>;
}
