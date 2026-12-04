"use client";
import SearchableSelect from '@/components/searchable-select';

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, ChevronRight, CircleAlert, ClipboardCheck, Search, ShieldCheck, UserRound, XCircle } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

type TestStatus = "nicht_gestartet" | "in_pruefung" | "bestanden" | "fehler";
type TestCase = { id: string; area: string; title: string; situation: string; owner: string; status: TestStatus; note: string; criteria: string[] };

const TESTS: TestCase[] = [
  { id: "selbstzahler", area: "Abrechnung", title: "Normaler Selbstzahler", situation: "Ein Fahrschüler meldet sich für Klasse B an, erhält Fahrstunden, Rechnung und bezahlt vollständig.", owner: "Buchhaltung", status: "nicht_gestartet", note: "", criteria: ["Vertrag und aktuelle Preisliste sind zugeordnet", "Erbrachte Leistungen erscheinen genau einmal", "Rechnung und Zahlung stimmen überein", "Ausbildungsstand und Finanzstatus bleiben getrennt"] },
  { id: "rate-verzug", area: "Abrechnung", title: "Ratenzahlung mit Zahlungsverzug", situation: "Eine vereinbarte Monatsrate geht nicht rechtzeitig ein und muss automatisch erkannt werden.", owner: "Buchhaltung", status: "nicht_gestartet", note: "", criteria: ["Fälligkeit und offener Restbetrag sind korrekt", "Teilzahlungen werden berücksichtigt", "Zahlungserinnerung wird fristgerecht vorbereitet", "Mahnablauf stoppt nach Zahlung oder vereinbartem Aufschub", "Fahrlehrer sieht nur den freigegebenen Bürohinweis"] },
  { id: "arbeitgeber", area: "Kostenträger", title: "Arbeitgeber übernimmt vollständig", situation: "Ein Unternehmen übernimmt sämtliche vereinbarten Ausbildungskosten für einen Mitarbeiter.", owner: "Büro", status: "nicht_gestartet", note: "", criteria: ["Rechnungsanschrift und Zahlungsziel stammen vom Arbeitgeber", "Fahrschüler und Kostenträger sind eindeutig verbunden", "Kostenübernahme ist in der Akte hinterlegt", "Rechnung wird nicht versehentlich an den Fahrschüler gestellt"] },
  { id: "mehrere-zahler", area: "Kostenträger", title: "Mehrere Zahler und Kostenbegrenzung", situation: "Der Arbeitgeber übernimmt Überland-, Autobahn- und Nachtfahrten, der Fahrschüler Übungsstunden und ein weiterer Kostenträger maximal 3.000 Euro.", owner: "Buchhaltung", status: "nicht_gestartet", note: "", criteria: ["Leistungsarten werden dem richtigen Zahler zugeordnet", "Höchstbetrag wird nicht überschritten", "Darüber hinausgehende Kosten wechseln zum festgelegten Zahler", "Getrennte Rechnungen und Debitorenzuordnungen entstehen korrekt"] },
  { id: "bildungsgutschein", area: "Förderung", title: "Bildungsgutschein mit Ablaufdatum", situation: "Eine geförderte Maßnahme wird mit Gültigkeit, Kostenzusage und Stundenumfang verwaltet.", owner: "Förderberatung", status: "nicht_gestartet", note: "", criteria: ["Gültigkeitszeitraum und Maßnahmendaten sind erfasst", "Bewilligte Leistungen und Grenzen werden überwacht", "Ablauf und Ausschöpfung erzeugen rechtzeitig Warnungen", "Interne Abrechnungsdaten bleiben im Fahrschülerportal geschützt"] },
  { id: "standortwechsel", area: "Standorte", title: "Standortübergreifende Ausbildung", situation: "Ein in Lingen angelegter Fahrschüler besucht Unterricht an einem anderen Standort und fährt mit einem dortigen Fahrlehrer.", owner: "Büro", status: "nicht_gestartet", note: "", criteria: ["Es entsteht keine doppelte Fahrschülerakte", "Theorie und Praxis werden derselben Ausbildung zugerechnet", "Berechtigte Mitarbeiter sehen den vollständigen Stand", "Standortbezogene Auswertungen bleiben korrekt"] },
  { id: "krankheit-vertretung", area: "Planung", title: "Krankheit und Vertretung", situation: "Ein Fahrlehrer meldet sich krank; Fahrstunden, Prüfung und BKF-Unterricht sind betroffen.", owner: "Disposition", status: "nicht_gestartet", note: "", criteria: ["Diagnose wird nicht abgefragt", "Alle betroffenen Termine werden angezeigt", "Vertretung kann ohne Doppelbuchung geplant werden", "Fahrschüler und Teilnehmer erhalten freigegebene Informationen", "Arbeitszeit und Krankheit werden korrekt getrennt"] },
  { id: "pruefungsergebnis", area: "Prüfungen", title: "Prüfungstermin und Ergebnis", situation: "Eine Theorie- und spätere Praxisprüfung werden geplant, durchgeführt und ausgewertet.", owner: "Büro", status: "nicht_gestartet", note: "", criteria: ["Klasse, Prüfort, Termin, Fahrlehrer und Fahrzeug sind vollständig", "Ergebnis und Wiederholungsfrist werden gespeichert", "Fahrschüler sieht nur freigegebene Informationen", "Statistik nach Klasse, Fahrlehrer und Standort wird aktualisiert"] },
  { id: "arbeitszeit-kurs", area: "Personal", title: "Sonstige Tätigkeit eines Fahrlehrers", situation: "Ein Fahrlehrer unterrichtet ADR Basis und nimmt an einer eigenen Fortbildung teil.", owner: "Personal", status: "nicht_gestartet", note: "", criteria: ["Dozententätigkeit und Teilnahme sind unterscheidbar", "Beginn, Ende und Pause ergeben die korrekte Arbeitszeit", "Kurs und Kostenstelle sind zugeordnet", "Doppelerfassung aus Kalender und manueller Eingabe wird verhindert", "DATEV-Lohnübergabe erhält die richtige Lohnart"] },
  { id: "ausfall-fahrstunde", area: "Ausbildung", title: "Nicht wahrgenommene Fahrstunde", situation: "Ein Fahrschüler erscheint nicht zu einer geplanten Fahrstunde; eine Ausfallentschädigung ist vertraglich vorgesehen.", owner: "Büro", status: "nicht_gestartet", note: "", criteria: ["Terminstatus wird nachvollziehbar geändert", "Keine Ausbildungsleistung wird bescheinigt", "Ausfallentschädigung folgt der gültigen Vereinbarung", "Fahrlehrer-Arbeitszeit und Fahrschülerabrechnung bleiben getrennt", "Änderung erscheint im Protokoll"] },
  { id: "online-anmeldung", area: "Website", title: "Online-Anmeldung von der Internetseite", situation: "Ein Interessent meldet sich auf der FTG-Internetseite für eine Fahrerlaubnisklasse an; die Anmeldung wird automatisch an das System übertragen.", owner: "Büro / Website", status: "nicht_gestartet", note: "", criteria: ["Alle Pflichtangaben und Einwilligungen werden sicher übertragen", "Der Eingang erscheint genau einmal mit Zeitstempel und Herkunft ‚Website‘", "Das Büro erhält eine sichtbare Dashboard-Meldung und der Zähler für neue Anmeldungen steigt", "Der Datensatz bleibt bis zur Büroprüfung im Eingangskorb", "Eine vorhandene Person löst eine Dublettenwarnung statt einer zweiten Akte aus", "Der Interessent erhält eine Eingangsbestätigung", "Ein Übertragungsfehler wird protokolliert und automatisch erneut versucht"] },
];

