"use client";
// Praktische Prüfungsplanung als „Onepager“: jeder Prüfungsplatz ist eine Zeile
// mit Zeit, Klasse, Fahrschüler, Fahrlehrer und Ergebnis – ohne Schritte/Tabs.
import { useMemo, useRef, useState } from "react";
import { Check, FileCheck2, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import SearchableSelect from "@/components/searchable-select";
import { arrangeSlots, examClassOptions, slotEnd, type ExamSlot } from "@/lib/exam-slots";

type Student = { id: string; studentNo: string; firstName: string; lastName: string; status: string; branch: string; licenseClass: string; data: Record<string, unknown> };
type Staff = { id: string; firstName: string; lastName: string; role: string; status: string };
type Plan = { id: string; slots: ExamSlot[]; startTime: string; examDate: string; location: string; title: string; status: string; published: boolean; examType: string };
type Candidate = { slotId?: string | null; id: string; planId: string; studentId: string; licenseClass: string; position: number; startTime: string; durationMinutes: number; instructor: string; examResult: string; appointmentId?: string | null };

type Props = {
  plan: Plan; candidates: Candidate[]; students: Student[]; studentMap: Map<string, Student>; staff: Staff[]; busy: boolean; dirty: boolean;
  targets: Plan[];
  onSlots: (slots: ExamSlot[]) => void;
  onCandidate: (id: string, patch: Partial<Candidate>) => void;
  onAssign: (slotId: string, studentId: string) => void;
  onRemove: (candidate: Candidate) => void;
  onTransfer: (candidate: Candidate, targetId: string) => void;
  onPublish: () => void;
  onFinalize: () => void;
};

export function studentClassList(student: Student) {
  const saved = Array.isArray(student.data?.licenseClasses) ? student.data.licenseClasses.filter((value): value is string => typeof value === "string" && Boolean(value)) : [];
  return saved.length ? saved : [student.licenseClass];
}
const endOf = (start: string, minutes: number) => { if (!/^\d{2}:\d{2}$/.test(start) || !minutes) return "—"; const [h, m] = start.split(":").map(Number); const t = h * 60 + m + minutes; return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };

export default function PracticalExamDay({ plan, candidates, students, studentMap, staff, busy, dirty, targets, onSlots, onCandidate, onAssign, onRemove, onTransfer, onPublish, onFinalize }: Props) {
  const instructors = useMemo(() => staff.filter((person) => person.status === "aktiv" && person.role === "Fahrlehrer").sort((a, b) => a.lastName.localeCompare(b.lastName, "de-DE")), [staff]);
  const assigned = useMemo(() => new Set(candidates.map((candidate) => candidate.studentId)), [candidates]);
  const bySlot = useMemo(() => new Map(candidates.filter((c) => c.slotId).map((c) => [c.slotId as string, c])), [candidates]);
  const loose = candidates.filter((c) => !c.slotId || !plan.slots.some((slot) => slot.id === c.slotId));
  function change(next: ExamSlot[]) { try { onSlots(arrangeSlots(next, plan.startTime)); } catch { onSlots(next); } }
  function edit(id: string, patch: Partial<ExamSlot>) { change(plan.slots.map((slot) => slot.id === id ? { ...slot, ...patch } : slot)); }
  const minutes = plan.slots.reduce((n, s) => n + s.durationMinutes, 0);
  const results = candidates.filter((c) => c.examResult === "bestanden").length;

  function row(slot: ExamSlot | null, index: number, candidate?: Candidate) {
    const start = slot ? slot.startTime : candidate?.startTime ?? "";
    const duration = slot ? slot.durationMinutes : candidate?.durationMinutes ?? 0;
    const end = slot ? (() => { try { return slotEnd(slot); } catch { return "—"; } })() : endOf(start, duration);
    const locked = Boolean(candidate?.appointmentId);
    const student = candidate ? studentMap.get(candidate.studentId) : undefined;
    const cls = slot ? slot.licenseClass.replace("_aufstieg", "") : candidate?.licenseClass ?? "";
    return <article key={slot?.id ?? candidate?.id} className={`exam-day-row ${candidate ? "is-booked" : "is-free"} ${candidate?.examResult === "bestanden" ? "is-passed" : candidate?.examResult === "nicht_bestanden" ? "is-failed" : ""}`}>
      <strong className="exam-day-no">{index + 1}</strong>
      <div className="exam-day-time">
        <div className="exam-day-time-input">{slot ? <input type="time" aria-label={`Startzeit Platz ${index + 1}`} value={start} disabled={locked} onChange={(e) => edit(slot.id, { startTime: e.target.value, manualStart: true })} /> : <b>{start || "—"}</b>}{slot?.manualStart && !locked && <button type="button" className="exam-day-auto" title="Startzeit wieder automatisch berechnen" aria-label="Startzeit wieder automatisch berechnen" onClick={() => edit(slot.id, { manualStart: false })}><RotateCcw size={14} /></button>}</div>
        <small>bis {end} · {duration} Min.{slot?.manualStart && <em> · feste Zeit</em>}</small>
      </div>
      <div className="exam-day-class">
        {slot ? <SearchableSelect aria-label={`Klasse Platz ${index + 1}`} value={slot.licenseClass} disabled={Boolean(candidate)} onChange={(e) => edit(slot.id, { licenseClass: e.target.value })}>{examClassOptions.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</SearchableSelect> : <b>{cls}</b>}
      </div>
      <div className="exam-day-student">
        {candidate ? <div className="exam-day-person">
          <span><b>{student ? `${student.lastName}, ${student.firstName}` : "Fahrschüler nicht gefunden"}</b><small>{student?.studentNo}{locked && <i><Check size={12} /> im Kalender</i>}</small></span>
          <a className="icon-button" href={`/fahrschueler/${candidate.studentId}/dokumente/ausbildungsnachweis`} target="_blank" title="Ausbildungsnachweis" aria-label="Ausbildungsnachweis öffnen"><FileCheck2 size={16} /></a>
          {!locked && targets.length > 0 && <select className="exam-transfer-select" value="" aria-label="Auf anderen Prüfungstag verschieben" title="Auf anderen Prüfungstag verschieben (Berechnung bleibt)" onChange={(e) => { if (e.target.value) onTransfer(candidate, e.target.value); }}><option value="">Verschieben …</option>{targets.map((t) => <option key={t.id} value={t.id}>{new Date(t.examDate + "T12:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" })} · {t.location || t.title}</option>)}</select>}
          <button type="button" className="icon-button danger" title="Schüler aus der Planung entfernen" aria-label="Schüler entfernen" disabled={busy} onClick={() => onRemove(candidate)}><X size={16} /></button>
        </div> : slot && <StudentPicker cls={cls} students={students} assigned={assigned} disabled={busy} onPick={(id) => onAssign(slot.id, id)} />}
      </div>
      <div className="exam-day-instructor">
        <SearchableSelect aria-label={`Fahrlehrer Platz ${index + 1}`} value={candidate ? candidate.instructor : slot?.instructor ?? ""} disabled={!candidate && !slot} onChange={(e) => candidate ? onCandidate(candidate.id, { instructor: e.target.value }) : slot && edit(slot.id, { instructor: e.target.value })}>
          <option value="">{candidate ? "Fahrlehrer wählen" : "—"}</option>
          {(candidate?.instructor || slot?.instructor) && !instructors.some((p) => `${p.firstName} ${p.lastName}` === (candidate?.instructor || slot?.instructor)) && <option value={candidate?.instructor || slot?.instructor}>{candidate?.instructor || slot?.instructor}</option>}
          {instructors.map((p) => <option key={p.id} value={`${p.firstName} ${p.lastName}`}>{p.lastName}, {p.firstName}</option>)}
        </SearchableSelect>
      </div>
      <div className="exam-day-result">
        <select aria-label={`Ergebnis Platz ${index + 1}`} value={candidate?.examResult ?? "ausstehend"} disabled={!candidate} onChange={(e) => candidate && onCandidate(candidate.id, { examResult: e.target.value })}>
          <option value="ausstehend">Ausstehend</option><option value="bestanden">Bestanden</option><option value="nicht_bestanden">Nicht bestanden</option>
        </select>
      </div>
      <div className="exam-day-tools">{slot && !candidate && <button type="button" className="icon-button" title="Prüfungsplatz entfernen" aria-label={`Platz ${index + 1} entfernen`} disabled={busy} onClick={() => change(plan.slots.filter((s) => s.id !== slot.id))}><Trash2 size={16} /></button>}</div>
    </article>;
  }

  return <section className="core-card exam-day">
    <header className="exam-day-head">
      <h3>Prüfungsplätze</h3>
      <span>{plan.slots.length} Plätze · {minutes} Min. · {candidates.length} belegt{results ? ` · ${results} bestanden` : ""}</span>
    </header>
    <div className="exam-day-columns" aria-hidden="true"><span>Nr.</span><span>Zeit</span><span>Klasse</span><span>Fahrschüler</span><span>Fahrlehrer</span><span>Ergebnis</span><span /></div>
    <div className="exam-day-list">
      {plan.slots.map((slot, index) => row(slot, index, bySlot.get(slot.id)))}
      {loose.map((candidate, index) => row(null, plan.slots.length + index, candidate))}
      {!plan.slots.length && !loose.length && <p className="exam-day-empty">Noch keine Prüfungsplätze. Lege unten den ersten Platz an.</p>}
    </div>
    <footer className="exam-day-foot">
      <button type="button" className="secondary-button" disabled={plan.slots.length >= 100} onClick={() => change([...plan.slots, { id: crypto.randomUUID(), licenseClass: plan.slots.at(-1)?.licenseClass ?? "B", startTime: "", durationMinutes: 55, manualStart: false, instructor: plan.slots.at(-1)?.instructor ?? "" }])}><Plus size={16} /> Weiteren Platz hinzufügen</button>
      <span className="exam-day-foot-spacer" />
      <button type="button" className="secondary-button" disabled={busy || dirty || !candidates.some((c) => !c.appointmentId)} title={dirty ? "Bitte zuerst speichern" : "Alle Prüfungen in den Kalender eintragen"} onClick={onFinalize}>In Kalender übernehmen</button>
      <button type="button" className={plan.published ? "secondary-button" : "primary-button"} disabled={busy || !candidates.length} onClick={onPublish}>{plan.published ? "Freigabe zurücknehmen" : "Für Fahrlehrer freigeben"}</button>
    </footer>
  </section>;
}

// Kleine Suchliste für einen freien Platz: zeigt nur Schüler mit passender Klasse.
function StudentPicker({ cls, students, assigned, disabled, onPick }: { cls: string; students: Student[]; assigned: Set<string>; disabled: boolean; onPick: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => {
    if (!open) return [];
    const q = query.trim().toLocaleLowerCase("de-DE");
    return students.filter((s) => s.status !== "archiviert" && s.status !== "abgeschlossen" && !assigned.has(s.id) && studentClassList(s).includes(cls) && (!q || `${s.lastName} ${s.firstName} ${s.firstName} ${s.studentNo}`.toLocaleLowerCase("de-DE").includes(q)))
      .sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, "de-DE")).slice(0, 8);
  }, [open, query, students, assigned, cls]);
  return <div className="exam-day-picker" ref={box} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
    <label><Search size={15} /><input value={query} disabled={disabled} placeholder={`Schüler Klasse ${cls} wählen …`} onFocus={() => setOpen(true)} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onKeyDown={(e) => { if (e.key === "Enter" && matches[0]) { e.preventDefault(); onPick(matches[0].id); setQuery(""); setOpen(false); } if (e.key === "Escape") setOpen(false); }} /></label>
    {open && <div className="exam-day-picker-menu" role="listbox">
      {matches.map((s) => <button type="button" role="option" aria-selected="false" key={s.id} onMouseDown={(e) => e.preventDefault()} onClick={() => { onPick(s.id); setQuery(""); setOpen(false); }}><b>{s.lastName}, {s.firstName}</b><small>{s.studentNo} · {s.branch}</small></button>)}
      {!matches.length && <p>Kein passender Schüler mit Klasse {cls}.</p>}
    </div>}
  </div>;
}
