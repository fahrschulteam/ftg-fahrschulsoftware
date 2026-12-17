"use client";
import { ArrowLeft, Printer } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

// Nachweis der Beifahrten für Maßnahmeträger / Agentur für Arbeit (A4, FTG-Stil)
type Entry = { id: string; appointmentDate: string; startTime: string; endTime: string; status: string; instructor: string; vehicle: string; licenseClass: string; driverName: string; signedAt: string; counted: boolean; signature?: string };
type Data = { target: number; done: number; minutes: number; measureTitle: string; measureId: string; voucherNo: string; entries: Entry[]; error?: string };
type Student = { id: string; studentNo: string; firstName: string; lastName: string; birthDate: string };
const date = (value: string) => value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("de-DE") : "—";
const mins = (a: string, b: string) => { const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)); return Math.max(0, m(b) - m(a)); };

export default function RideAlongProofPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Data | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  useEffect(() => {
    fetch(`/api/ride-alongs?studentId=${encodeURIComponent(id)}&signatures=1`, { cache: "no-store" }).then((r) => r.json() as Promise<Data>).then(setData).catch(() => setData({ error: "Nachweis konnte nicht geladen werden." } as Data));
    fetch(`/api/students/${encodeURIComponent(id)}`, { cache: "no-store" }).then((r) => r.json() as Promise<{ student?: Student } & Student>).then((r) => setStudent(r.student || r)).catch(() => undefined);
  }, [id]);
  if (!data) return <main className="agreement-loading">Nachweis wird geladen …</main>;
  if (data.error) return <main className="agreement-loading">{data.error}</main>;
  const rows = data.entries.filter((e) => e.counted);
  const name = student ? `${student.firstName} ${student.lastName}` : "";
  return <main className="installment-agreement-page">
    <div className="agreement-actions no-print"><a href={`/fahrschueler/${encodeURIComponent(id)}`}><ArrowLeft size={17} /> Zur Schülerakte</a><span>A4 · nur bestätigte Beifahrten mit Unterschrift. Druckmaßstab 100 %, Browser-Kopf-/Fußzeilen aus.</span><button onClick={() => window.print()}><Printer size={17} /> Drucken / als PDF sichern</button></div>
    <article className="agreement-paper agreement-din-sheet ride-proof">
      <header className="agreement-letterhead"><img src="/ftg-logo.jpg" alt="Fahrschulteam" /><div><strong>Fahrschulteam Thorsten Gels</strong><span>Nachweis Beifahrten · {student?.studentNo || ""}</span></div></header>
      <div className="agreement-title"><p>Bildungsmaßnahme · Nachweis</p><h1>Nachweis der Beifahrten</h1><span>Stand {new Date().toLocaleDateString("de-DE")}</span></div>
      <div className="agreement-party"><span>Teilnehmer</span><strong>{name || "—"}</strong>{student?.birthDate && <span>geboren am {date(student.birthDate)} · Schüler-Nr. {student.studentNo}</span>}<span>Maßnahme: <strong>{data.measureTitle || "—"}</strong>{data.measureId ? ` (${data.measureId})` : ""}{data.voucherNo ? ` · Bildungsgutschein ${data.voucherNo}` : ""}</span></div>
      <div className="agreement-summary"><div><span>Soll</span><strong>{data.target || "—"} Beifahrten</strong></div><div><span>Nachgewiesen</span><strong>{data.done} Beifahrten</strong></div><div><span>Dauer gesamt</span><strong>{Math.floor(data.minutes / 60)} Std. {data.minutes % 60} Min.</strong></div></div>
      <table className="ride-proof-table"><thead><tr><th>Nr.</th><th>Datum</th><th>Zeit</th><th>Dauer</th><th>Klasse · Fahrzeug</th><th>Fahrlehrer</th><th>Unterschrift Teilnehmer</th></tr></thead>
        <tbody>{rows.length ? rows.map((e, i) => <tr key={e.id}><td>{i + 1}</td><td>{date(e.appointmentDate)}</td><td>{e.startTime}–{e.endTime}</td><td>{mins(e.startTime, e.endTime)} Min.</td><td>{[e.licenseClass, e.vehicle].filter(Boolean).join(" · ") || "—"}</td><td>{e.instructor || "—"}</td><td>{e.signature ? <img src={e.signature} alt={`Unterschrift vom ${date(e.signedAt)}`} /> : "—"}<small>{date(e.signedAt)}</small></td></tr>) : <tr><td colSpan={7}>Noch keine bestätigten Beifahrten.</td></tr>}</tbody></table>
      <p className="ride-proof-note">Der Teilnehmer hat an den aufgeführten Fahrstunden als Beifahrer teilgenommen und dies jeweils am Tag der Fahrt mit seiner Unterschrift auf dem Fahrlehrer-Gerät bestätigt. Abgesagte Fahrstunden werden nicht gewertet.</p>
      <footer className="agreement-signatures"><div><span>Ort, Datum</span><i /><strong>Fahrschulteam Thorsten Gels · Stempel / Unterschrift</strong></div><div><span>Ort, Datum</span><i /><strong>Unterschrift Teilnehmer{name ? ` · ${name}` : ""}</strong></div></footer>
    </article>
  </main>;
}
