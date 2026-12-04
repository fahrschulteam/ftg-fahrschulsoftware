"use client";
import SearchableSelect from '@/components/searchable-select';

import { useState } from "react";
import { Car, BookOpen, ClipboardList, Plus } from "lucide-react";
import { descriptionName, displayName } from "@/lib/display-labels";
import { activityCounts, activityTotals, monthlyActivities, sortActivities, type ActivityAppointment, type ActivityCategory, type ActivityRow, type ActivitySort, type StaffActivity } from "@/lib/instructor-activities";

const categories = [
  { id: "driving", label: "Fahrstunden", icon: Car },
  { id: "theory", label: "Theorie", icon: BookOpen },
  { id: "other", label: "Sonstige Tätigkeiten", icon: ClipboardList },
] as const;
const hours = (minutes: number, unit: 45 | 60) => `${(minutes / unit).toLocaleString("de-DE", { maximumFractionDigits: 2 })} ${unit === 45 ? "Einheiten" : "Std."}`;
const dateLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });
const monthLabel = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString("de-DE", { month: "long", year: "numeric" });
const activityLabel = (value: string) => ({ bkf_modul: "BKF-Modul", bgq: "Beschleunigte Grundqualifikation", adr_basis: "ADR-Basiskurs", adr_tank: "ADR-Aufbaukurs Tank", adr_fortbildung: "ADR-Fortbildung", theorieunterricht: "Theorieunterricht", pruefung: "Prüfung" }[value] || descriptionName(value));

