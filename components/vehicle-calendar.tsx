"use client";
// Fahrzeugkalender für Verwaltung und Fahrlehrer-App.
// Tagesansicht: eine Spalte je Fahrzeug. Wochenansicht: ein Fahrzeug, eine Spalte je Tag.
// Fahrstunden mit Fahrzeug erscheinen automatisch; zusätzlich gibt es Fahrzeugbuchungen und Sperrzeiten.
import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, CarFront, ChevronLeft, ChevronRight, FileText, Fuel, Lock, Plus, Trash2, Upload } from "lucide-react";
import TimeCalendar, { type CalendarDay } from "@/components/time-calendar";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

type Api = <T>(url: string, method?: string, body?: unknown) => Promise<T>;
type Vehicle = { id: string; plate: string; name: string; vehicleType: string; group?: string; licenseClasses: string[] };
type Booking = { id: string; vehicleId: string; staffId: string; staffName: string; bookingDate: string; startTime: string; endTime: string; licenseClass: string; note: string; isExam: boolean };
type Block = { id: string; vehicleId: string; fromDate: string; toDate: string; reason: string; note: string };
type Lesson = { id: string; vehicleId: string; date: string; startTime: string; endTime: string; instructor: string; type: string; licenseClass: string };
type Data = { vehicles: Vehicle[]; bookings: Booking[]; blocks: Block[]; lessons: Lesson[]; usage?: Record<string, number> };
type Person = { id: string; name: string };
type Draft = { id?: string; vehicleId: string; staffId: string; bookingDate: string; startTime: string; endTime: string; licenseClass: string; note: string; isExam: boolean };

const iso = (d: Date) => d.toLocaleDateString("sv-SE");
const addDays = (day: string, n: number) => { const d = new Date(`${day}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };
const monday = (day: string) => { const d = new Date(`${day}T12:00:00`); return addDays(day, -((d.getDay() + 6) % 7)); };
const label = (day: string, long = false) => new Date(`${day}T12:00:00`).toLocaleDateString("de-DE", long ? { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" } : { weekday: "short", day: "2-digit", month: "2-digit" });
const de = (day: string) => day.split("-").reverse().join(".");
const plus = (time: string, minutes: number) => { const [h, m] = time.split(":").map(Number); const v = Math.min(23 * 60 + 45, h * 60 + m + minutes); return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`; };
const groupOf = (v: Vehicle) => v.group || v.vehicleType || "Sonstige";
/** Fahrzeug-Auswahl: nach Gruppen mit Überschrift, innerhalb nach Name; „Name · Kennzeichen“. */
function VehicleOptions({ vehicles }: { vehicles: Vehicle[] }) {
  const groups: Array<[string, Vehicle[]]> = [];
  for (const v of vehicles) { const g = groupOf(v); const hit = groups.find(([name]) => name === g); if (hit) hit[1].push(v); else groups.push([g, [v]]); }
  return <>{groups.map(([g, list]) => <optgroup key={g} label={g}>{list.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.plate}</option>)}</optgroup>)}</>;
}
const LESSON_TYPES: Record<string, string> = { fahrstunde: "Fahrstunde", pruefung: "Prüfung", kurs: "Kurs", beratung: "Beratung", theorie: "Theorie" };
const BLOCK_REASONS = ["Wartung / TÜV", "Reparatur", "Werkstatt", "Reifenwechsel", "Sonstiges"];
const DOC_KINDS: Record<string, string> = { zulassung: "Fahrzeugschein", datenblatt: "Datenblatt", tuev: "TÜV-Bericht", versicherung: "Versicherung", sonstiges: "Sonstiges" };

