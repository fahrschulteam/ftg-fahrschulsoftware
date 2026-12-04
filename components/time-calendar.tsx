"use client";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";

export type CalendarEntry = { id: string; startTime: string; endTime: string; title: string; detail?: string; type?: string; cancelled?: boolean; completed?: boolean; onOpen: () => void };
export type CalendarDay = { date: string; label: string; note?: string; entries: CalendarEntry[] };
const minute = (value: string) => /^\d{2}:\d{2}$/.test(value) ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : NaN;
const START = 420, END = 1320;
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
  function card(entry: CalendarEntry) {
    const time = entry.startTime ? `${entry.startTime}${entry.endTime ? `–${entry.endTime}` : ""}` : "Ohne Zeit / ganztägig";
    return <button className={`time-event time-event-${entry.type || "activity"}${entry.cancelled ? " time-event-cancelled" : ""}`} onClick={entry.onOpen} title={`${time} · ${entry.title}${entry.detail ? ` · ${entry.detail}` : ""}`}><div className="time-event-heading"><strong>{time}</strong>{entry.completed && <span className="time-event-completed" role="img" aria-label="Unterricht erfasst" title="Unterricht erfasst"><Check size={18} strokeWidth={3} aria-hidden="true" /></span>}</div><span>{entry.title}</span>{entry.detail && <small>{entry.detail}</small>}</button>;
  }
  const maxLanes = Math.max(1, ...prepared.flatMap((day) => day.timed.map((item) => item.lanes)));
  const columnWidth = Math.max(days.length === 1 ? 220 : 170, maxLanes * 170);
  const axisWidth = onSlotSelect && days.length > 1 ? "52" : "64";
  return <section className={`time-calendar${onSlotSelect ? " time-calendar-interactive" : ""}`} aria-label={`${label}, 07:00 bis 22:00 Uhr`}><div className="time-calendar-caption"><strong>{label}</strong><div className="time-calendar-range"><span>07:00 – 22:00 Uhr</span><small>Freie Zeiträume verkürzt</small></div>{days.length > 1 && <small className="time-calendar-swipe">Weitere Tage seitlich wischen →</small>}</div><div className="time-calendar-scroll" tabIndex={0} aria-label="Kalender horizontal und vertikal scrollen"><div className="time-calendar-grid" style={{ gridTemplateColumns: `${axisWidth}px repeat(${Math.max(days.length, 1)}, minmax(${columnWidth}px, 1fr))` }}>
    <div className="time-corner">Uhrzeit</div>{prepared.map((day) => <header className={`time-day-head ${day.date === today ? "is-today" : ""}`} key={day.date}><strong>{day.label}</strong>{day.note && <small>{day.note}</small>}</header>)}
    {prepared.some((day) => day.untimed.length) && <><div className="time-unscheduled-label">Ohne Zeit / außerhalb</div>{prepared.map((day) => <div className="time-unscheduled" key={day.date}>{day.untimed.map((entry) => <div key={entry.id}>{card(entry)}</div>)}</div>)}</>}
    <div className="time-axis" style={{ height: timelineHeight }}>{hours.map((hour, i) => <strong key={hour} style={{ top: position(START + i * 60) }}>{hour}</strong>)}</div>
    {prepared.map((day) => <div className={`time-day-grid ${day.date === today ? "is-today" : ""}`} key={day.date} style={{ height: timelineHeight }}>{hours.map((hour, i) => <div className="time-hour-line" key={hour} style={{ top: position(START + i * 60) }} />)}{onSlotSelect && Array.from({ length: Math.ceil((END - START) / slotMinutes) }, (_, index) => { const value = START + index * slotMinutes; const startTime = `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`; return <button key={startTime} type="button" className="time-slot-button" style={{ top: position(value), height: position(Math.min(END, value + slotMinutes)) - position(value) }} aria-label={`${day.label}, ${startTime}: Termin eintragen`} title={`${startTime} · Termin eintragen`} onClick={() => onSlotSelect(day.date, startTime)} />; })}{day.timed.map(({ entry, start, end, lane, lanes }) => <div key={entry.id} className="time-event-position" style={{ top: position(start), height: position(end) - position(start), left: `${lane * 100 / lanes}%`, width: `${100 / lanes}%` }}>{card(entry)}</div>)}{day.date === today && current >= START && current <= END && <div className="time-now" style={{ top: position(current) }} aria-label={`Aktuelle Uhrzeit ${now?.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`} />}</div>)}
  </div></div></section>;
}
