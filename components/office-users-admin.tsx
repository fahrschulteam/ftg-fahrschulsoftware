"use client";
import { useEffect, useState } from "react";
import { Crown, Lock, LockOpen, Mail, MailCheck, RefreshCw, Trash2, UserPlus, UserRound, Users } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

type Person = { email: string; name?: string; createdBy?: string; createdAt?: string; hasPassword: boolean; devices: number; lastSeenAt: string; blockedAt?: string; blockedBy?: string };
type Data = { owners: Person[]; users: Person[]; canManage: boolean; self?: string; mailError?: string; error?: string };
const date = (v: string) => v ? new Date(v).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "";
const status = (p: Person) => p.blockedAt ? `Gesperrt seit ${date(p.blockedAt)} – kein Zugriff` : !p.hasPassword ? "Einladung offen – noch kein Passwort festgelegt" : p.devices ? `Aktiv auf ${p.devices} Gerät${p.devices === 1 ? "" : "en"}${p.lastSeenAt ? " · letzter Zugriff " + date(p.lastSeenAt) : ""}` : "Passwort festgelegt · zurzeit nicht angemeldet";

/** Wer darf die Schülerverwaltung benutzen? Hinzufügen (mit Einladungs-Mail) und sperren. */
export default function OfficeUsersAdmin() {
  const [data, setData] = useState<Data | null>(null), [name, setName] = useState(""), [email, setEmail] = useState(""), [sendMail, setSendMail] = useState(true);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  async function load() { const r = await fetch("/api/office-users", { cache: "no-store" }); const j = await r.json() as Data; if (r.ok) setData(j); else setMsg(j.error || "Büro-Zugänge konnten nicht geladen werden."); }
  useEffect(() => { let active = true; fetch("/api/office-users", { cache: "no-store" }).then(async r => { const j = await r.json() as Data; if (!active) return; if (r.ok) setData(j); else setMsg(j.error || "Büro-Zugänge konnten nicht geladen werden."); }).catch(() => { if (active) setMsg("Büro-Zugänge konnten nicht geladen werden."); }); return () => { active = false; }; }, []);
  async function call(method: "POST" | "PATCH" | "DELETE", body: object, ok: string) {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/office-users", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json() as Data; if (!r.ok) throw Error(j.error || "Aktion fehlgeschlagen.");
      setData(j); setMsg(j.mailError ? `${ok} Die E-Mail konnte aber nicht verschickt werden (${j.mailError}).` : ok); return true;
    } catch (e) { setMsg((e as Error).message); return false; } finally { setBusy(false); }
  }
  async function add() { if (await call("POST", { email, name, sendMail }, sendMail ? `${name || email} ist freigegeben. Die Einladungs-Mail ist unterwegs (Link 7 Tage gültig).` : `${name || email} ist freigegeben. Den Link holt sich die Person auf der Anmeldeseite über „Passwort vergessen?“.`)) { setName(""); setEmail(""); } }
  const row = (p: Person, owner: boolean) => { const who = p.name || p.email, self = p.email === data?.self; return <article key={p.email} className={p.blockedAt ? "office-user-blocked" : undefined}>
    <div className="device-type-icon">{p.blockedAt ? <Lock size={22} /> : owner ? <Crown size={22} /> : <UserRound size={22} />}</div>
    <div><strong>{who}</strong><span>{p.name ? p.email : owner ? "Hauptzugang" : ""}{p.name && owner ? " · Hauptzugang" : ""}{self ? " · Sie" : ""}</span><small>{status(p)}</small></div>
    {data?.canManage && !self && <div className="office-user-actions">
      {!p.hasPassword && !p.blockedAt && <button className="icon-button" aria-label={`Einladung an ${p.email} erneut senden`} title="Einladung erneut senden" disabled={busy} onClick={() => void call("POST", { email: p.email, name: p.name, resend: true }, `Neue Einladung an ${p.email} verschickt.`)}><Mail size={17} /></button>}
      {p.blockedAt
        ? <button className="secondary-button compact-icon-button" title="Sperre aufheben" disabled={busy} onClick={() => void call("PATCH", { email: p.email, blocked: false }, `${who} ist wieder freigeschaltet und kann sich mit dem bisherigen Passwort anmelden.`)}><LockOpen size={17} /><span>Entsperren</span></button>
        : <AlertDialog><AlertDialogTrigger asChild><button className="secondary-button compact-icon-button" title="Zugang sperren" disabled={busy}><Lock size={17} /><span>Sperren</span></button></AlertDialogTrigger><AlertDialogContent size="sm"><AlertDialogHeader><AlertDialogTitle>{who} sperren?</AlertDialogTitle><AlertDialogDescription>{who} wird sofort auf allen Geräten abgemeldet und kann sich nicht mehr anmelden. Das Passwort bleibt gespeichert – über „Entsperren“ ist der Zugang jederzeit wieder aktiv.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Abbrechen</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void call("PATCH", { email: p.email, blocked: true }, `${who} ist gesperrt und auf allen Geräten abgemeldet.`)}>Sperren</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>}
      {!owner && <AlertDialog><AlertDialogTrigger asChild><button className="icon-button danger" aria-label={`Zugang für ${who} löschen`} title="Zugang löschen" disabled={busy}><Trash2 size={17} /></button></AlertDialogTrigger><AlertDialogContent size="sm"><AlertDialogHeader><AlertDialogTitle>{who} endgültig löschen?</AlertDialogTitle><AlertDialogDescription>Der Zugang wird komplett entfernt: Freigabe, Passwort und alle angemeldeten Geräte. Für einen neuen Zugang muss die Person erneut freigegeben werden. Die Daten in der Schülerverwaltung bleiben erhalten.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Abbrechen</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void call("DELETE", { email: p.email }, `Zugang für ${who} gelöscht.`)}>Endgültig löschen</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>}
    </div>}
  </article>; };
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
      <p className="office-users-note"><b>Sperren</b> nimmt den Zugriff sofort weg und lässt sich jederzeit wieder aufheben. <b>Löschen</b> entfernt den Zugang endgültig. Hauptzugänge sind fest in Cloudflare hinterlegt: Sie lassen sich sperren, aber nicht löschen. Den eigenen Zugang und den letzten aktiven Hauptzugang kann niemand sperren – so sperrt sich niemand versehentlich aus.</p>
    </section>
  </>;
}
