"use client";
import { useEffect, useState } from "react";
import { QrCode, Smartphone, Trash2 } from "lucide-react";

type Device = { id: string; email: string; name: string; userAgent: string; createdAt: string; lastSeenAt: string };
type Pairing = { qrCode: string; connectUrl: string; expiresAt: string; email: string };
const dateTime = (v: string) => v ? new Date(v).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "–";

// Büro-Handy einmal per QR-Code verbinden – danach ohne erneute Anmeldung nutzbar.
export default function OfficeDeviceConnect() {
  const [devices, setDevices] = useState<Device[]>([]), [pairing, setPairing] = useState<Pairing | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function load() { const r = await fetch("/api/office-devices", { cache: "no-store" }); const j = await r.json() as { devices?: Device[]; error?: string }; if (r.ok) setDevices(j.devices || []); else setError(j.error || "Geräte konnten nicht geladen werden."); }
  useEffect(() => { let active = true; fetch("/api/office-devices", { cache: "no-store" }).then(async r => { const j = await r.json() as { devices?: Device[]; error?: string }; if (!active) return; if (r.ok) setDevices(j.devices || []); else setError(j.error || "Geräte konnten nicht geladen werden."); }).catch(() => { if (active) setError("Geräte konnten nicht geladen werden."); }); return () => { active = false; }; }, []);
  async function create() { setBusy(true); setError(""); setPairing(null); try { const r = await fetch("/api/office-devices", { method: "POST" }); const j = await r.json() as Pairing & { error?: string }; if (!r.ok) throw Error(j.error || "QR-Code konnte nicht erstellt werden."); setPairing(j); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  async function remove(d: Device) { if (!confirm(`„${d.name}“ wirklich abmelden? Das Handy muss danach neu verbunden werden.`)) return; setBusy(true); try { const r = await fetch("/api/office-devices", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: d.id }) }); if (!r.ok) throw Error("Abmelden fehlgeschlagen."); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  return <section className="detail-card office-device-connect">
    <h2><Smartphone size={18} aria-hidden="true" /> Schülerverwaltung aufs Handy</h2>
    <p>Handy einmal verbinden – danach öffnet sich die Schülerverwaltung ohne erneute Anmeldung. QR-Code mit der Handy-Kamera scannen; er gilt 10 Minuten und nur einmal.</p>
    <button className="primary-button" disabled={busy} onClick={() => void create()}><QrCode size={17} /> {busy ? "Wird erstellt …" : "Handy verbinden"}</button>
    {pairing && <div className="office-device-qr" style={{ marginTop: 16 }}>
      <img src={pairing.qrCode} alt="QR-Code zum Verbinden des Handys" width={240} height={240} />
      <p>Gültig bis {dateTime(pairing.expiresAt)} · verbunden als {pairing.email}</p>
      <p><small>Kein Scanner zur Hand? Diesen Link aufs Handy schicken: <code style={{ wordBreak: "break-all" }}>{pairing.connectUrl}</code></small></p>
    </div>}
    {error && <p role="alert">{error}</p>}
    <h3 style={{ marginTop: 20 }}>Verbundene Büro-Handys</h3>
    {devices.length ? <ul className="office-device-list">{devices.map(d => <li key={d.id}><span><strong>{d.name}</strong><small>{d.email} · verbunden {dateTime(d.createdAt)} · zuletzt aktiv {dateTime(d.lastSeenAt)}</small></span><button className="secondary-button" disabled={busy} onClick={() => void remove(d)}><Trash2 size={16} /> Abmelden</button></li>)}</ul> : <p>Noch kein Handy verbunden.</p>}
  </section>;
}