const labels: Record<TestStatus, string> = { nicht_gestartet: "Nicht gestartet", in_pruefung: "In Prüfung", bestanden: "Bestanden", fehler: "Fehler gefunden" };

export default function TestsPage() {
  const [items, setItems] = useState(TESTS);
  const [filter, setFilter] = useState<"alle" | TestStatus>("alle");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<TestCase | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/tests").then((response) => response.ok ? response.json() : Promise.reject())
      .then((value: unknown) => {
        const data = value as { tests?: Array<{ testId: string; status: TestStatus; owner: string; note: string }> };
        if (!data.tests?.length) return;
        setItems((current) => current.map((item) => {
          const saved = data.tests?.find((entry) => entry.testId === item.id);
          return saved ? { ...item, status: saved.status, owner: saved.owner || item.owner, note: saved.note } : item;
        }));
      }).catch(() => undefined);
  }, []);

  const counts = useMemo(() => ({
    offen: items.filter((item) => item.status === "nicht_gestartet").length,
    pruefung: items.filter((item) => item.status === "in_pruefung").length,
    bestanden: items.filter((item) => item.status === "bestanden").length,
    fehler: items.filter((item) => item.status === "fehler").length,
  }), [items]);

  const visible = items.filter((item) => (filter === "alle" || item.status === filter) && `${item.title} ${item.area} ${item.situation}`.toLowerCase().includes(query.toLowerCase()));

  async function save(test: TestCase) {
    setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/tests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ testId: test.id, status: test.status, owner: test.owner, note: test.note }) });
      if (!response.ok) throw new Error();
      setItems((current) => current.map((item) => item.id === test.id ? test : item));
      setSelected(test); setMessage("Prüfergebnis wurde gespeichert.");
    } catch { setMessage("Speichern war nicht möglich. Bitte erneut versuchen."); }
    finally { setSaving(false); }
  }

  return <main className="min-h-screen bg-background text-foreground">
    <header className="sticky top-0 z-20 border-b border-border bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1220px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3"><div className="hidden border-l border-border pl-3 sm:block"><p className="text-sm font-bold">Praxistests</p><p className="text-xs text-muted-foreground">Projekt- und Prüf-App</p></div></div>
        <a className="secondary-button" href="/"><ArrowLeft size={16} /> Übersicht</a>
      </div>
    </header>

    <div className="mx-auto max-w-[1220px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-bold text-primary">Abnahmekatalog</p><h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Funktioniert die Software im echten Alltag?</h1><p className="mt-2 max-w-3xl text-sm text-muted-foreground sm:text-base">Jeden Fall später mit Testdaten vollständig durchspielen. Ein Bereich gilt erst als abgenommen, wenn alle Kriterien erfüllt sind.</p></div></div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TestSummary label="Nicht gestartet" value={counts.offen} tone="slate" icon={<CircleAlert size={20} />} />
        <TestSummary label="In Prüfung" value={counts.pruefung} tone="amber" icon={<ClipboardCheck size={20} />} />
        <TestSummary label="Bestanden" value={counts.bestanden} tone="green" icon={<CheckCircle2 size={20} />} />
        <TestSummary label="Fehler gefunden" value={counts.fehler} tone="red" icon={<XCircle size={20} />} />
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <div className="border-b border-border p-4 sm:p-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-lg font-extrabold">Praxistests</h2><p className="text-sm text-muted-foreground">{items.length} verbindliche Musterfälle</p></div><label className="relative block sm:w-72"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Testfall suchen" className="h-11 w-full rounded-xl border border-input bg-white pl-9 pr-3 text-base outline-none focus:border-primary sm:text-sm" /></label></div>
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">{(["alle", "nicht_gestartet", "in_pruefung", "bestanden", "fehler"] as const).map((value) => <button key={value} onClick={() => setFilter(value)} className={`filter-chip ${filter === value ? "filter-active" : ""}`}>{value === "alle" ? "Alle" : labels[value]}</button>)}</div>
        </div>
        <div className="divide-y divide-border">{visible.map((test) => <button key={test.id} className="test-row" onClick={() => { setSelected({ ...test }); setMessage(""); }}><div className="min-w-0 text-left"><p className="text-xs font-bold uppercase tracking-wide text-primary">{test.area}</p><h3 className="mt-1 text-base font-extrabold">{test.title}</h3><p className="mt-1 line-clamp-2 text-sm leading-5 text-muted-foreground">{test.situation}</p><p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground"><UserRound size={13} />{test.owner}</p></div><span className={`test-status test-${test.status}`}>{labels[test.status]}</span><ChevronRight className="text-muted-foreground" size={19} /></button>)}</div>
      </section>
    </div>

    <Sheet open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}>
      <SheetContent className="w-full gap-0 overflow-y-auto border-l border-border bg-white p-0 sm:max-w-xl">{selected && <><SheetHeader className="border-b border-border px-5 py-5 pr-12 sm:px-7"><p className="text-xs font-bold uppercase tracking-wide text-primary">{selected.area}</p><SheetTitle className="text-xl font-extrabold leading-7">{selected.title}</SheetTitle><SheetDescription>{selected.situation}</SheetDescription></SheetHeader><div className="space-y-6 px-5 py-5 sm:px-7">
        <div><h3 className="text-sm font-extrabold">Abnahmekriterien</h3><div className="mt-3 space-y-2">{selected.criteria.map((criterion) => <div key={criterion} className="criterion-row"><ShieldCheck size={17} /><span>{criterion}</span></div>)}</div></div>
        <div className="grid gap-4 sm:grid-cols-2"><label className="field-label">Prüfstatus<SearchableSelect className="form-control" value={selected.status} onChange={(event) => setSelected({ ...selected, status: event.target.value as TestStatus })}><option value="nicht_gestartet">Nicht gestartet</option><option value="in_pruefung">In Prüfung</option><option value="bestanden">Bestanden</option><option value="fehler">Fehler gefunden</option></SearchableSelect></label><label className="field-label">Zuständig<input className="form-control" value={selected.owner} onChange={(event) => setSelected({ ...selected, owner: event.target.value })} /></label></div>
        <label className="field-label">Testergebnis und offene Fehler<textarea className="form-control min-h-40 resize-y py-3" rows={7} value={selected.note} onChange={(event) => setSelected({ ...selected, note: event.target.value })} placeholder="Testablauf, Ergebnis und erforderliche Korrekturen festhalten …" /></label>
        <button className="primary-button w-full sm:w-auto" disabled={saving} onClick={() => void save(selected)}>{saving ? "Wird gespeichert …" : "Prüfergebnis speichern"}</button>
        {message && <p className={`save-message ${message.includes("nicht") ? "save-error" : ""}`}>{message}</p>}
      </div></>}</SheetContent>
    </Sheet>
  </main>;
}

function TestSummary({ label, value, icon, tone }: { label: string; value: number; icon: React.ReactNode; tone: "slate" | "amber" | "green" | "red" }) {
  return <article className={`summary-card summary-${tone}`}><div className="summary-icon">{icon}</div><div><p className="text-2xl font-extrabold leading-none">{value}</p><p className="mt-1 text-xs font-semibold opacity-75 sm:text-sm">{label}</p></div></article>;
}
