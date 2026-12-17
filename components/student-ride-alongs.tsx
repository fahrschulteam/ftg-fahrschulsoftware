"use client";
import { useEffect, useState } from "react";
import { Printer, Users } from "lucide-react";

// Schülerakte: Fortschritt der Beifahrten (Bildungsmaßnahme) mit Nachweis zum Drucken.
type Entry = { id: string; appointmentDate: string; startTime: string; endTime: string; status: string; instructor: string; vehicle: string; driverName: string; signedAt: string; counted: boolean };
type Data = { enabled: boolean; target: number; done: number; minutes: number; measureTitle: string; measureId: string; entries: Entry[] };
const day = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });

export default function StudentRideAlongs({ studentId }: { studentId: string }) {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => { fetch(`/api/ride-alongs?studentId=${encodeURIComponent(studentId)}`, { cache: "no-store" }).then((r) => r.json() as Promise<Data>).then(setData).catch(() => setData(null)); }, [studentId]);
  if (!data || data.enabled === false || (!data.measureId && !data.target && !data.entries?.length)) return null;
  const percent = data.target ? Math.min(100, Math.round(data.done / data.target * 100)) : 0;
  return <section className="detail-card ride-along-progress" aria-label="Beifahrten">
    <div className="ride-along-progress-head"><span className="ride-along-icon"><Users size={18} /></span><div><h3 style={{ margin: 0 }}>Beifahrten (Bildungsmaßnahme)</h3><small>{data.measureTitle || "Soll in den Stammdaten hinterlegen"}</small></div>
      <div className="ride-along-count">{data.done}<small> von {data.target || "–"}</small></div>
      <a className="secondary-button" href={`/beifahrten/${encodeURIComponent(studentId)}`} target="_blank" rel="noreferrer"><Printer size={16} /> Nachweis drucken</a></div>
    {data.target > 0 && <div className="ride-along-bar" aria-label={`${data.done} von ${data.target} Beifahrten`}><span style={{ width: `${percent}%` }} /></div>}
    {!data.target && <p className="record-note">Noch kein Soll hinterlegt: Stammdaten → AZAV-Maßnahme → „Beifahrten (Soll)“.</p>}
    {data.entries.length ? <table className="ride-along-table"><thead><tr><th>Datum</th><th>Zeit</th><th>Fahrschüler am Steuer</th><th>Fahrlehrer · Fahrzeug</th><th>Status</th></tr></thead><tbody>{data.entries.map((e) => <tr key={e.id}><td>{day(e.appointmentDate)}</td><td>{e.startTime}–{e.endTime}</td><td>{e.driverName || "—"}</td><td>{[e.instructor, e.vehicle].filter(Boolean).join(" · ") || "—"}</td><td>{e.counted ? "✓ bestätigt" : e.signedAt ? "nicht gewertet (abgesagt)" : ["abgesagt", "nicht_erschienen"].includes(e.status) ? "abgesagt" : "Unterschrift fehlt"}</td></tr>)}</tbody></table> : <p className="record-note">Noch keine Beifahrt eingetragen. Der Fahrlehrer trägt den Teilnehmer in einer Fahrstunde unter „Beifahrer“ ein.</p>}
  </section>;
}
