"use client";
import { useEffect, useState } from "react";
import { Mail, ShieldCheck, UserPlus, UserX } from "lucide-react";

type Person = { email: string; name?: string; createdBy?: string; createdAt?: string; hasPassword: boolean; devices: number; lastSeenAt: string };
type Data = { owners: Person[]; users: Person[]; canManage: boolean; mailError?: string; error?: string };
const date = (v: string) => v ? new Date(v).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "";
const status = (p: Person) => !p.hasPassword ? "Einladung offen – noch kein Passwort" : p.devices ? `aktiv · ${p.devices} Gerät${p.devices === 1 ? "" : "e"}${p.lastSeenAt ? " · zuletzt " + date(p.lastSeenAt) : ""}` : "Passwort festgelegt · gerade nicht angemeldet";

// Einstellungen → Büro-Zugänge: wer darf die Schülerverwaltung benutzen?
export default function OfficeUsersAdmin() {
  const [data, setData] = useState<Data | null>(null), [name, setName] = useState(""), [email, setEmail] = useState(""), [sendMail, setSendMail] = useState(true);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [error, setError] = useState("");
  useEffect(() => { let active = true; fetch("/api/office-users", { cache: "no-store" }).then(async r => { const j = await r.json() as Data; if (!active) return; if (r.ok) setData(j); else setError(j.error || "Büro-Zugänge konnten nicht geladen werden."); }).catch(() => { if (active) setError("Büro-Zugänge konnten nicht geladen werden."); }); return () => { active = false; }; }, []);
  async function call(method: "POST" | "DELETE", body: object, ok: string) {
    setBusy(true); setMsg(""); setError("");
    try {
      const r = await fetch("/api/office-users", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json() as Data; if (!r.ok) throw Error(j.error || "Aktion fehlgeschlagen.");
      setData(j); setMsg(j.mailError ? `${ok} Die E-Mail konnte aber nicht verschickt werden (${j.mailError}).` : ok); return true;
    } catch (e) { setError((e as Error).message); return false; } finally { setBusy(false); }
  }
  async function add() { if (await call("POST", { email, name, sendMail }, sendMail ? `${name || email} ist freigegeben. Die Einladungs-Mail ist unterwegs (Link 7 Tage gültig).` : `${name || email} ist freigegeben. Die Person kann sich über „Passwort vergessen?“ selbst einen Link schicken.`)) { setName(""); setEmail(""); } }
  async function resend(p: Person) { await call("POST", { email: p.email, name: p.name, resend: true }, `Neue Einladung an ${p.email} verschickt.`); }
  async function remove(p: Person) { if (!confirm(`Zugang für ${p.name || p.email} wirklich sperren?\n\nDie Person wird sofort auf allen Geräten abgemeldet und kann sich nicht mehr anmelden.`)) return; await call("DELETE", { email: p.email }, `Zugang für ${p.name || p.email} gesperrt.`); }
  const row = (p: Person, owner: boolean) => <li key={p.email}>
    <span><strong>{p.name || p.email}</strong><small>{p.name ? p.email + " · " : ""}{owner ? "Hauptzugang · " : ""}{status(p)}</small></span>
    {!owner && data?.canManage && <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {!p.hasPassword && <button className="secondary-button" disabled={busy} onClick={() => void resend(p)}><Mail size={16} /> Einladung erneut senden</button>}
      <button className="secondary-button" disabled={busy} onClick={() => void remove(p)}><UserX size={16} /> Zugang sperren</button>
    </span>}
  </li>;
  return <section className="detail-card office-device-connect">
    <h2><ShieldCheck size={18} aria-hidden="true" /> Büro-Zugänge</h2>
    <p>Wer hier steht, kann die Schülerverwaltung mit E-Mail und Passwort benutzen.</p>
    {!data && !error && <p>Wird geladen …</p>}
    {data && <>
      {data.canManage ? <div style={{ marginBottom: 16 }}>
        <h3>Person hinzufügen</h3>
        <div className="form-grid">
          <label className="field-label">Name<input className="form-control" value={name} onChange={e => setName(e.target.value)} placeholder="z. B. Anna Muster" /></label>
          <label className="field-label">E-Mail<input className="form-control" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="anna.muster@fahrschulteam.info" /></label>
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}><input type="checkbox" checked={sendMail} onChange={e => setSendMail(e.target.checked)} /> Einladungs-Mail zum Passwort-Festlegen senden</label>
        <button className="primary-button" style={{ marginTop: 10 }} disabled={busy || !email.includes("@")} onClick={() => void add()}><UserPlus size={17} /> Zugang freigeben</button>
      </div> : <p><small>Zugänge vergeben oder sperren können nur die Hauptzugänge.</small></p>}
      <h3>In der App freigegeben</h3>
      {data.users.length ? <ul className="office-device-list">{data.users.map(p => row(p, false))}</ul> : <p>Noch niemand – oben hinzufügen.</p>}
      <h3 style={{ marginTop: 16 }}>Hauptzugänge (fest in Cloudflare hinterlegt)</h3>
      <ul className="office-device-list">{data.owners.map(p => row(p, true))}</ul>
    </>}
    {msg && <p role="status">{msg}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
