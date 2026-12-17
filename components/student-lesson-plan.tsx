"use client";
import SearchableSelect from '@/components/searchable-select';
import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, RefreshCw } from 'lucide-react';
import { berlinToday, dateISO, holidaysForYear, lessonsBetween, locationForBranch, PLAN_SOURCE, type LessonPlan, type Lesson } from '@/lib/lesson-plan';

import {lessonBooking,type TheoryBooking} from '@/lib/lesson-booking';
const weekdays = ['So','Mo','Di','Mi','Do','Fr','Sa'];
const displayDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('de-DE', { weekday:'short', day:'2-digit', month:'2-digit', year:'numeric', timeZone:'UTC' });
const topicLabel = (topic: string | number) => typeof topic === 'number' ? `Grundstoff · Thema ${topic}` : `Zusatzstoff · ${topic}`;
type Result = { plan: LessonPlan; fetchedAt: string; fallback: boolean };

export default function StudentLessonPlan({ branch,onBook,compactHeader=false,hideToolbar=false }: { branch: string;compactHeader?:boolean;hideToolbar?:boolean;onBook?:(lesson:TheoryBooking)=>void }) {
  const [result,setResult] = useState<Result | null>(null);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const [refresh,setRefresh] = useState(0);
  const [locationId,setLocationId] = useState('');
  const [typeId,setTypeId] = useState('b');
  const [today] = useState(() => berlinToday());
  const [month,setMonth] = useState(() => today.slice(0,7));
  const [selectedDate,setSelectedDate] = useState('');
  useEffect(() => {
    const abort = new AbortController(); setLoading(true); setError('');
    fetch('/api/lesson-plan', { signal:abort.signal, cache:refresh ? 'reload' : 'default' }).then(async response => {
      if (!response.ok) throw Error('Der Unterrichtsplan konnte nicht geladen werden.');
      setResult(await response.json() as Result);
    }).catch(reason => { if (reason.name !== 'AbortError') setError('Der Unterrichtsplan konnte nicht geladen werden. Bitte erneut versuchen.'); }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [refresh]);
  const plan = result?.plan;
  const location = plan && (plan.locations.find(item => item.id === locationId) || locationForBranch(plan,branch));
  const kind = location && (location.arten.find(item => item.id === typeId) || location.arten[0]);
  const year = Number(today.slice(0,4));
  const horizon = `${year + (Number(today.slice(5,7)) >= 7 ? 1 : 0)}-12-31`;
  const lessons = useMemo(() => plan && kind ? lessonsBetween(plan,kind,`${year}-01-01`,horizon,location) : [], [plan,kind,location,year,horizon]);
  const currentLessons = lessons.filter(item => item.date.startsWith(month));
  const upcoming = lessons.filter(item => item.date >= today).slice(0,6);
  const [calendarYear, calendarMonth] = month.split('-').map(Number);
  const first = new Date(Date.UTC(calendarYear,calendarMonth-1,1,12));
  const count = new Date(Date.UTC(calendarYear,calendarMonth,0,12)).getUTCDate();
  const offset = (first.getUTCDay()+6)%7;
  const holidays = holidaysForYear(calendarYear);
  const selected = currentLessons.find(item => item.date === selectedDate);
  function moveMonth(delta: number) { setMonth(dateISO(new Date(Date.UTC(calendarYear,calendarMonth-1+delta,1,12))).slice(0,7)); setSelectedDate(''); }
  return <div className="lesson-plan">
    {!compactHeader && <header className="student-app-page-title"><h1>Unterrichtsplan</h1></header>}
    {!hideToolbar && <div className="lesson-plan-toolbar lesson-plan-toolbar-compact"><button aria-label="Unterrichtsplan aktualisieren" title="Aktualisieren" onClick={() => setRefresh(value => value+1)} disabled={loading}><RefreshCw size={17} /><span>{loading ? 'Laden …' : 'Aktualisieren'}</span></button><a href={PLAN_SOURCE} target="_blank" rel="noreferrer">Originalplan</a></div>}
    {hideToolbar && loading && !result && <p role="status">Unterrichtsplan wird geladen …</p>}
    {hideToolbar && error && <button type="button" className="secondary-button" disabled={loading} onClick={() => setRefresh(value => value+1)}>Erneut laden</button>}
    {error && <p role="alert">{error}</p>}
    {result && plan && location && kind && <>
      {result.fallback && <p className="lesson-plan-notice" role="status">Der Originalplan ist gerade nicht abrufbar. Angezeigt wird die gespeicherte Fassung vom {new Date(result.fetchedAt).toLocaleDateString('de-DE')}. Bitte prüfe kurzfristige Änderungen im Originalplan.</p>}
      <section className="lesson-plan-settings">
        <label>Standort<SearchableSelect value={location.id} onChange={event => { setLocationId(event.target.value); setTypeId('b'); setSelectedDate(''); }}>{plan.locations.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</SearchableSelect></label>
        <label>Unterrichtsart<SearchableSelect value={kind.id} onChange={event => { setTypeId(event.target.value); setSelectedDate(''); }}>{location.arten.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</SearchableSelect></label>
        <p><MapPin size={17} />{location.adr}</p><p><Clock3 size={17} />{kind.tage.map(day=>weekdays[day]).join(', ')} · {kind.zeit} Uhr</p>
        <p className="lesson-plan-muted">In den Schulferien: {kind.ferienTage.map(day=>weekdays[day]).join(', ')} · {kind.zeit} Uhr.</p>
      </section>
      <section className="student-app-card lesson-calendar"><header><CalendarDays /><h2>Monatskalender</h2></header><div>
        <div className="lesson-month"><button aria-label="Vorheriger Monat" disabled={month <= `${year}-01`} onClick={()=>moveMonth(-1)}><ChevronLeft /></button><strong aria-live="polite">{first.toLocaleDateString('de-DE',{month:'long',year:'numeric',timeZone:'UTC'})}</strong><button aria-label="Nächster Monat" disabled={month >= horizon.slice(0,7)} onClick={()=>moveMonth(1)}><ChevronRight /></button></div>
        <div className="lesson-month-grid">{['Mo','Di','Mi','Do','Fr','Sa','So'].map(day=><span className="lesson-weekday" key={day}>{day}</span>)}{Array.from({length:offset},(_,i)=><span key={`empty-${i}`} />)}{Array.from({length:count},(_,i)=>{
          const date = `${month}-${String(i+1).padStart(2,'0')}`, lesson = currentLessons.find(item=>item.date===date);
          return <button key={date} className={`${lesson ? 'has-lesson' : ''} ${holidays[date] ? 'lesson-holiday' : ''} ${date===today?'lesson-today':''} ${date===selectedDate?'selected':''}`} aria-pressed={date===selectedDate} aria-label={`${displayDate(date)}: ${lesson ? `${topicLabel(lesson.topic)}, ${lesson.title}, ${lesson.time} Uhr` : holidays[date] || 'Kein Unterricht'}`} onClick={()=>{setSelectedDate(date);if(lesson&&onBook)onBook(lessonBooking(lesson,location));}}><span>{i+1}</span>{lesson && <strong>{lesson.topic}</strong>}</button>;
        })}</div>

        {selectedDate && <div className="lesson-day-detail" aria-live="polite">{selected ? <LessonRow item={selected} onBook={onBook?()=>onBook(lessonBooking(selected,location)):undefined} /> : <p>{displayDate(selectedDate)} · {holidays[selectedDate] || 'Kein Unterricht geplant.'}</p>}</div>}
      </div></section>
      <section className="student-app-card"><header><Clock3 /><h2>Nächste Unterrichte</h2></header><div>{upcoming.length ? upcoming.map(item=><LessonRow key={item.date} item={item} onBook={onBook?()=>onBook(lessonBooking(item,location)):undefined} />) : <p>Keine weiteren Termine im Planungszeitraum.</p>}</div></section>
      <details className="lesson-all"><summary>Alle Termine im {first.toLocaleDateString('de-DE',{month:'long',timeZone:'UTC'})}</summary>{currentLessons.length ? currentLessons.map(item=><LessonRow key={item.date} item={item} onBook={onBook?()=>onBook(lessonBooking(item,location)):undefined} />) : <p>In diesem Monat ist kein Unterricht geplant.</p>}</details>
      <p className="lesson-plan-muted">{kind.geprueft ? 'Themenfolge laut Originalplan gegen den Jahresplan 2026 geprüft.' : 'Hinweis aus dem Originalplan: Diese Themenfolge ist noch nicht gegen den Jahresplan 2026 abgeglichen.'} Ferien und unterrichtsfreie Feiertage aus dem Originalplan sind berücksichtigt. Planung bis {displayDate(horizon)}. Angaben ohne Gewähr.</p>
      {horizon > plan.holidays[plan.holidays.length-1][1] && <p className="lesson-plan-notice">Für einen Teil des Planungszeitraums fehlen im Originalplan noch Ferientermine. Spätere Termine können sich ändern.</p>}
    </>}
  </div>;
}
function LessonRow({item,onBook}:{item:Lesson;onBook?:()=>void}) { const content=<><div><small>{displayDate(item.date)}</small><strong>{topicLabel(item.topic)}</strong><p>{item.title}</p>{item.vacation&&<small>Ferienunterricht</small>}</div><time>{item.time} Uhr</time></>;if(onBook)return <button type="button" className="lesson-row lesson-row-book" onClick={onBook} aria-label={`${displayDate(item.date)}, ${item.title}, Unterricht erfassen`}>{content}</button>;return <article className="lesson-row"><div><small>{displayDate(item.date)}</small><strong>{topicLabel(item.topic)}</strong><p>{item.title}</p>{item.vacation && <small>Ferienunterricht</small>}</div><time>{item.time} Uhr</time></article>; }
