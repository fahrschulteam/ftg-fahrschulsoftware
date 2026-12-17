"use client";
// Schülerkartei → „Theorie erfassen“: vergangene eigene Theorieunterrichte anzeigen und den Schüler dort nachtragen.
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, CalendarPlus, History, MapPin, Users } from "lucide-react";
import { driverOfflineFetch } from "@/lib/driver-offline";
import type { TheoryBooking } from "@/lib/lesson-booking";

type Lesson = { id: string; type: string; title: string; appointmentDate: string; startTime: string; endTime: string; branch: string; status: string; licenseClass: string; theoryKind: string; participantIds?: string[] };
const WEEKS = 8;
const pad = (n: number) => String(n).padStart(2, "0");
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });

async function driverApi<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const token = window.localStorage.getItem("ftg-mobile-device-token") || "";
  const r = await driverOfflineFetch(`/api/mobile/driver?path=${encodeURIComponent(url)}`, { method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await r.json() as T & { error?: string; unavailable?: boolean; offlineQueued?: boolean };
  if (!r.ok || data.unavailable) throw new Error(data.error || "Daten sind derzeit nicht verfügbar.");
  return data;
}

/** Vergangener Unterricht = Datum vor heute, oder heute und schon begonnen. */
export function pastTheoryLessons(list: Lesson[], now: Date, weeks: number) {
  const today = isoDay(now), time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const from = new Date(now); from.setDate(from.getDate() - weeks * 7); const fromDay = isoDay(from);
  return list.filter((a) => a.type === "theorie" && !["abgesagt", "nicht_erschienen"].includes(a.status) && a.appointmentDate >= fromDay && (a.appointmentDate < today || (a.appointmentDate === today && a.startTime <= time)))
    .sort((a, b) => (b.appointmentDate + b.startTime).localeCompare(a.appointmentDate + a.startTime));
}

export default function TheoryHistory({ student, onBack, onOpenLesson }: { student: { id: string; firstName: string; lastName: string }; onBack: () => void; onOpenLesson: (prefill?: TheoryBooking) => void }) {
  const [lessons, setLessons] = useState<Lesson[] | null>(null), [error, setError] = useState(""), [weeks, setWeeks] = useState(WEEKS);
  const [confirm, setConfirm] = useState<Lesson | null>(null), [busy, setBusy] = useState(false), [notice, setNotice] = useState("");
  const load = () => driverApi<{ appointments: Lesson[] }>("/api/appointments").then((r) => setLessons(r.appointments)).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, []);
  const past = useMemo(() => (lessons ? pastTheoryLessons(lessons, new Date(), weeks) : []), [lessons, weeks]);
  const olderExist = useMemo(() => (lessons ? pastTheoryLessons(lessons, new Date(), 520).length > past.length : false), [lessons, past]);
  const visitedTitles = useMemo(() => new Set((lessons || []).filter((a) => a.type === "theorie" && a.participantIds?.includes(student.id)).map((a) => a.title)), [lessons, student.id]);
  async function add(lesson: Lesson) {
    setBusy(true); setError(""); setNotice("");
    try {
      const r = await driverApi<{ offlineQueued?: boolean }>("/api/mobile/attendance", "PUT", { appointmentId: lesson.id, studentIds: [student.id] });
      setConfirm(null);
      setLessons((list) => (list || []).map((a) => (a.id === lesson.id ? { ...a, participantIds: [...(a.participantIds || []), student.id] } : a)));
      setNotice(r.offlineQueued ? "Auf diesem Gerät gespeichert – wird bei Internetverbindung übertragen." : "");
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const name = `${student.firstName} ${student.lastName}`;
  return <div className="mobile-student-detail-body theory-history">
    <button className="secondary-button" onClick={onBack}>Zur Schülerübersicht</button>
    <section className="detail-card">
      <h2><History size={18} aria-hidden="true" /> Unterricht nachtragen</h2>
      <p className="record-note">Deine Theorieunterrichte der letzten {weeks} Wochen. Antippen, um {name} als Teilnehmer nachzutragen.</p>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status" className="record-note">{notice}</p>}
      {!lessons && !error && <p role="status">Unterrichte werden geladen …</p>}
      {lessons && !past.length && <p className="timeline-empty">Keine vergangenen Theorieunterrichte in diesem Zeitraum.</p>}
      <ul className="theory-history-list">{past.map((a) => {
        const inside = Boolean(a.participantIds?.includes(student.id)), open = ["geplant", "bestätigt"].includes(a.status);
        const seen = !inside && visitedTitles.has(a.title);
        return <li key={a.id}><button type="button" className={`theory-history-item${inside ? " is-done" : ""}`} disabled={inside || busy} onClick={() => (open ? onOpenLesson({ appointmentDate: a.appointmentDate, startTime: a.startTime, endTime: a.endTime, branch: a.branch, title: a.title, licenseClass: a.licenseClass, theoryKind: a.theoryKind }) : setConfirm(a))}>
          <span className="theory-history-date">{dayLabel(a.appointmentDate)} · {a.startTime}–{a.endTime}</span>
          <strong>{a.title || "Theorieunterricht"}</strong>
          <span className="theory-history-meta">{a.branch && <><MapPin size={13} aria-hidden="true" />{a.branch}</>}<Users size={13} aria-hidden="true" />{(a.participantIds || []).length} Teilnehmer</span>
          {inside ? <span className="theory-history-badge is-ok"><CheckCircle2 size={14} aria-hidden="true" />Eingetragen</span>
            : open ? <span className="theory-history-badge is-open">Noch nicht abgeschlossen – im Kalender öffnen</span>
            : seen ? <span className="theory-history-badge is-warn">Thema schon besucht</span>
            : <span className="theory-history-badge">Nachtragen</span>}
        </button></li>;
      })}</ul>
      {olderExist && <button className="secondary-button" onClick={() => setWeeks((w) => w + WEEKS)}>Ältere Unterrichte anzeigen</button>}
    </section>
    <button className="secondary-button" onClick={() => onOpenLesson()}><CalendarPlus size={16} aria-hidden="true" /> Neuen Theorietermin planen</button>
    {confirm && <div className="theory-history-confirm" role="dialog" aria-modal="true" aria-labelledby="theory-confirm-title">
      <div>
        <h3 id="theory-confirm-title">Teilnahme nachtragen?</h3>
        <p><strong>{name}</strong> wird beim Unterricht <strong>{confirm.title || "Theorie"}</strong> am {dayLabel(confirm.appointmentDate)} ({confirm.startTime}–{confirm.endTime}) als teilgenommen eingetragen.</p>
        {visitedTitles.has(confirm.title) && <p className="theory-history-hint">Hinweis: Dieses Thema ist bei {student.firstName} schon erfasst. Es wird zusätzlich gezählt.</p>}
        <div className="mobile-actions"><button className="secondary-button" disabled={busy} onClick={() => setConfirm(null)}>Abbrechen</button><button className="primary-button" disabled={busy} onClick={() => void add(confirm)}>{busy ? "Wird gespeichert …" : "Nachtragen"}</button></div>
      </div>
    </div>}
  </div>;
}
