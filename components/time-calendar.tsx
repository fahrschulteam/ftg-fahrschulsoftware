"use client";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

export type CalendarEntry = { id: string; startTime: string; endTime: string; title: string; detail?: string; type?: string; cancelled?: boolean; completed?: boolean; alert?: string; onOpen: () => void;
  /** Wenn gesetzt: Eintrag 2 Sekunden gedrückt halten und an neue Zeit ziehen. Fehler als Exception mit Meldungstext. */
  onMove?: (date: string, startTime: string, endTime: string) => Promise<void> };
export type CalendarDay = { date: string; label: string; note?: string; entries: CalendarEntry[] };
const minute = (value: string) => /^\d{2}:\d{2}$/.test(value) ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : NaN;
const START = 420, END = 1320, HOLD_MS = 2000, SNAP = 15;
const hhmm = (value: number) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
type Drag = { entry: CalendarEntry; duration: number; grab: number; fromDate: string; fromStart: number; date: string; start: number; dropped: boolean; saving: boolean; error: string };
// Free time stays compact; occupied intervals grow enough to show their labels.
export function calendarOffsets(entries: CalendarEntry[]) {
  const rates = Array.from({ length: END - START }, () => 0.4);
  for (const { entry, start, end } of placeEntries(entries)) {
    const from = Math.max(START, start), to = Math.min(END, end);
    const lines = Math.ceil(entry.title.length / 18) + Math.ceil((entry.detail?.length || 0) / 22);
    const height = Math.max(96, 38 + lines * 16);
    for (let minute = from; minute < to; minute++) rates[minute - START] = Math.max(rates[minute - START], height / (to - from));
  }
  const offsets = [0];
  for (const rate of rates) offsets.push(offsets[offsets.length - 1] + rate);
  return offsets;
}

