"use client";
import { useEffect, useState } from "react";
import { Clock3, KeyRound, LogOut, Monitor, QrCode, RefreshCw, Smartphone, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

type Device = { id: string; email: string; name: string; userAgent: string; createdAt: string; lastSeenAt: string };
type Pairing = { qrCode: string; connectUrl: string; expiresAt: string; email: string };
const dateTime = (v: string) => v ? new Date(v).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "–";
const isPhone = (ua: string) => /iphone|android|mobile|ipad/i.test(ua);

/** Mein Zugang: eigenes Passwort festlegen/ändern, auf diesem Gerät abmelden. */
export function OfficeMyAccess() {
  const [me, setMe] = useState<{ email: string; hasPassword: boolean } | null>(null), [pw, setPw] = useState(""), [pw2, setPw2] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { let active = true; fetch("/api/office-auth/password", { cache: "no-store" }).then(async r => { if (r.ok && active) setMe(await r.json()); }).catch(() => {}); return () => { active = false; }; }, []);
  async function save() { setMsg(""); if (pw !== pw2) { setMsg("Die beiden Passwörter stimmen nicht überein."); return; } setBusy(true); try { const r = await fetch("/api/office-auth/password", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw }) }); const j = await r.json() as { error?: string }; if (!r.ok) throw Error(j.error || "Speichern fehlgeschlagen."); setPw(""); setPw2(""); setMsg("Passwort gespeichert."); setMe(m => m ? { ...m, hasPassword: true } : m); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); } }
  async function logout() { await fetch("/api/office-auth/logout", { method: "POST" }); window.location.href = "/anmelden"; }
  return <section className="core-card device-pairing-card">
    <div className="connected-devices-head">
      <div className="device-pairing-copy"><div className="settings-icon"><KeyRound size={22} /></div><div><h3>Mein Zugang</h3><p>{me ? <>Angemeldet als <strong>{me.email}</strong> · {me.hasPassword ? "Passwort ist festgelegt" : "noch kein Passwort festgelegt"}</> : "Wird geladen …"}</p></div></div>
      <AlertDialog><AlertDialogTrigger asChild><button className="secondary-button"><LogOut size={17} /> Abmelden</button></AlertDialogTrigger><AlertDialogContent size="sm"><AlertDialogHeader><AlertDialogTitle>Auf diesem Gerät abmelden?</AlertDialogTitle><AlertDialogDescription>Zum erneuten Öffnen brauchen Sie E-Mail und Passwort.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Abbrechen</AlertDialogCancel><AlertDialogAction onClick={() => void logout()}>Abmelden</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
    <div className="device-pairing-controls">
      <label className="field-label">{me?.hasPassword ? "Neues Passwort" : "Passwort festlegen"} (mind. 10 Zeichen)<input className="form-control" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></label>
      <label className="field-label">Passwort wiederholen<input className="form-control" type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} /></label>
      <button className="primary-button" disabled={busy || pw.length < 10} onClick={() => void save()}><KeyRound size={18} /> Speichern</button>
    </div>
    {msg && <p className="core-message" role="status">{msg}</p>}
  </section>;
}

/** Büro-Handy per QR-Code verbinden + Liste aller angemeldeten Büro-Geräte. */
export default function OfficeDeviceConnect() {
  const [devices, setDevices] = useState<Device[]>([]), [pairing, setPairing] = useState<Pairing | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function load() { try { const r = await fetch("/api/office-devices", { cache: "no-store" }); const j = await r.json() as { devices?: Device[]; error?: string }; if (r.ok) setDevices(j.devices || []); else setError(j.error || "Geräte konnten nicht geladen werden."); } catch { setError("Geräte konnten nicht geladen werden."); } }
  useEffect(() => { let active = true; fetch("/api/office-devices", { cache: "no-store" }).then(async r => { const j = await r.json() as { devices?: Device[]; error?: string }; if (!active) return; if (r.ok) setDevices(j.devices || []); else setError(j.error || "Geräte konnten nicht geladen werden."); }).catch(() => { if (active) setError("Geräte konnten nicht geladen werden."); }); return () => { active = false; }; }, []);
  async function create() { setBusy(true); setError(""); setPairing(null); try { const r = await fetch("/api/office-devices", { method: "POST" }); const j = await r.json() as Pairing & { error?: string }; if (!r.ok) throw Error(j.error || "QR-Code konnte nicht erstellt werden."); setPairing(j); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  async function remove(id: string) { setBusy(true); try { const r = await fetch("/api/office-devices", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) }); if (!r.ok) throw Error("Abmelden fehlgeschlagen."); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  return <>
    <section className="core-card device-pairing-card">
      <div className="connected-devices-head">
        <div className="device-pairing-copy"><div className="settings-icon"><QrCode size={22} /></div><div><h3>Schülerverwaltung aufs Handy</h3><p>Einmal scannen – danach öffnet sich die Schülerverwaltung auf dem Handy ohne erneute Anmeldung.</p></div></div>
        <button className="primary-button" disabled={busy} onClick={() => void create()}><QrCode size={18} /> {busy ? "Wird erstellt …" : "QR-Code erzeugen"}</button>
      </div>
      {pairing && <div className="device-qr-result"><img src={pairing.qrCode} alt="QR-Code zum Verbinden des Handys" /><div><span>Verbinden als</span><strong>{pairing.email}</strong><p><Clock3 size={16} /> Einmaliger QR-Code, gültig bis {dateTime(pairing.expiresAt)}</p><button className="secondary-button" onClick={() => void navigator.clipboard.writeText(pairing.connectUrl).then(() => setError("Link kopiert – nur an Ihr eigenes Handy schicken.")).catch(() => setError("Kopieren nicht möglich. Bitte QR-Code scannen."))}>Link kopieren</button></div></div>}
      {error && <p className="core-message" role="alert">{error}</p>}
    </section>
    <section className="core-card connected-devices">
      <div className="connected-devices-head"><div><h3>Angemeldete Büro-Geräte</h3><p>{devices.length} {devices.length === 1 ? "Gerät ist" : "Geräte sind"} angemeldet (alle Büro-Personen).</p></div><button className="secondary-button compact-icon-button" onClick={() => void load()}><RefreshCw size={17} /><span>Aktualisieren</span></button></div>
      <div className="connected-device-list">{devices.map(d => <article key={d.id}>
        <div className="device-type-icon">{isPhone(d.userAgent) ? <Smartphone size={22} /> : <Monitor size={22} />}</div>
        <div><strong>{d.name}</strong><span>{d.email}</span><small>Angemeldet: {dateTime(d.createdAt)} · Letzter Zugriff: {dateTime(d.lastSeenAt)}</small></div>
        <AlertDialog><AlertDialogTrigger asChild><button className="icon-button danger" aria-label={`${d.name} abmelden`} disabled={busy}><Trash2 size={17} /></button></AlertDialogTrigger><AlertDialogContent size="sm"><AlertDialogHeader><AlertDialogTitle>Gerät abmelden?</AlertDialogTitle><AlertDialogDescription>{d.name} ({d.email}) wird sofort abgemeldet und muss sich neu anmelden.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Abbrechen</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void remove(d.id)}>Abmelden</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      </article>)}{!devices.length && <div className="device-empty"><Smartphone size={30} /><strong>Noch kein Gerät angemeldet</strong></div>}</div>
    </section>
  </>;
}
