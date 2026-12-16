"use client";
import SearchableSelect from '@/components/searchable-select';

import { useEffect, useState } from "react";
import { Clock3, Printer, QrCode, RefreshCw, Smartphone, Tablet, Trash2, Users } from "lucide-react";
import { openAccessPrintWindow, printAccessSheets, type AccessSheet } from "@/lib/instructor-access-print";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

type Staff = { id: string; firstName: string; lastName: string; role: string; status: string };
type Device = { id: string; staffId: string; instructorName: string; name: string; deviceType: string; createdAt: string; lastSeenAt: string };
type Pairing = { pairingId: string; qrCode: string; connectUrl: string; expiresAt: string; instructorName: string };

const dateTime = (value: string) => new Date(value).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });

export default function DeviceManagement({ staff, afterSave }: { staff: Staff[]; afterSave: (text: string) => Promise<void> }) {
  const instructors = staff.filter((person) => person.role === "Fahrlehrer" && person.status === "aktiv");
  const [staffId, setStaffId] = useState(instructors[0]?.id || "");
  const [devices, setDevices] = useState<Device[]>([]);
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [busy, setBusy] = useState(false);
  const [validity, setValidity] = useState("unlimited");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/mobile-devices");
    const payload = await response.json() as { devices?: Device[]; error?: string };
    if (response.ok) setDevices(payload.devices || []); else setError(payload.error || "Geräte konnten nicht geladen werden.");
  }
  useEffect(() => { void load(); }, []);

  async function createPairing() {
    setBusy(true); setError(""); setPairing(null);
    const response = await fetch("/api/mobile-devices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ staffId, validity }) });
    const payload = await response.json() as Pairing & { error?: string };
    if (response.ok) setPairing(payload); else setError(payload.error || "QR-Code konnte nicht erstellt werden.");
    setBusy(false);
  }

  function printPairing() {
    if (!pairing) return;
    const win = openAccessPrintWindow();
    if (!win) { setError("Das Druckfenster wurde vom Browser blockiert. Bitte Pop-ups für diese Seite erlauben."); return; }
    void printAccessSheets(win, [pairing]);
  }

  async function printAll() {
    const win = openAccessPrintWindow();
    if (!win) { setError("Das Druckfenster wurde vom Browser blockiert. Bitte Pop-ups für diese Seite erlauben."); return; }
    setBusy(true); setError(""); setPairing(null);
    const sheets: AccessSheet[] = [];
    const failed: string[] = [];
    for (const person of instructors) {
      const response = await fetch("/api/mobile-devices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ staffId: person.id, validity }) });
      const payload = await response.json() as Pairing & { error?: string };
      if (response.ok) sheets.push(payload); else failed.push(`${person.firstName} ${person.lastName}`);
    }
    setBusy(false);
    if (!sheets.length) { win.close(); setError("Es konnten keine Zugangsdaten erstellt werden."); return; }
    await printAccessSheets(win, sheets);
    setError(failed.length ? `Zugangsdaten für ${sheets.length} Fahrlehrer erstellt. Nicht möglich für: ${failed.join(", ")}.` : `Zugangsdaten für alle ${sheets.length} Fahrlehrer erstellt – je Fahrlehrer ein Blatt.`);
  }

  async function remove(id: string) {
    const response = await fetch("/api/mobile-devices", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
    const payload = await response.json() as { error?: string };
    if (response.ok) { await load(); await afterSave("Das Gerät wurde getrennt und hat keinen Zugriff mehr."); }
    else setError(payload.error || "Gerät konnte nicht getrennt werden.");
  }
  async function revokePairing() {
    if (!pairing) return;
    const response = await fetch("/api/mobile-devices", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ pairingId: pairing.pairingId }) });
    if (response.ok) { setPairing(null); setError("QR-Code deaktiviert."); }
    else setError("QR-Code konnte nicht deaktiviert werden.");
  }

  return <div className="device-management">
    <section className="core-card device-pairing-card"><div className="device-pairing-copy"><div className="settings-icon"><QrCode size={22} /></div><div><h3>Neues Gerät verbinden</h3></div></div><div className="device-pairing-controls"><label className="field-label">Fahrlehrer<SearchableSelect className="form-control" value={staffId} onChange={(event) => { setStaffId(event.target.value); setPairing(null); }}><option value="">Bitte auswählen</option>{instructors.map((person) => <option key={person.id} value={person.id}>{person.lastName}, {person.firstName}</option>)}</SearchableSelect></label><label className="field-label">QR-Code gültig<SearchableSelect className="form-control" value={validity} onChange={(event) => { setValidity(event.target.value); setPairing(null); }}><option value="unlimited">Ohne Ablauf</option><option value="10m">10 Minuten</option><option value="1d">1 Tag</option><option value="7d">7 Tage</option></SearchableSelect></label><button className="primary-button" disabled={!staffId || busy} onClick={() => void createPairing()}><QrCode size={18} /> {busy ? "Wird erstellt …" : "QR-Code erzeugen"}</button><AlertDialog><AlertDialogTrigger asChild><button className="secondary-button" disabled={!instructors.length || busy}><Users size={18} /> Alle Fahrlehrer drucken</button></AlertDialogTrigger><AlertDialogContent size="sm"><AlertDialogHeader><AlertDialogTitle>Zugangsdaten für alle Fahrlehrer drucken?</AlertDialogTitle><AlertDialogDescription>Für alle {instructors.length} aktiven Fahrlehrer wird ein neuer QR-Code ({validity === "unlimited" ? "ohne Ablauf" : validity === "10m" ? "10 Minuten gültig" : validity === "1d" ? "1 Tag gültig" : "7 Tage gültig"}) erstellt und je Fahrlehrer ein A4-Blatt mit Anleitung gedruckt. Noch nicht eingelöste ältere QR-Codes werden dabei ungültig. Bereits verbundene Handys bleiben verbunden.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Abbrechen</AlertDialogCancel><AlertDialogAction onClick={() => void printAll()}>Erstellen und drucken</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></div>{error && <p className="core-message" role="alert">{error}</p>}{pairing && <div className="device-qr-result"><img src={pairing.qrCode} alt={`QR-Code für ${pairing.instructorName}`} /><div><span>Zuordnung für</span><strong>{pairing.instructorName}</strong><p><Clock3 size={16} /> Einmaliger QR-Code: {pairing.expiresAt.startsWith("9999-") ? "ohne Ablauf" : `gültig bis ${dateTime(pairing.expiresAt)}`}</p><button className="primary-button" onClick={printPairing}><Printer size={17} /> Zugangsdaten drucken</button><button className="secondary-button" onClick={() => void navigator.clipboard.writeText(pairing.connectUrl).then(() => setError("Verbindungslink kopiert.")).catch(() => setError("Kopieren nicht möglich."))}>Verbindungslink kopieren</button><button className="secondary-button" onClick={() => void revokePairing()}>QR-Code deaktivieren</button></div></div>}</section>
    <section className="core-card connected-devices"><div className="connected-devices-head"><div><h3>Verbundene Geräte</h3><p>{devices.length} {devices.length === 1 ? "Gerät ist" : "Geräte sind"} derzeit zugeordnet.</p></div><button className="secondary-button compact-icon-button" onClick={() => void load()}><RefreshCw size={17} /><span>Aktualisieren</span></button></div><div className="connected-device-list">{devices.map((device) => <article key={device.id}><div className="device-type-icon">{device.deviceType === "Tablet" ? <Tablet size={22} /> : <Smartphone size={22} />}</div><div><strong>{device.name}</strong><span>{device.instructorName}</span><small>Verbunden: {dateTime(device.createdAt)} · Letzter Zugriff: {dateTime(device.lastSeenAt)}</small></div><AlertDialog><AlertDialogTrigger asChild><button className="icon-button danger" aria-label={`${device.name} trennen`}><Trash2 size={17} /></button></AlertDialogTrigger><AlertDialogContent size="sm"><AlertDialogHeader><AlertDialogTitle>Gerät wirklich trennen?</AlertDialogTitle><AlertDialogDescription>{device.name} verliert sofort den Zugriff auf die Fahrlehrer-App von {device.instructorName}. Eine erneute Verbindung ist nur mit einem neuen QR-Code möglich.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Abbrechen</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void remove(device.id)}>Gerät trennen</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></article>)}{!devices.length && <div className="device-empty"><Smartphone size={30} /><strong>Noch keine Geräte verbunden</strong><span>Erzeuge oben den ersten QR-Code.</span></div>}</div></section>
  </div>;
}