// Connected groups share a lane count, so chained overlaps never cover each other.
export function placeEntries(entries: CalendarEntry[]) {
  const timed = entries.map((entry) => ({ entry, start: minute(entry.startTime), end: minute(entry.endTime), lane: 0, lanes: 1 }))
    .filter((item) => Number.isFinite(item.start) && item.end > item.start && item.start < END && item.end > START)
    .sort((a, b) => a.start - b.start || b.end - a.end || a.entry.id.localeCompare(b.entry.id));
  let group: typeof timed = [], ends: number[] = [], groupEnd = -1;
  const finish = () => { for (const item of group) item.lanes = ends.length; };
  for (const item of timed) {
    if (item.start >= groupEnd) { finish(); group = []; ends = []; groupEnd = -1; }
    let lane = ends.findIndex((end) => end <= item.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = item.end; item.lane = lane; group.push(item); groupEnd = Math.max(groupEnd, item.end);
  }
  finish(); return timed;
}

export default function TimeCalendar({ days, label = "Kalender", onSlotSelect, slotMinutes = 15 }: { days: CalendarDay[]; label?: string; onSlotSelect?: (date: string, startTime: string) => void; slotMinutes?: number }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const timer = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(timer); }, []);
  const today = now?.toLocaleDateString("sv-SE"), current = now ? now.getHours() * 60 + now.getMinutes() : -1;
  const hours = Array.from({ length: 16 }, (_, i) => `${String(i + 7).padStart(2, "0")}:00`);
  const prepared = days.map((day) => { const timed = placeEntries(day.entries); return { ...day, timed, untimed: day.entries.filter((entry) => !timed.some((item) => item.entry.id === entry.id)) }; });
  const offsets = calendarOffsets(days.flatMap((day) => day.entries));
  const position = (minute: number) => offsets[Math.max(0, Math.min(END - START, Math.round(minute - START)))];
  const timelineHeight = position(END) + 24;
  // ---- Verschieben per langem Drücken (2 Sekunden) ----
  const [holding, setHolding] = useState("");
  const [drag, setDragState] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const hold = useRef<{ timer: number; x: number; y: number; entry: CalendarEntry; start: number; date: string } | null>(null);
  const suppressClick = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const setDrag = (next: Drag | null) => { dragRef.current = next; setDragState(next); };
  const minuteAt = (px: number) => { let lo = 0, hi = offsets.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (offsets[mid] <= px) lo = mid; else hi = mid - 1; } return START + lo; };
  const locate = (x: number, y: number) => { const column = document.elementsFromPoint(x, y).find((el) => el instanceof HTMLElement && el.dataset.day) as HTMLElement | undefined; if (!column) return null; return { date: column.dataset.day as string, minute: minuteAt(y - column.getBoundingClientRect().top) }; };
  const cancelHold = () => { if (hold.current) window.clearTimeout(hold.current.timer); hold.current = null; setHolding(""); };
  // Nicht-passiver Listener: verhindert während des Ziehens das Scrollen der Seite (Handy)
  useEffect(() => { const el = scrollRef.current; if (!el) return; const stop = (event: TouchEvent) => { const d = dragRef.current; if (d && !d.dropped) event.preventDefault(); }; el.addEventListener("touchmove", stop, { passive: false }); return () => el.removeEventListener("touchmove", stop); }, []);
  useEffect(() => () => cancelHold(), []);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => { const check = () => setNarrow(window.innerWidth < 600); check(); window.addEventListener("resize", check); return () => window.removeEventListener("resize", check); }, []);
  const firstDay = days[0]?.date || "";
  useEffect(() => { const el = scrollRef.current; if (!el || days.length < 2) return; const head = el.querySelector<HTMLElement>(".time-day-head.is-today"); const axis = el.querySelector<HTMLElement>(".time-corner"); if (!head) { el.scrollLeft = 0; return; } const edge = axis ? axis.getBoundingClientRect().right : el.getBoundingClientRect().left; el.scrollLeft = Math.max(0, el.scrollLeft + head.getBoundingClientRect().left - edge); }, [firstDay, days.length, narrow, today]);
  function startDrag() {
    const h = hold.current; if (!h) return; hold.current = null; setHolding("");
    const end = minute(h.entry.endTime), duration = Math.max(SNAP, end - h.start);
    const at = locate(h.x, h.y), grab = at && at.date === h.date ? Math.max(0, Math.min(duration, at.minute - h.start)) : 0;
    suppressClick.current = true;
    try { navigator.vibrate?.(40); } catch { /* nicht unterstützt */ }
    setDrag({ entry: h.entry, duration, grab, fromDate: h.date, fromStart: h.start, date: h.date, start: h.start, dropped: false, saving: false, error: "" });
    const move = (event: PointerEvent) => {
      const d = dragRef.current; if (!d || d.dropped) return; event.preventDefault();
      const box = scrollRef.current?.getBoundingClientRect();
      if (box && scrollRef.current) { const edge = 44; if (event.clientX < box.left + edge) scrollRef.current.scrollLeft -= 14; else if (event.clientX > box.right - edge) scrollRef.current.scrollLeft += 14; }
      if (event.clientY < 70) window.scrollBy(0, -14); else if (event.clientY > window.innerHeight - 70) window.scrollBy(0, 14);
      const at = locate(event.clientX, event.clientY); if (!at) return;
      const start = Math.max(START, Math.min(END - d.duration, Math.round((at.minute - d.grab) / SNAP) * SNAP));
      if (start !== d.start || at.date !== d.date) setDrag({ ...d, date: at.date, start });
    };
    const finish = (cancelled: boolean) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); window.removeEventListener("keydown", key);
      const d = dragRef.current; if (!d) return;
      if (cancelled || (d.date === d.fromDate && d.start === d.fromStart)) setDrag(null); else setDrag({ ...d, dropped: true });
      window.setTimeout(() => { suppressClick.current = false; }, 400);
    };
    const up = () => finish(false), cancel = () => finish(true), key = (event: KeyboardEvent) => { if (event.key === "Escape") finish(true); };
    window.addEventListener("pointermove", move, { passive: false }); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", cancel); window.addEventListener("keydown", key);
  }
  function pressStart(event: React.PointerEvent, entry: CalendarEntry, date: string, start: number) {
    if (!entry.onMove || dragRef.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    cancelHold();
    hold.current = { timer: window.setTimeout(startDrag, HOLD_MS), x: event.clientX, y: event.clientY, entry, start, date };
    setHolding(entry.id);
  }
  function pressMove(event: React.PointerEvent) { const h = hold.current; if (!h) return; if (Math.hypot(event.clientX - h.x, event.clientY - h.y) > 10) cancelHold(); else { h.x = event.clientX; h.y = event.clientY; } }
  async function confirmMove() {
    const d = dragRef.current; if (!d || !d.entry.onMove) return;
    setDrag({ ...d, saving: true, error: "" });
    try { await d.entry.onMove(d.date, hhmm(d.start), hhmm(d.start + d.duration)); setDrag(null); }
    catch (error) { const current = dragRef.current; if (current) setDrag({ ...current, saving: false, error: error instanceof Error && error.message ? error.message : "Der Termin konnte nicht verschoben werden." }); }
  }
  const dayLabel = (date: string) => days.find((day) => day.date === date)?.label || date;
  function card(entry: CalendarEntry, date = "", start = NaN) {
    const movable = Boolean(entry.onMove) && Number.isFinite(start);
    const time = entry.startTime ? `${entry.startTime}${entry.endTime ? `–${entry.endTime}` : ""}` : "Ohne Zeit / ganztägig";
    return <button className={`time-event time-event-${entry.type || "activity"}${entry.cancelled ? " time-event-cancelled" : ""}${movable ? " time-event-movable" : ""}${holding === entry.id ? " is-holding" : ""}`} onClick={() => { if (suppressClick.current || dragRef.current) return; entry.onOpen(); }} onPointerDown={movable ? (event) => pressStart(event, entry, date, start) : undefined} onPointerMove={movable ? pressMove : undefined} onPointerUp={movable ? cancelHold : undefined} onPointerCancel={movable ? cancelHold : undefined} onPointerLeave={movable ? cancelHold : undefined} onContextMenu={movable ? (event) => event.preventDefault() : undefined} title={`${time} · ${entry.title}${entry.alert ? ` · ${entry.alert}` : ""}${entry.detail ? ` · ${entry.detail}` : ""}${movable ? " · Zum Verschieben 2 Sekunden gedrückt halten" : ""}`}><div className="time-event-heading"><strong>{time}</strong>{entry.completed && <span className="time-event-completed" role="img" aria-label="Unterricht erfasst" title="Unterricht erfasst"><Check size={18} strokeWidth={3} aria-hidden="true" /></span>}</div><span>{entry.title}</span>{entry.alert && <em className="time-event-alert">{entry.alert}</em>}{entry.detail && <small>{entry.detail}</small>}</button>;
  }
  const maxLanes = Math.max(1, ...prepared.flatMap((day) => day.timed.map((item) => item.lanes)));
  const laneWidth = narrow && days.length > 1 ? 136 : 170;
  const columnWidth = Math.max(days.length === 1 ? 220 : laneWidth, maxLanes * laneWidth);
  const axisWidth = onSlotSelect && days.length > 1 ? "52" : "64";
  return <section className={`time-calendar${onSlotSelect ? " time-calendar-interactive" : ""}${drag && !drag.dropped ? " is-dragging" : ""}`} aria-label={`${label}, 07:00 bis 22:00 Uhr`}><div className="time-calendar-caption"><strong>{label}</strong><div className="time-calendar-range"><span>07:00 – 22:00 Uhr</span><small>Freie Zeiträume verkürzt</small></div>{days.length > 1 && <small className="time-calendar-swipe">Weitere Tage seitlich wischen →</small>}</div><div className="time-calendar-scroll" ref={scrollRef} tabIndex={0} aria-label="Kalender horizontal und vertikal scrollen"><div className="time-calendar-grid" style={{ gridTemplateColumns: `${axisWidth}px repeat(${Math.max(days.length, 1)}, ${narrow && days.length > 1 ? `${columnWidth}px` : `minmax(${columnWidth}px, 1fr)`})` }}>
    <div className="time-corner">Uhrzeit</div>{prepared.map((day) => <header className={`time-day-head ${day.date === today ? "is-today" : ""}`} key={day.date}><strong>{day.label}</strong>{day.note && <small>{day.note}</small>}</header>)}
    {prepared.some((day) => day.untimed.length) && <><div className="time-unscheduled-label">Ohne Zeit / außerhalb</div>{prepared.map((day) => <div className="time-unscheduled" key={day.date}>{day.untimed.map((entry) => <div key={entry.id}>{card(entry)}</div>)}</div>)}</>}
    <div className="time-axis" style={{ height: timelineHeight }}>{hours.map((hour, i) => <strong key={hour} style={{ top: position(START + i * 60) }}>{hour}</strong>)}</div>
    {prepared.map((day) => <div className={`time-day-grid ${day.date === today ? "is-today" : ""}${drag && drag.date === day.date ? " is-drop-target" : ""}`} data-day={day.date} key={day.date} style={{ height: timelineHeight }}>{hours.map((hour, i) => <div className="time-hour-line" key={hour} style={{ top: position(START + i * 60) }} />)}{onSlotSelect && Array.from({ length: Math.ceil((END - START) / slotMinutes) }, (_, index) => { const value = START + index * slotMinutes; const startTime = `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`; return <button key={startTime} type="button" className="time-slot-button" style={{ top: position(value), height: position(Math.min(END, value + slotMinutes)) - position(value) }} aria-label={`${day.label}, ${startTime}: Termin eintragen`} title={`${startTime} · Termin eintragen`} onClick={() => onSlotSelect(day.date, startTime)} />; })}{day.timed.map(({ entry, start, end, lane, lanes }) => <div key={entry.id} className={`time-event-position${drag?.entry.id === entry.id ? " is-moving" : ""}`} style={{ top: position(start), height: position(end) - position(start), left: `${lane * 100 / lanes}%`, width: `${100 / lanes}%` }}>{card(entry, day.date, start)}</div>)}{drag && drag.date === day.date && <div className="time-event-ghost" aria-hidden="true" style={{ top: position(drag.start), height: Math.max(34, position(drag.start + drag.duration) - position(drag.start)) }}><strong>{hhmm(drag.start)}–{hhmm(drag.start + drag.duration)}</strong><span>{drag.entry.title}</span></div>}{day.date === today && current >= START && current <= END && <div className="time-now" style={{ top: position(current) }} aria-label={`Aktuelle Uhrzeit ${now?.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`} />}</div>)}
  </div></div>{drag && !drag.dropped && <div className="time-move-hint" role="status">Zum gewünschten Zeitpunkt ziehen und loslassen · Esc bricht ab</div>}{drag?.dropped && <div className="time-move-panel" role="dialog" aria-modal="false" aria-label="Termin verschieben"><strong>Termin verschieben?</strong><span className="time-move-title">{drag.entry.title}</span><div className="time-move-change"><span><small>Bisher</small>{dayLabel(drag.fromDate)} · {hhmm(drag.fromStart)}–{hhmm(drag.fromStart + drag.duration)}</span><b aria-hidden="true">→</b><span><small>Neu</small><strong>{dayLabel(drag.date)} · {hhmm(drag.start)}–{hhmm(drag.start + drag.duration)}</strong></span></div>{drag.error && <p className="time-move-error" role="alert">{drag.error}</p>}<div className="time-move-actions"><button type="button" className="secondary-button" disabled={drag.saving} onClick={() => setDrag(null)}>Abbrechen</button><button type="button" className="primary-button" disabled={drag.saving} onClick={() => void confirmMove()}>{drag.saving ? "Wird gespeichert …" : "Verschieben"}</button></div></div>}</section>;
}
