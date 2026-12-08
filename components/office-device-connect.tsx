"use client";
import { useEffect, useState } from "react";
import { KeyRound, LogOut, QrCode, Smartphone, Trash2 } from "lucide-react";

type Device = { id: string; email: string; name: string; userAgent: string; createdAt: string; lastSeenAt: string };
type Pairing = { qrCode: string; connectUrl: string; expiresAt: string; email: string };
const dateTime = (v: string) => v ? new Date(v).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "–";

// Büro-Handy einmal per QR-Code verbinden – danach ohne erneute Anmeldung nutzbar.
export default function OfficeDeviceConnect() {
  const [devices, setDevices] = useState<Device[]>([]), [pairing, setPairing] = useState<Pairing | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [me, setMe] = useState<{ email: string; hasPassword: boolean } | null>(null), [pw, setPw] = useState(""), [pw2, setPw2] = useState(""), [pwMsg, setPwMsg] = useState("");
  useEffect(() => { let active = true; fetch("/api/office-auth/password", { cache: "no-store" }).then(async r => { if (r.ok && active) setMe(await r.json()); }).catch(() => {}); return () => { active = false; }; }, []);
  async function savePassword() { setPwMsg(""); if (pw !== pw2) { setPwMsg("Die beiden Passwörter stimmen nicht überein."); return; } setBusy(true); try { const r = await fetch("/api/office-auth/password", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw }) }); const j = await r.json() as { error?: string }; if (!r.ok) throw Error(j.error || "Speichern fehlgeschlagen."); setPw(""); setPw2(""); setPwMsg("Passwort gespeichert. Ab jetzt können Sie sich mit E-Mail und Passwort anmelden."); setMe(m => m ? { ...m, hasPassword: true } : m); } catch (e) { setPwMsg((e as Error).message); } finally { setBusy(false); } }
  async function logout() { if (!confirm("Auf diesem Gerät abmelden?")) return; await fetch("/api/office-auth/logout", { method: "POST" }); window.location.href = "/anmelden"; }
  async function load() { const r = await fetch("/api/office-devices", { cache: "no-store" }); const j = await r.json() as { devices?: Device[]; error?: string }; if (r.ok) setDevices(j.devices || []); else setError(j.error || "Geräte konnten nicht geladen werden."); }
  useEffect(() => { let active = true; fetch("/api/office-devices", { cache: "no-store" }).then(async r => { const j = await r.json() as { devices?: Device[]; error?: string }; if (!active) return; if (r.ok) setDevices(j.devices || []); else setError(j.error || "Geräte konnten nicht geladen werden."); }).catch(() => { if (active) setError("Geräte konnten nicht geladen werden."); }); return () => { active = false; }; }, []);
  async function create() { setBusy(true); setError(""); setPairing(null); try { const r = await fetch("/api/office-devices", { method: "POST" }); const j = await r.json() as Pairing & { error?: string }; if (!r.ok) throw Error(j.error || "QR-Code konnte nicht erstellt werden."); setPairing(j); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  async function remove(d: Device) { if (!confirm(`„${d.name}“ (${d.email}) wirklich abmelden? Das Gerät muss sich danach neu anmelden.`)) return; setBusy(true); try { const r = await fetch("/api/office-devices", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: d.id }) }); if (!r.ok) throw Error("Abmelden fehlgeschlagen."); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  return <>
  <section className="detail-card office-device-connect">
    <h2><KeyRound size={18} aria-hidden="true" /> Mein Zugang</h2>
    {me ? <p>Angemeldet als <strong>{me.email}</strong>. {me.hasPassword ? "Ein Passwort ist festgelegt." : "Noch kein Passwort festgelegt – bitte jetzt festlegen, dann klappt die Anmeldung ohne Cloudflare-Code."}</p> : <p>Anmeldestatus wird geladen …</p>}
    <div className="form-grid"><label className="field-label">{me?.hasPassword ? "Neues Passwort" : "Passwort festlegen"} (mind. 10 Zeichen)<input className="form-control" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></label><label className="field-label">Passwort wiederholen<input className="form-control" type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} /></label></div>
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}><button className="primary-button" disabled={busy || pw.length < 10} onClick={() => void savePassword()}><KeyRound size={17} /> Passwort speichern</button><button className="secondary-button" onClick={() => void logout()}><LogOut size={17} /> Auf diesem Gerät abmelden</button></div>
    {pwMsg && <p role="status">{pwMsg}</p>}
  </section>
  <section className="detail-card office-device-connect">
    <h2><Smartphone size={18} aria-hidden="true" /> Schülerverwaltung aufs Handy</h2>
    <p>Handy einmal verbinden – danach öffnet sich die Schülerverwaltung ohne erneute Anmeldung. QR-Code mit der Handy-Kamera scannen; er gilt 10 Minuten und nur einmal.</p>
    <button className="primary-button" disabled={busy} onClick={() => void create()}><QrCode size={17} /> {busy ? "Wird erstellt …" : "Handy verbinden"}</button>
    {pairing && <div className="office-device-qr" style={{ marginTop: 16 }}>
      <img src={pairing.qrCode} alt="QR-Code zum Verbinden des Handys" width={240} height={240} />
      <p>Gültig bis {dateTime(pairing.expiresAt)} · verbunden als {pairing.email}</p>
      <p><small>Kein Scanner zur Hand? Diesen Link aufs Handy schicken: <code style={{ wordBreak: "break-all" }}>{pairing.connectUrl}</code></small></p>
    </div>}
    {error && <p role="alert">{error}</p>}
    <h3 style={{ marginTop: 20 }}>Angemeldete Geräte (alle Büro-Personen)</h3>
    {devices.length ? <ul className="office-device-list">{devices.map(d => <li key={d.id}><span><strong>{d.name}</strong><small>{d.email} · verbunden {dateTime(d.createdAt)} · zuletzt aktiv {dateTime(d.lastSeenAt)}</small></span><button className="secondary-button" disabled={busy} onClick={() => void remove(d)}><Trash2 size={16} /> Abmelden</button></li>)}</ul> : <p>Noch kein Gerät angemeldet.</p>}
  </section>
  </>;
}