export default function VehicleCalendar({ api, mode, staff = [], me, documentUrl, openDocument, favorites = [] }: { api: Api; mode: "office" | "driver"; staff?: Person[]; me?: Person; documentUrl: (id: string) => string; openDocument?: (id: string) => void; favorites?: string[] }) {
  const today = iso(new Date());
  const [day, setDay] = useState(today);
  const [view, setView] = useState<"day" | "week">("day");
  const [vehicleId, setVehicleId] = useState("");
  const MINE = "Meine Fahrzeuge";
  const [typeFilter, setTypeFilter] = useState(favorites.length ? MINE : "Alle");
  useEffect(() => { setTypeFilter(favorites.length ? MINE : "Alle"); }, [favorites.join("|")]);
  const [data, setData] = useState<Data>({ vehicles: [], bookings: [], blocks: [], lessons: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [details, setDetails] = useState<Vehicle | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const from = view === "day" ? day : monday(day), to = view === "day" ? day : addDays(monday(day), 6);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await api<Data>(`/api/vehicle-calendar?from=${from}&to=${to}`)); }
    catch (e) { setError(e instanceof Error ? e.message : "Fahrzeugkalender konnte nicht geladen werden."); }
    finally { setLoading(false); }
  }, [api, from, to]);
  useEffect(() => { void load(); }, [load]);

  const types = useMemo(() => [...(favorites.length ? [MINE] : []), "Alle", ...new Set(data.vehicles.map(groupOf))], [data.vehicles, favorites.length]);
  const bookable = favorites.length ? data.vehicles.filter((v) => favorites.includes(v.plate)) : data.vehicles;
  // Je Kategorie die meistgenutzten Fahrzeuge zuerst (Nutzung der letzten 8 und nächsten 4 Wochen); bei „Alle“ bleiben die Kategorien in ihrer Reihenfolge.
  const groupOrder = (v: Vehicle) => types.indexOf(groupOf(v));
  const used = (v: Vehicle) => data.usage?.[v.id] || 0;
  const shown = data.vehicles.filter((v) => typeFilter === "Alle" || (typeFilter === MINE ? favorites.includes(v.plate) : groupOf(v) === typeFilter))
    .map((v, i) => ({ v, i })).sort((a, b) => (typeFilter === "Alle" ? groupOrder(a.v) - groupOrder(b.v) : 0) || used(b.v) - used(a.v) || a.i - b.i).map((x) => x.v);
  const selected = data.vehicles.find((v) => v.id === vehicleId) || shown[0];
  const byId = (id: string) => data.vehicles.find((v) => v.id === id);
  const canEdit = (b: Booking) => mode === "office" || b.staffId === me?.id || b.staffName === me?.name;

  function entriesFor(vid: string, date: string) {
    const blocks = data.blocks.filter((b) => b.vehicleId === vid && b.fromDate <= date && b.toDate >= date).map((b) => ({ id: `block-${b.id}-${date}`, startTime: "", endTime: "", type: "pruefung", title: `Gesperrt · ${b.reason || "Sperrzeit"}`, detail: b.note || `${de(b.fromDate)}${b.toDate !== b.fromDate ? ` – ${de(b.toDate)}` : ""}`, onOpen: () => openDetails(vid) }));
    const bookings = data.bookings.filter((b) => b.vehicleId === vid && b.bookingDate === date).map((b) => ({ id: `booking-${b.id}`, startTime: b.startTime, endTime: b.endTime, type: b.isExam ? "pruefung" : "activity", title: b.staffName || "Buchung", detail: [b.isExam ? "Prüfung" : "", b.licenseClass && `Klasse ${b.licenseClass}`, b.note].filter(Boolean).join(" · "), onOpen: () => canEdit(b) ? setDraft({ ...b }) : setMessage(`${b.staffName} hat dieses Fahrzeug am ${de(b.bookingDate)} von ${b.startTime} bis ${b.endTime} Uhr gebucht.`) }));
    const lessons = data.lessons.filter((l) => l.vehicleId === vid && l.date === date).map((l) => ({ id: `lesson-${l.id}`, startTime: l.startTime, endTime: l.endTime, type: l.type === "pruefung" ? "pruefung" : l.type === "theorie" ? "theorie" : "fahrstunde", title: l.instructor || "Termin", detail: [LESSON_TYPES[l.type] || l.type, l.licenseClass && `Klasse ${l.licenseClass}`].filter(Boolean).join(" · "), onOpen: () => setLesson(l) }));
    return [...blocks, ...bookings, ...lessons];
  }

  const days: CalendarDay[] = view === "day"
    ? shown.map((v) => ({ date: v.id, label: v.plate, note: v.name, entries: entriesFor(v.id, day) }))
    : selected ? Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => ({ date: d, label: label(d), note: d === today ? "Heute" : undefined, entries: entriesFor(selected.id, d) })) : [];

  function newBooking(vid = view === "day" ? shown[0]?.id || "" : selected?.id || "", date = day, start = "08:00") {
    setMessage("");
    setDraft({ vehicleId: vid, staffId: mode === "driver" ? me?.id || "" : "", bookingDate: date, startTime: start, endTime: plus(start, 90), licenseClass: byId(vid)?.licenseClasses[0] || "", note: "", isExam: false });
  }
  async function run(task: () => Promise<void>) { setBusy(true); setMessage(""); try { await task(); await load(); } catch (e) { setMessage(e instanceof Error ? e.message : "Aktion fehlgeschlagen."); } finally { setBusy(false); } }
  function openDetails(vid: string) { const v = byId(vid); if (v) setDetails(v); }

  return <section className="vehicle-calendar">
    <div className="vehicle-calendar-controls">
      <div className="vehicle-calendar-nav">
        <button type="button" className="secondary-button icon-only" aria-label={view === "day" ? "Vorheriger Tag" : "Vorherige Woche"} onClick={() => setDay(addDays(day, view === "day" ? -1 : -7))}><ChevronLeft size={18} /></button>
        <label className="vehicle-calendar-date"><span className="sr-only">Datum</span><input className="form-control" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} /></label>
        <button type="button" className="secondary-button icon-only" aria-label={view === "day" ? "Nächster Tag" : "Nächste Woche"} onClick={() => setDay(addDays(day, view === "day" ? 1 : 7))}><ChevronRight size={18} /></button>
        {day !== today && <button type="button" className="secondary-button" onClick={() => setDay(today)}>Heute</button>}
      </div>
      <div className="vehicle-calendar-switch" role="group" aria-label="Ansicht">
        <button type="button" aria-pressed={view === "day"} className={view === "day" ? "is-active" : ""} onClick={() => setView("day")}>Tag · alle Fahrzeuge</button>
        <button type="button" aria-pressed={view === "week"} className={view === "week" ? "is-active" : ""} onClick={() => setView("week")}>Woche · ein Fahrzeug</button>
      </div>
      <button type="button" className="primary-button" onClick={() => newBooking()}><Plus size={18} /> Fahrzeug buchen</button>
    </div>
    <div className="vehicle-calendar-filters">
      {view === "day" ? <div className="vehicle-type-chips" role="group" aria-label="Fahrzeugart">{types.map((t) => <button key={t} type="button" aria-pressed={typeFilter === t} className={typeFilter === t ? "is-active" : ""} onClick={() => setTypeFilter(t)}>{t}</button>)}</div>
        : <label className="field-label vehicle-calendar-pick">Fahrzeug<select className="form-control" value={selected?.id || ""} onChange={(e) => setVehicleId(e.target.value)}><VehicleOptions vehicles={data.vehicles} /></select></label>}
      {view === "week" && selected && <button type="button" className="secondary-button" onClick={() => openDetails(selected.id)}><CarFront size={17} /> Tankbuch & Dokumente</button>}
    </div>
    {error && <p className="record-note" role="alert">{error}</p>}
    {message && !draft && <p className="vehicle-calendar-message" role="status">{message}</p>}
    {loading && !data.vehicles.length ? <p className="vehicle-calendar-empty">Fahrzeugkalender wird geladen …</p>
      : !days.length ? <p className="vehicle-calendar-empty">Keine Fahrzeuge in dieser Auswahl.</p>
      : <TimeCalendar days={days} label={view === "day" ? `Fahrzeuge am ${label(day, true)}` : `${selected?.plate} · ${selected?.name}`} onSlotSelect={(key, time) => view === "day" ? newBooking(key, day, time) : newBooking(selected?.id, key, time)} slotMinutes={30} />}
    {view === "day" && <p className="vehicle-calendar-hint"><CalendarDays size={15} /> Fahrstunden mit Fahrzeug stehen automatisch im Kalender. Auf eine freie Zeit tippen, um das Fahrzeug zu buchen. Tankbuch und Dokumente: Ansicht „Woche · ein Fahrzeug“.</p>}

    <Sheet open={Boolean(draft)} onOpenChange={(o) => { if (!o) { setDraft(null); setMessage(""); } }}>
      <SheetContent className="registration-sheet">
        <SheetHeader><SheetTitle>{draft?.id ? "Fahrzeugbuchung ändern" : "Fahrzeug buchen"}</SheetTitle><SheetDescription>Doppelbuchungen sind gesperrt – ist das Fahrzeug belegt, erscheint ein Hinweis.</SheetDescription></SheetHeader>
        {draft && <><div className="simple-form">
          <label className="field-label">Fahrzeug<select className="form-control" value={draft.vehicleId} onChange={(e) => setDraft({ ...draft, vehicleId: e.target.value, licenseClass: byId(e.target.value)?.licenseClasses[0] || draft.licenseClass })}><VehicleOptions vehicles={bookable.some((v) => v.id === draft.vehicleId) ? bookable : [...bookable, ...data.vehicles.filter((v) => v.id === draft.vehicleId)]} /></select></label>
          {mode === "office" && <label className="field-label">Fahrlehrer<select className="form-control" value={draft.staffId} onChange={(e) => setDraft({ ...draft, staffId: e.target.value })}><option value="">Bitte auswählen</option>{staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
          <label className="field-label">Datum<input className="form-control" type="date" value={draft.bookingDate} onChange={(e) => setDraft({ ...draft, bookingDate: e.target.value })} /></label>
          <div className="form-grid"><label className="field-label">Von<input className="form-control" type="time" step={900} value={draft.startTime} onChange={(e) => setDraft({ ...draft, startTime: e.target.value })} /></label><label className="field-label">Bis<input className="form-control" type="time" step={900} value={draft.endTime} onChange={(e) => setDraft({ ...draft, endTime: e.target.value })} /></label></div>
          {(byId(draft.vehicleId)?.licenseClasses.length || 0) > 1 ? <label className="field-label">Klasse<select className="form-control" value={draft.licenseClass} onChange={(e) => setDraft({ ...draft, licenseClass: e.target.value })}>{byId(draft.vehicleId)!.licenseClasses.map((c) => <option key={c} value={c}>Klasse {c}</option>)}</select></label>
            : <label className="field-label">Klasse<input className="form-control" value={draft.licenseClass} onChange={(e) => setDraft({ ...draft, licenseClass: e.target.value })} /></label>}
          <label className="vehicle-exam-toggle"><input type="checkbox" checked={draft.isExam} onChange={(e) => setDraft({ ...draft, isExam: e.target.checked })} /><span><strong>Prüfung</strong><small>Wird im Kalender rot markiert</small></span></label>
          <label className="field-label">Notiz<input className="form-control" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></label>
          {message && <p className="core-message core-message-error" role="alert">{message}</p>}
        </div>
        <div className="sheet-footer">
          <button className="secondary-button" onClick={() => setDraft(null)}>Abbrechen</button>
          {draft.id && <button className="secondary-button" disabled={busy} onClick={() => { if (confirm("Fahrzeugbuchung löschen?")) void run(async () => { await api(`/api/vehicle-calendar?id=${encodeURIComponent(draft.id!)}`, "DELETE"); setDraft(null); }); }}><Trash2 size={16} /> Löschen</button>}
          <button className="primary-button" disabled={busy || !draft.vehicleId || (mode === "office" && !draft.staffId)} onClick={() => void run(async () => { await api("/api/vehicle-calendar", draft.id ? "PUT" : "POST", draft); setDraft(null); })}>{busy ? "Wird gespeichert …" : "Buchung speichern"}</button>
        </div></>}
      </SheetContent>
    </Sheet>

    <Sheet open={Boolean(lesson)} onOpenChange={(o) => { if (!o) setLesson(null); }}>
      <SheetContent className="registration-sheet">
        <SheetHeader><SheetTitle>{lesson ? LESSON_TYPES[lesson.type] || "Termin" : "Termin"}</SheetTitle><SheetDescription>Belegt durch einen Termin aus dem Terminkalender.</SheetDescription></SheetHeader>
        {lesson && <div className="simple-form vehicle-lesson-info"><p><strong>{byId(lesson.vehicleId)?.plate}</strong> · {byId(lesson.vehicleId)?.name}</p><p>{label(lesson.date, true)} · {lesson.startTime}–{lesson.endTime} Uhr</p><p>Fahrlehrer: <strong>{lesson.instructor || "–"}</strong>{lesson.licenseClass && ` · Klasse ${lesson.licenseClass}`}</p><p className="vehicle-calendar-hint">Ändern oder verschieben über den Termin selbst.</p></div>}
      </SheetContent>
    </Sheet>

    <VehicleDetails api={api} mode={mode} vehicle={details} onClose={() => setDetails(null)} blocks={data.blocks.filter((b) => b.vehicleId === details?.id)} documentUrl={documentUrl} openDocument={openDocument} reload={load} me={me} />
  </section>;
}

function VehicleDetails({ api, mode, vehicle, onClose, blocks, documentUrl, openDocument, reload, me }: { api: Api; mode: "office" | "driver"; vehicle: Vehicle | null; onClose: () => void; blocks: Block[]; documentUrl: (id: string) => string; openDocument?: (id: string) => void; reload: () => Promise<void>; me?: Person }) {
  const [fuel, setFuel] = useState<Array<{ id: string; liters: number; staffName: string; note: string; fueledAt: string }>>([]);
  const [docs, setDocs] = useState<Array<{ id: string; kind: string; fileName: string; size: number; uploadedAt: string }>>([]);
  const [liters, setLiters] = useState(""), [fuelNote, setFuelNote] = useState("");
  const [block, setBlock] = useState({ fromDate: "", toDate: "", reason: BLOCK_REASONS[0], note: "" });
  const [docKind, setDocKind] = useState("zulassung");
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const id = vehicle?.id || "";
  const loadLists = useCallback(async () => {
    if (!id) return;
    const [f, d] = await Promise.all([api<{ entries: typeof fuel }>(`/api/vehicle-calendar?fuel=${encodeURIComponent(id)}`), api<{ documents: typeof docs }>(`/api/vehicle-calendar?documents=${encodeURIComponent(id)}`)]);
    setFuel(f.entries || []); setDocs(d.documents || []);
  }, [api, id]);
  useEffect(() => { setMessage(""); void loadLists().catch(() => setMessage("Daten konnten nicht geladen werden.")); }, [loadLists]);
  async function run(task: () => Promise<void>, done: string) { setBusy(true); setMessage(""); try { await task(); await loadLists(); await reload(); setMessage(done); } catch (e) { setMessage(e instanceof Error ? e.message : "Aktion fehlgeschlagen."); } finally { setBusy(false); } }
  async function upload(file: File) {
    const form = new FormData(); form.append("vehicleId", id); form.append("kind", docKind); form.append("file", file);
    const r = await fetch("/api/vehicle-calendar/documents", { method: "POST", body: form }); const j = await r.json() as { error?: string };
    if (!r.ok) throw new Error(j.error || "Hochladen fehlgeschlagen.");
  }
  const total = fuel.reduce((s, f) => s + Number(f.liters || 0), 0);
  return <Sheet open={Boolean(vehicle)} onOpenChange={(o) => { if (!o) onClose(); }}>
    <SheetContent className="registration-sheet vehicle-details-sheet">
      <SheetHeader><SheetTitle>{vehicle?.plate} · {vehicle?.name}</SheetTitle><SheetDescription>{vehicle?.vehicleType}{vehicle?.licenseClasses.length ? ` · Klasse ${vehicle.licenseClasses.join(", ")}` : ""}</SheetDescription></SheetHeader>
      {vehicle && <div className="simple-form vehicle-details">
        <section className="vehicle-detail-card"><h3><Lock size={17} /> Sperrzeiten</h3>
          {blocks.length ? <ul className="vehicle-detail-list">{blocks.map((b) => <li key={b.id}><div><strong>{b.reason || "Gesperrt"}</strong><small>{de(b.fromDate)}{b.toDate !== b.fromDate ? ` – ${de(b.toDate)}` : ""}{b.note ? ` · ${b.note}` : ""}</small></div>{mode === "office" && <button type="button" className="secondary-button icon-only" aria-label="Sperrzeit löschen" disabled={busy} onClick={() => void run(async () => { await api(`/api/vehicle-calendar?kind=block&id=${encodeURIComponent(b.id)}`, "DELETE"); }, "Sperrzeit gelöscht.")}><Trash2 size={16} /></button>}</li>)}</ul> : <p className="vehicle-calendar-empty">Keine Sperrzeit in der angezeigten Zeit.</p>}
          {mode === "office" && <div className="vehicle-detail-form"><div className="form-grid"><label className="field-label">Von<input className="form-control" type="date" value={block.fromDate} onChange={(e) => setBlock({ ...block, fromDate: e.target.value, toDate: block.toDate || e.target.value })} /></label><label className="field-label">Bis<input className="form-control" type="date" value={block.toDate} onChange={(e) => setBlock({ ...block, toDate: e.target.value })} /></label></div><div className="form-grid"><label className="field-label">Grund<select className="form-control" value={block.reason} onChange={(e) => setBlock({ ...block, reason: e.target.value })}>{BLOCK_REASONS.map((r) => <option key={r}>{r}</option>)}</select></label><label className="field-label">Notiz<input className="form-control" value={block.note} onChange={(e) => setBlock({ ...block, note: e.target.value })} /></label></div><button type="button" className="secondary-button" disabled={busy || !block.fromDate} onClick={() => void run(async () => { await api("/api/vehicle-calendar", "POST", { kind: "block", vehicleId: id, ...block }); setBlock({ fromDate: "", toDate: "", reason: BLOCK_REASONS[0], note: "" }); }, "Sperrzeit eingetragen.")}><Lock size={16} /> Sperrzeit eintragen</button></div>}
        </section>
        <section className="vehicle-detail-card"><h3><Fuel size={17} /> Tankbuch{fuel.length ? <small>{fuel.length} {fuel.length === 1 ? "Eintrag" : "Einträge"} · {total.toLocaleString("de-DE", { maximumFractionDigits: 1 })} l</small> : null}</h3>
          <div className="vehicle-detail-form vehicle-fuel-form"><label className="field-label">Getankt (Liter)<input className="form-control" inputMode="decimal" value={liters} placeholder="z. B. 48,5" onChange={(e) => setLiters(e.target.value)} /></label><label className="field-label">Notiz<input className="form-control" value={fuelNote} placeholder="z. B. km-Stand, Tankstelle" onChange={(e) => setFuelNote(e.target.value)} /></label><button type="button" className="secondary-button" disabled={busy || !liters} onClick={() => void run(async () => { await api("/api/vehicle-calendar", "POST", { kind: "fuel", vehicleId: id, liters, note: fuelNote, staffId: me?.id }); setLiters(""); setFuelNote(""); }, "Tankvorgang gespeichert.")}><Fuel size={16} /> Eintragen</button></div>
          {fuel.length > 0 && <ul className="vehicle-detail-list">{fuel.slice(0, 30).map((f) => <li key={f.id}><div><strong>{Number(f.liters).toLocaleString("de-DE")} l</strong><small>{new Date(f.fueledAt).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })} · {f.staffName}{f.note ? ` · ${f.note}` : ""}</small></div></li>)}</ul>}
        </section>
        <section className="vehicle-detail-card"><h3><FileText size={17} /> Dokumente</h3>
          {docs.length ? <ul className="vehicle-detail-list">{docs.map((d) => <li key={d.id}><div><a href={documentUrl(d.id)} target="_blank" rel="noreferrer" onClick={openDocument ? (e) => { e.preventDefault(); openDocument(d.id); } : undefined}><strong>{DOC_KINDS[d.kind] || "Dokument"}</strong></a><small>{d.fileName} · {(d.size / 1024 / 1024).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB</small></div>{mode === "office" && <button type="button" className="secondary-button icon-only" aria-label="Dokument löschen" disabled={busy} onClick={() => { if (confirm("Dokument löschen?")) void run(async () => { const r = await fetch(`/api/vehicle-calendar/documents?id=${encodeURIComponent(d.id)}`, { method: "DELETE" }); if (!r.ok) throw new Error("Löschen fehlgeschlagen."); }, "Dokument gelöscht."); }}><Trash2 size={16} /></button>}</li>)}</ul> : <p className="vehicle-calendar-empty">Keine Dokumente hinterlegt.</p>}
          {mode === "office" && <div className="vehicle-detail-form vehicle-doc-form"><label className="field-label">Art<select className="form-control" value={docKind} onChange={(e) => setDocKind(e.target.value)}>{Object.entries(DOC_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label className="secondary-button vehicle-upload"><Upload size={16} /> Datei hochladen<input type="file" accept="application/pdf,image/*" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void run(() => upload(f), "Dokument hochgeladen."); }} /></label></div>}
        </section>
        {message && <p className="vehicle-calendar-message" role="status">{message}</p>}
      </div>}
    </SheetContent>
  </Sheet>;
}
