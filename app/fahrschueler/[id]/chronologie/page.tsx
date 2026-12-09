"use client";
// Druckansicht der Chronologie als Nachweis (FTG-Briefkopf, alle Schreiben/E-Mails mit Wortlaut ausgeklappt).
import { use, useEffect, useState } from "react";
import { TimelineProofView } from "@/components/student-timeline";
import { timelineCategories, type TimelineEntry } from "@/lib/student-timeline";

const euro = (c: number) => (c / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const when = (at: string) => { const d = new Date(at); const day = d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }); return at.endsWith("T12:00:00") ? day : `${day}, ${d.toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" })} Uhr`; };
type Data = { generatedAt: string; student: { studentNo: string; name: string; birthDate: string }; timeline: TimelineEntry[] };
export default function TimelinePrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), [data, setData] = useState<Data | null>(null), [error, setError] = useState("");
  const [filter, setFilter] = useState("alle"), [search, setSearch] = useState("");
  useEffect(() => { const q = new URLSearchParams(location.search); setFilter(q.get("filter") || "alle"); setSearch(q.get("suche") || ""); fetch(`/api/students/${encodeURIComponent(id)}/timeline`, { cache: "no-store" }).then(async r => { const j = await r.json() as Data & { error?: string }; if (!r.ok) throw Error(j.error); setData(j); }).catch(e => setError((e as Error).message || "Chronologie konnte nicht geladen werden.")); }, [id]);
  if (!data) return <main className="timeline-print"><p>{error || "Chronologie wird geladen …"}</p></main>;
  const needle = search.toLocaleLowerCase("de-DE");
  const rows = data.timeline.filter(e => (filter === "alle" || e.category === filter) && (!needle || [e.title, e.detail, e.proof?.recipient, e.proof?.content, e.proof?.subject].join(" ").toLocaleLowerCase("de-DE").includes(needle)));
  const scope = filter === "alle" ? "alle Vorgänge" : timelineCategories.find(c => c.key === filter)?.label || filter;
  return <main className="timeline-print">
    <div className="timeline-print-actions no-print"><a href={`/fahrschueler/${encodeURIComponent(id)}#akte-timeline`}>Zurück zur Schülerakte</a><button className="primary-button" onClick={() => window.print()}>Drucken / als PDF speichern</button></div>
    <header className="timeline-print-head"><img src="/ftg-logo.jpg" alt="Fahrschulteam" /><div>Fahrschulteam Thorsten Gels<br />Rheiner Straße 158 · 49809 Lingen (Ems)<br />0591 51403 · lingen@fahrschulteam.info</div></header>
    <h1>Chronologie der Schülerakte</h1>
    <table className="timeline-print-facts"><tbody>
      <tr><th>Fahrschüler</th><td>{data.student.name}{data.student.birthDate ? `, geb. ${new Date(data.student.birthDate + "T12:00:00").toLocaleDateString("de-DE")}` : ""}</td></tr>
      <tr><th>Schülernummer</th><td>{data.student.studentNo}</td></tr>
      <tr><th>Umfang</th><td>{scope}{search ? ` · Suche „${search}“` : ""} · {rows.length} Einträge</td></tr>
      <tr><th>Erstellt am</th><td>{new Date(data.generatedAt).toLocaleString("de-DE", { timeZone: "Europe/Berlin" })} Uhr aus der FTG Schülerverwaltung</td></tr>
    </tbody></table>
    <ol className="timeline-print-list">{rows.map(e => <li key={e.id}>
      <div className="timeline-print-row"><time>{when(e.at)}</time><span>{timelineCategories.find(c => c.key === e.category)?.label}</span><strong>{e.title}</strong>{typeof e.amountCents === "number" && <b>{euro(e.amountCents)}</b>}</div>
      {e.detail && <p className="timeline-detail">{e.detail}</p>}
      {e.proof && <TimelineProofView entry={{ ...e, proof: { ...e.proof, documentHref: "" } }} />}
    </li>)}</ol>
    <p className="timeline-print-foot">Die Angaben stammen aus den gespeicherten Datensätzen der FTG Schülerverwaltung. E-Mails sind mit dem Wortlaut, dem Empfänger und der Nachrichten-ID des Versanddienstes (Brevo) gespeichert; Briefe mit dem gespeicherten Wortlaut, Versanddatum und Bearbeiter.</p>
  </main>;
}
