"use client";
// Chronologie in der Schülerakte: alle Vorgänge mit Filter und aufklappbarem Nachweis (Wortlaut, Versanddaten).
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, FileText, Mail, Printer } from "lucide-react";
import { timelineCategories, type TimelineCategory, type TimelineEntry } from "@/lib/student-timeline";

const euro = (c: number) => (c / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const when = (at: string) => { const d = new Date(at); const day = d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }); return at.endsWith("T12:00:00") ? day : `${day}, ${d.toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" })} Uhr`; };
const label = (c: TimelineCategory) => timelineCategories.find(x => x.key === c)?.label || c;

export function TimelineProofView({ entry }: { entry: TimelineEntry }) {
  const p = entry.proof; if (!p) return null;
  const rows: [string, string][] = ([["Versandweg", p.channel], ["Empfänger", p.recipient], ["Status", p.status], ["Zugestellt", p.deliveredAt ? when(p.deliveredAt) : ""], ["Nachrichten-ID", p.providerMessageId], ["Bearbeitet von", p.actor], ["Vermerk", p.note]] as [string, string | undefined][]).filter((r): r is [string, string] => Boolean(r[1]));
  return <div className="timeline-proof">
    {rows.length > 0 && <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    {p.content && <div className="timeline-proof-content">{p.subject && <strong>Betreff: {p.subject}</strong>}<p>{p.content}</p></div>}
    {p.documentHref && <a className="secondary-button" href={p.documentHref} target="_blank" rel="noreferrer"><FileText size={15} />Schreiben öffnen</a>}
  </div>;
}

export default function StudentTimeline({ studentId }: { studentId: string }) {
  const [entries, setEntries] = useState<TimelineEntry[] | null>(null), [error, setError] = useState(""), [filter, setFilter] = useState<"alle" | TimelineCategory>("alle"), [search, setSearch] = useState(""), [open, setOpen] = useState<Set<string>>(new Set()), [limit, setLimit] = useState(60);
  async function load() { setError(""); try { const r = await fetch(`/api/students/${encodeURIComponent(studentId)}/timeline`, { cache: "no-store" }); const j = await r.json() as { timeline?: TimelineEntry[]; error?: string }; if (!r.ok || !j.timeline) throw Error(j.error || "Chronologie konnte nicht geladen werden."); setEntries(j.timeline); } catch (e) { setError((e as Error).message); } }
  useEffect(() => { void load(); }, [studentId]);
  const counts = useMemo(() => { const m = new Map<string, number>(); for (const e of entries || []) m.set(e.category, (m.get(e.category) || 0) + 1); return m; }, [entries]);
  const needle = search.trim().toLocaleLowerCase("de-DE");
  const shown = (entries || []).filter(e => (filter === "alle" || e.category === filter) && (!needle || [e.title, e.detail, e.proof?.recipient, e.proof?.content, e.proof?.subject].join(" ").toLocaleLowerCase("de-DE").includes(needle)));
  const toggle = (id: string) => setOpen(o => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  let lastMonth = "";
  return <div className="student-timeline">
    <div className="chrono-toolbar">
      <div className="chrono-filters" aria-label="Chronologie filtern">
        <button type="button" className={filter === "alle" ? "is-active" : ""} aria-pressed={filter === "alle"} onClick={() => setFilter("alle")}>Alle<span>{entries?.length || 0}</span></button>
        {timelineCategories.filter(c => counts.get(c.key)).map(c => <button type="button" key={c.key} className={filter === c.key ? "is-active" : ""} aria-pressed={filter === c.key} onClick={() => setFilter(c.key)}>{c.label}<span>{counts.get(c.key)}</span></button>)}
      </div>
      <div className="chrono-actions"><input className="form-control" type="search" placeholder="Suchen, z. B. Mahnung, E-Mail-Adresse …" value={search} onChange={e => setSearch(e.target.value)} /><a className="secondary-button" target="_blank" rel="noreferrer" href={`/fahrschueler/${encodeURIComponent(studentId)}/chronologie?filter=${filter}${needle ? "&suche=" + encodeURIComponent(search.trim()) : ""}`}><Printer size={16} />Als Nachweis drucken / PDF</a></div>
    </div>
    {error && <p role="alert">{error}</p>}
    {!entries && !error && <p className="record-note">Chronologie wird geladen …</p>}
    {entries && !shown.length && <p className="record-note">Keine Einträge für diese Auswahl.</p>}
    <ol className="timeline-list">{shown.slice(0, limit).map(e => {
      const month = new Date(e.at).toLocaleDateString("de-DE", { month: "long", year: "numeric", timeZone: "Europe/Berlin" }), head = month !== lastMonth; lastMonth = month;
      const expandable = Boolean(e.proof && (e.proof.content || e.proof.recipient || e.proof.actor || e.proof.documentHref)), isOpen = open.has(e.id);
      return <li key={e.id} className={`timeline-item cat-${e.category}${e.tone ? " tone-" + e.tone : ""}`}>
        {head && <h3 className="timeline-month">{month}</h3>}
        <div className="timeline-card">
          <span className="timeline-dot" aria-hidden="true">{e.category === "nachricht" || (e.category === "raten" && e.proof?.content) ? <Mail size={13} /> : null}</span>
          <div className="timeline-body">
            <div className="timeline-meta"><time dateTime={e.at}>{when(e.at)}</time><span className="timeline-badge">{label(e.category)}</span></div>
            <div className="timeline-title"><strong>{e.title}</strong>{typeof e.amountCents === "number" && <b className={e.amountCents < 0 ? "is-negative" : ""}>{euro(e.amountCents)}</b>}</div>
            {e.detail && <p className="timeline-detail">{e.detail}</p>}
            {expandable && <button type="button" className="timeline-toggle" aria-expanded={isOpen} onClick={() => toggle(e.id)}><ChevronDown size={15} />{isOpen ? "Nachweis ausblenden" : "Nachweis anzeigen"}</button>}
            {expandable && isOpen && <TimelineProofView entry={e} />}
          </div>
        </div>
      </li>;
    })}</ol>
    {shown.length > limit && <button type="button" className="secondary-button" onClick={() => setLimit(l => l + 100)}>Weitere {Math.min(100, shown.length - limit)} Einträge anzeigen ({shown.length - limit} übrig)</button>}
  </div>;
}
