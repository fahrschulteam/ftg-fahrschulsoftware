"use client";
// Datensicherung: Stand der Nachtsicherung und der Abholung durch den Büro-PC (Einstellungen) sowie
// ein Warnhinweis auf dem Dashboard, wenn etwas nicht stimmt (abschaltbar).
import { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, HardDriveDownload, Cloud, Monitor } from "lucide-react";
import type { BackupStatus } from "@/lib/backup-status";
import { Switch } from "@/components/ui/switch";

const fmt = (iso: string) => (iso ? new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" }) : "–");
const mb = (bytes: number) => `${Math.round(bytes / 1048576).toLocaleString("de-DE")} MB`;
const dateLabel = (id: string) => new Date(`${id}T12:00:00`).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });

function useBackupStatus() {
  const [status, setStatus] = useState<BackupStatus | null>(null), [error, setError] = useState("");
  const load = () => fetch("/api/backup-status", { cache: "no-store" }).then(async (r) => { const j = await r.json() as BackupStatus & { error?: string }; if (!r.ok) throw Error(j.error); setStatus(j); }).catch((e) => setError(e instanceof Error && e.message ? e.message : "Sicherungsstand konnte nicht geladen werden."));
  useEffect(() => { void load(); }, []);
  return { status, setStatus, error, reload: load };
}
const Icon = ({ level }: { level: BackupStatus["level"] }) => level === "ok" ? <CheckCircle2 size={22} /> : level === "warn" ? <AlertTriangle size={22} /> : <XCircle size={22} />;

/** Hinweis oben auf dem Dashboard – nur bei Problemen und wenn eingeschaltet. */
export function BackupWarning({ onOpen }: { onOpen?: () => void }) {
  const { status } = useBackupStatus();
  if (!status || status.level === "ok" || !status.warningEnabled) return null;
  return <div className={`backup-warning is-${status.level}`} role="alert"><Icon level={status.level} /><div><strong>{status.headline}</strong><span>{status.detail} Details: Einstellungen → Datensicherung.</span></div>{onOpen && <button type="button" className="secondary-button" onClick={onOpen}>Details</button>}</div>;
}

/** Einstellungen → Datensicherung */
export default function BackupStatusPanel() {
  const { status, setStatus, error } = useBackupStatus();
  const [saving, setSaving] = useState(false);
  async function toggle(on: boolean) {
    if (!status) return; setSaving(true);
    const r = await fetch("/api/backup-status", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ warningEnabled: on }) });
    setSaving(false); if (r.ok) setStatus({ ...status, warningEnabled: on });
  }
  if (error) return <p className="record-note" role="alert">{error}</p>;
  if (!status) return <p className="record-note">Sicherungsstand wird geladen …</p>;
  return <div className="backup-status">
    <section className={`backup-status-head is-${status.level}`}><Icon level={status.level} /><div><strong>{status.headline}</strong><span>{status.detail}</span></div></section>
    <div className="backup-status-grid">
      <article className="detail-card"><header><Cloud size={18} /><h3>Nachtsicherung</h3></header><p><strong>{status.latest ? fmt(status.latest.completedAt) : "–"}</strong><span>täglich ab 01:00 Uhr in der Cloudflare-Ablage (EU) · die 10 neuesten bleiben</span></p></article>
      <article className="detail-card"><header><Monitor size={18} /><h3>Abholung durch den Büro-PC</h3></header><p><strong>{status.lastPickup ? fmt(status.lastPickup.at) : "noch nicht vermerkt"}</strong><span>Sicherungsordner auf dem Büro-PC · täglich 05:30 Uhr oder nach dem Einschalten</span></p></article>
    </div>
    <article className="detail-card backup-status-list"><header><HardDriveDownload size={18} /><h3>Vorhandene Sicherungen</h3></header>
      <table><thead><tr><th>Sicherung</th><th>Erstellt</th><th>Größe</th><th>Vom Büro-PC abgeholt</th></tr></thead>
        <tbody>{status.backups.map((b) => <tr key={b.id}><td>{dateLabel(b.id)}</td><td>{fmt(b.completedAt)}</td><td>{mb(b.bytes)}</td><td>{b.pickedUpAt ? <span className="backup-pill is-ok">{fmt(b.pickedUpAt)}</span> : <span className="backup-pill">noch nicht</span>}</td></tr>)}</tbody></table>
    </article>
    <label className="backup-status-switch"><Switch checked={status.warningEnabled} disabled={saving} onCheckedChange={(v) => void toggle(Boolean(v))} /><span><strong>Warnung auf dem Dashboard</strong><small>Erscheint, wenn die Nachtsicherung ausbleibt oder der Büro-PC seit über 3 Tagen nichts abgeholt hat.</small></span></label>
  </div>;
}
