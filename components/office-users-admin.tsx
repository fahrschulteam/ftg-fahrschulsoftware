"use client";
import { useEffect, useState } from "react";
import { Crown, Mail, MailCheck, RefreshCw, UserPlus, UserRound, UserX, Users } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

type Person = { email: string; name?: string; createdBy?: string; createdAt?: string; hasPassword: boolean; devices: number; lastSeenAt: string };
type Data = { owners: Person[]; users: Person[]; canManage: boolean; mailError?: string; error?: string };
const date = (v: string) => v ? new Date(v).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "";
const status = (p: Person) => !p.hasPassword ? "Einladung offen – noch kein Passwort festgelegt" : p.devices ? `Aktiv auf ${p.devices} Gerät${p.devices === 1 ? "" : "en"}${p.lastSeenAt ? " · letzter Zugriff " + date(p.lastSeenAt) : ""}` : "Passwort festgelegt · zurzeit nicht angemeldet";

/** Wer darf die Schülerverwaltung benutzen? Hinzufügen (mit Einladungs-Mail) und sperren. */
export default function OfficeUsersAdmin() {
  const [data, setData] = useState<Data | null>(null), [name, setName] = useState(""), [email, setEmail] = useState(""), [sendMail, setSendMail] = useState(true);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  async function load() { const r = await fetch("/api/office-users", { cache: "no-store" }); const j = await r.json() as Data; if (r.ok) setData(j); else setMsg(j.error || "Büro-Zugänge konnten nicht geladen werden."); }
  useEffect(() => { let active = true; fetch("/api/office-users", { cache: "no-store" }).then(async r => { const j = await r.json() as Data; if (!active) return; if (r.ok) setData(j); else setMsg(j.error || "Büro-Zugänge konnten nicht geladen werden."); }).catch(() => { if (active) setMsg("Büro-Zugänge konnten nicht geladen werden."); }); return () => { active = false; }; }, []);
  async function call(method: "POST" | "DELETE", body: object, ok: string) {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/office-users", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json() as Data; if (!r.ok) throw Error(j.error || "Aktion fehlgeschlagen.");
      setData(j); setMsg(j.mailError ? `${ok} Die E-Mail konnte aber nicht verschickt werden (${j.mailError}).` : ok); return true;
    } catch (e) { setMsg((e as Error).message); return false; } finally { setBusy(false); }
  }
  async function add() { if (await call("POST", { email, name, sendMail }, sendMail ? `${name || email} ist freigegeben. Die Einladungs-Mail ist unterwegs (Link 7 Tage gültig).` : `${name || email} ist freigegeben. Den Link holt sich die Person auf der Anmeldeseite über „Passwort vergessen?“.`)) { setName(""); setEmail(""); } }
  const row = (p: Person, owner: boolean) => <article key={p.email}>
    <div className="device-type-icon">{owner ? <Crown size={22} /> : <UserRound size={22} />}</div>
    <div><strong>{p.name || p.email}</strong><span>{p.name ? p.email : owner ? "Hauptzugang" : ""}{p.name && owner ? " · Hauptzugang" : ""}</span><small>{status(p)}</small></div>
    {!owner && data?.canManage && <>
      {!p.hasPassword && <button className="icon-button" aria-label={`Einladung an ${p.email} erneut senden`} title="Einladung erneut senden" disabled={busy} onClick={() => void call("POST", { email: p.email, name: p.name, resend: true }, `Neue Einladung an ${p.email} verschickt.`)}><Mail size={17} /></button>}
      <AlertDialog><AlertDialogTrigger asChild><button className="icon-button danger" aria-label={`Zugang für ${p.name || p.email} sperren`} title="Zugang sperren" disabled={busy}><UserX size={17} /></button></AlertDialogTrigger><AlertDialogContent size="sm"><AlertDialogHeader><AlertDialogTitle>Zugang sperren?</AlertDialogTitle><AlertDialogDescription>{p.name || p.email} wird sofort auf allen Geräten abgemeldet und kann sich nicht mehr anmelden. Passwort und Geräte werden gelöscht.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Abbrechen</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void call("DELETE", { email: p.email }, `Zugang für ${p.name || p.email} gesperrt.`)}>Zugang sperren</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </>}
  </article>;
  return <>
    {data?.canManage && <section className="core-card device-pairing-card">
      <div className="device-pairing-copy"><div className="settings-icon"><UserPlus size={22} /></div><div><h3>Person freigeben</h3><p>Die Person bekommt eine E-Mail, legt ihr Passwort fest und ist danach angemeldet.</p></div></div>
      <div className="device-pairing-controls">
        <label className="field-label">Name<input className="form-control" value={name} onChange={e => setName(e.target.value)} placeholder="z. B. Anna Muster" /></label>
        <label className="field-label">E-Mail<input className="form-control" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="anna.muster@fahrschulteam.info" /></label>
        <button className="primary-button" disabled={busy || !email.includes("@")} onClick={() => void add()}><UserPlus size={18} /> Freigeben</button>
      </div>
      <label className="office-users-mail"><input type="checkbox" checked={sendMail} onChange={e => setSendMail(e.target.checked)} /><MailCheck size={16} /> Einladungs-Mail senden</label>
    </section>}
    <section className="core-card connected-devices">
      <div className="connected-devices-head"><div><h3><Users size={18} /> Büro-Zugänge</h3><p>{data ? `${data.owners.length + data.users.length} Personen dürfen die Schülerverwaltung benutzen.` : "Wird geladen …"}{data && !data.canManage ? " Ändern können nur Hauptzugänge." : ""}</p></div><button className="secondary-button compact-icon-button" onClick={() => void load()}><RefreshCw size={17} /><span>Aktualisieren</span></button></div>
      {msg && <p className="core-message" role="status">{msg}</p>}
      {data && <div className="connected-device-list">
        {data.users.map(p => row(p, false))}
        {data.owners.map(p => row(p, true))}
      </div>}
      <p className="office-users-note">Hauptzugänge sind fest in Cloudflare hinterlegt und können hier nicht gesperrt werden – so sperrt sich niemand versehentlich aus.</p>
    </section>
  </>;
}