export default function ActivityOverview<A extends ActivityAppointment, T extends StaffActivity>({ instructor, appointments, activities, students, loading, unavailable, onAppointment, onActivity, onCreate }: {
  instructor: { id: string; name: string }; appointments: A[]; activities: T[];
  students: { id: string; firstName: string; lastName: string }[]; loading: boolean; unavailable: boolean;
  onAppointment: (item: A) => void; onActivity: (item: T) => void; onCreate: () => void;
}) {
  const [month, setMonth] = useState(() => new Date().toLocaleDateString("sv-SE").slice(0, 7));
  const [unit, setUnit] = useState<45 | 60>(45);
  const [category, setCategory] = useState<ActivityCategory | "">("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<ActivitySort>("date");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const rows = monthlyActivities(month, appointments, activities, instructor);
  const studentName = (id: string | null) => { const student = students.find(s => s.id === id); return student ? `${student.lastName}, ${student.firstName}` : ""; };
  const visible = sortActivities(rows.filter(row => (!category || row.category === category) && (!status || (status === "active" ? activityCounts(row) : status === "excluded" ? !activityCounts(row) : status === "planned" ? activityCounts(row) && row.status !== "durchgeführt" : row.status === status))), sort, direction, studentName, activityLabel);
  function open(row: ActivityRow) {
    if (row.source === "appointment") { const item = appointments.find(a => a.id === row.sourceId); if (item) onAppointment(item); }
    else { const item = activities.find(a => a.id === row.sourceId); if (item) onActivity(item); }
  }
  return <div className="instructor-activity-overview">
    <header className="activity-month-toolbar">
      <h2 className="sr-only">Meine Tätigkeiten</h2>
      <label className="field-label">Monat<input className="form-control" type="month" value={month} onChange={event => { if (event.target.value) setMonth(event.target.value); }} /></label>
      <button type="button" className="primary-button" aria-label="Tätigkeit erfassen" onClick={onCreate}><Plus size={18} aria-hidden="true"/> Erfassen</button>
    </header>
    <div className="activity-unit-switch" role="group" aria-label="Zeiteinheit der Übersicht">{([45, 60] as const).map(value => <button key={value} type="button" className={unit === value ? "primary-button" : "secondary-button"} aria-pressed={unit === value} onClick={() => setUnit(value)}>{value === 45 ? "45 Minuten" : "60 Minuten"}</button>)}</div>

    {unavailable ? <p className="activity-list-empty" role="status">Die Monatsübersicht konnte nicht geladen werden. Die App versucht die Aktualisierung automatisch erneut.</p> : <><div className="activity-summary-tiles" aria-label="Monatsübersicht">
      {categories.map(({ id, label, icon: Icon }) => {
        const totals = activityTotals(rows, id);
        return <button key={id} type="button" className={`activity-summary-tile${category === id ? " is-selected" : ""}`} aria-pressed={category === id} onClick={() => setCategory(category === id ? "" : id)}>
          <span className="activity-tile-label"><Icon size={20} aria-hidden="true" />{label}</span>
          <strong>{loading ? "…" : totals.count}</strong>
          <span className="activity-tile-duration">{loading ? "Wird geladen …" : hours(totals.minutes, unit)}</span>
          <span>{totals.completed} durchgeführt · {totals.planned} geplant</span>
          {totals.allDayDays > 0 && <span>{totals.allDayDays} {totals.allDayDays === 1 ? "Tag" : "Tage"} ohne Zeitangabe</span>}
        </button>;
      })}
    </div>

    <section className="activity-detail-list" aria-labelledby="activity-list-title">
      <div className="activity-list-heading"><h3 id="activity-list-title">Detaillierte Auflistung</h3><span aria-live="polite">{loading ? "Wird geladen …" : `${visible.length} ${visible.length === 1 ? "Eintrag" : "Einträge"}`}</span></div>
      <div className="activity-list-controls">
        <label className="field-label">Kategorie<SearchableSelect className="form-control" value={category} onChange={e => setCategory(e.target.value as ActivityCategory | "")}><option value="">Alle Tätigkeiten</option>{categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</SearchableSelect></label>
        <label className="field-label">Status<SearchableSelect className="form-control" value={status} onChange={e => setStatus(e.target.value)}><option value="">Alle Status</option><option value="durchgeführt">Durchgeführt</option><option value="planned">Geplant / Bestätigt</option><option value="active">Geplant und durchgeführt</option><option value="excluded">Abgesagt / Versäumt</option></SearchableSelect></label>
        <label className="field-label">Sortieren nach<SearchableSelect className="form-control" value={sort} onChange={e => setSort(e.target.value as ActivitySort)}><option value="date">Datum und Uhrzeit</option><option value="title">Tätigkeit</option><option value="category">Kategorie</option><option value="student">Fahrschüler / Ort</option><option value="duration">Dauer</option><option value="status">Status</option></SearchableSelect></label>
        <label className="field-label">Reihenfolge<SearchableSelect className="form-control" value={direction} onChange={e => setDirection(e.target.value as "asc" | "desc")}><option value="desc">Absteigend</option><option value="asc">Aufsteigend</option></SearchableSelect></label>
      </div>
      <div className="activity-list-columns" aria-hidden="true"><span>Datum / Uhrzeit</span><span>Tätigkeit</span><span>Fahrschüler / Ort</span><span>{unit === 45 ? "Einheiten (45 Min.)" : "Stunden (60 Min.)"}</span><span>Status</span></div>
      {loading ? <p className="activity-list-empty" role="status">Tätigkeiten werden geladen …</p> : visible.length ? <ul className="activity-month-list">{visible.map(row => <li key={row.id}>
        <button type="button" className="activity-month-row" onClick={() => open(row)}>
          <span className="activity-row-date"><strong>{dateLabel(row.startDate)}{row.endDate !== row.startDate && ` – ${dateLabel(row.endDate)}`}</strong><small>{row.startTime && row.endTime ? `${row.startTime}–${row.endTime} Uhr${row.days > 1 ? " je Tag" : ""}` : row.startTime ? `${row.startTime} Uhr` : "Ganztägig"}</small></span>
          <span className="activity-row-title"><strong>{activityLabel(row.title)}</strong><small>{categories.find(c => c.id === row.category)?.label}{row.kind && ` · ${activityLabel(row.kind)}`}{row.licenseClass && ` · Klasse ${row.licenseClass}`}</small>{row.source === "activity" && <small>{row.isPrivate ? "Privat · Unvergütet" : row.isPaid ? "Vergütet" : "Unvergütet"}{row.requiresProof && " · Nachweispflichtig"}</small>}{row.category === "driving" && row.signatureStatus !== "not_required" && <small className={`activity-signature-status ${row.signatureStatus === "signed" ? "is-signed" : "is-missing"}`}>{row.signatureStatus === "signed" ? `Unterschrieben${row.signedAt ? ` · ${new Date(row.signedAt).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })}` : ""}` : "Unterschrift fehlt · Antippen zum Nachholen"}</small>}</span>
          <span className="activity-row-person">{studentName(row.studentId) || row.branch || "Ohne Ortsangabe"}{row.studentId && row.branch && <small>{row.branch}</small>}</span>
          <span className="activity-row-duration"><strong>{row.allDayDays ? `${row.allDayDays} ${row.allDayDays === 1 ? "Tag" : "Tage"}` : row.minutes ? hours(row.minutes, unit) : "Keine Zeitangabe"}</strong>{row.allDayDays > 0 && <small>Ohne Zeitangabe</small>}</span>
          <span className={`activity-row-status ${row.status === "durchgeführt" ? "is-completed" : activityCounts(row) ? "is-planned" : "is-excluded"}`}>{displayName(row.status)}</span>
        </button>
      </li>)}</ul> : <p className="activity-list-empty">{rows.length ? "Keine Tätigkeiten für diese Filterauswahl." : `Für ${monthLabel(month)} sind noch keine Tätigkeiten erfasst.`}</p>}
    </section></>}
  </div>;
}
