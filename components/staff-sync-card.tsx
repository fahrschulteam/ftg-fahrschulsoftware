"use client";
// Einstellungen → Team: Mitarbeiter aus der Fahrschulverwaltung übernehmen (Ein/Aus) mit letztem Abgleich.
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import FeatureSwitchCard from "@/components/feature-switch-card";

type Report = { at: string; received: number; created: string[]; updated: string[]; skipped: number };
export default function StaffSyncCard() {
  const [enabled, setEnabled] = useState<boolean | null>(null), [last, setLast] = useState<Report | null>(null), [saving, setSaving] = useState(false), [error, setError] = useState("");
  useEffect(() => { fetch("/api/staff-sync", { cache: "no-store" }).then((r) => r.json() as Promise<{ enabled?: boolean; last?: Report | null }>).then((r) => { setEnabled(r.enabled !== false); setLast(r.last || null); }).catch(() => setError("Einstellung konnte nicht geladen werden.")); }, []);
  async function change(value: boolean) { setSaving(true); setError(""); const r = await fetch("/api/staff-sync", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ enabled: value }) }); setSaving(false); if (r.ok) setEnabled(value); else setError("Einstellung konnte nicht gespeichert werden."); }
  const lastText = last ? `Letzter Abgleich ${new Date(last.at).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })}: ${last.created.length} neu, ${last.updated.length} geändert` : "Noch kein Abgleich gelaufen.";
  return <div className="staff-sync-card">
    <FeatureSwitchCard icon={<RefreshCw size={20} />} title="Mitarbeiter aus der Fahrschulverwaltung" where="Team · automatisch bei jeder Änderung und täglich" on={enabled} disabled={saving} onChange={(v) => void change(v)}
      text="Neue Mitarbeiter, Name, E-Mail, Telefon und Rolle kommen aus der Fahrschulverwaltung."
      points={["Klassen, Monatsstunden, Standorte und Geräte werden hier gepflegt", "Austritte werden hier gepflegt (Status inaktiv)", "Beim Umbenennen werden Termine und Fahrzeugbuchungen mitgezogen", lastText]} />
    {last && (last.created.length > 0 || last.updated.length > 0) && <details className="staff-sync-details"><summary>Änderungen des letzten Abgleichs</summary><ul>{last.created.map((n) => <li key={"c" + n}><strong>Neu:</strong> {n}</li>)}{last.updated.map((n) => <li key={"u" + n}><strong>Geändert:</strong> {n}</li>)}</ul></details>}
    {error && <p className="record-note" role="alert">{error}</p>}
  </div>;
}
