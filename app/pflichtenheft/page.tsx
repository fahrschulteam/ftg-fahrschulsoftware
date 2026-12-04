"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, Banknote, BookOpenCheck, Building2, Car, CheckCircle2, ClipboardList,
  CreditCard, FileCheck2, GraduationCap, Landmark, LockKeyhole, Printer, Smartphone,
  Stethoscope, UsersRound, Globe2,
} from "lucide-react";

type Status = "offen" | "in_pruefung" | "erledigt";
type SavedRequirement = { requirementId: string; status: Status };
type Chapter = {
  number: string; id: string; title: string; purpose: string; icon: React.ReactNode;
  requirements: string[]; points: string[]; phase: "Kernsystem" | "Erweiterung";
};

const chapters: Chapter[] = [
  {
    number: "01", id: "grundlagen", title: "Projektgrundlagen und Systemrahmen",
    purpose: "Eine zentrale, browserbasierte Fahrschulsoftware für Büro, Fahrlehrer, Dozenten und Fahrschüler.",
    icon: <ClipboardList size={20} />, requirements: [], phase: "Kernsystem",
    points: ["Nutzung unter Windows, Android, iOS, macOS und Linux", "Installierbare Web-App für PC, Tablet und Smartphone", "Zentraler Datenbestand mit rollenabhängigen Ansichten", "Modularer Aufbau mit später zuschaltbaren Bereichen", "Offline-Erfassung ausgewählter mobiler Tätigkeiten"],
  },
  {
    number: "02", id: "standorte", title: "Standorte, Benutzer und Berechtigungen",
    purpose: "Alle FTG-Standorte arbeiten gemeinsam, ohne dass jeder Nutzer sämtliche Daten sehen oder ändern darf.",
    icon: <Building2 size={20} />, requirements: ["standorte", "dsgvo"], phase: "Kernsystem",
    points: ["Standortübergreifende Anlage und Betreuung von Fahrschülern", "Eigene Räume, Fahrzeuge, Unterrichtszeiten, Preislisten und Kostenstellen je Standort", "Rollen für Geschäftsleitung, Standortleitung, Büro, Buchhaltung, Fahrlehrer, Dozenten und Fahrschüler", "Berechtigungen zum Sehen, Bearbeiten, Freigeben, Exportieren und Löschen", "Zwei-Faktor-Anmeldung, Geräteübersicht und Änderungsprotokoll"],
  },
  {
    number: "03", id: "fahrschueler", title: "Fahrschülerverwaltung und Portal",
    purpose: "Die vollständige Akte vom Erstkontakt bis zur bestandenen Fahrerlaubnis wird an einer Stelle geführt.",
    icon: <UsersRound size={20} />, requirements: [], phase: "Kernsystem",
    points: ["Stammdaten, Fahrerlaubnisklassen, Verträge und Einwilligungen", "Checklisten für klassenspezifische Antragsunterlagen", "Theorieanwesenheiten, Übungsstunden und Sonderfahrten", "Persönliches Portal mit Terminen, Ausbildungsstand und Dokumenten", "Upload fehlender Unterlagen mit Prüfung durch das Büro", "Mehrsprachige Hinweise und Lernmaterialien"],
  },
  {
    number: "04", id: "ausbildung", title: "Ausbildungsplanung und Nachweise",
    purpose: "Theorie und Praxis werden vollständig geplant, dokumentiert und rechtssicher nachgewiesen.",
    icon: <GraduationCap size={20} />, requirements: ["fahrlg", "fahrlehrer-app"], phase: "Kernsystem",
    points: ["Terminplanung für Fahrstunden, Theorieunterricht und Prüfungen", "Gesetzlicher Ausbildungsnachweis je Fahrerlaubnisklasse", "Grundfahraufgaben, Lernziele und Ausbildungsfortschritt", "Theorieanmeldung über zeitlich begrenzten QR-Code mit Dozentenbestätigung", "Abgleich von Fahrlehrer, Fahrschüler und Ausbildungsfahrzeug", "Ausfall, Vertretung und Neuverteilung bei Krankheit"],
  },
  {
    number: "05", id: "pruefungen", title: "Prüfungsverwaltung und Auswertung",
    purpose: "Prüfaufträge, Termine und Ergebnisse werden nachvollziehbar verwaltet und ausgewertet.",
    icon: <BookOpenCheck size={20} />, requirements: ["tuev"], phase: "Kernsystem",
    points: ["Theorie- und Praxisprüfung mit Termin, Ort, Klasse und Ergebnis", "Status und Gültigkeit des Prüfauftrags", "Prüfungsfahrzeug und verantwortlicher Fahrlehrer", "Ergebnisse insgesamt sowie nach Klasse, Standort und Fahrlehrer", "Wiederholungsfristen und fehlende Voraussetzungen", "Vorbereitete optionale Anbindung an TÜV NORD"],
  },
  {
    number: "06", id: "abrechnung", title: "Abrechnung, Raten und Mahnwesen",
    purpose: "Leistungen, Rechnungen und Zahlungen bleiben auch bei Raten oder mehreren Kostenträgern konsistent.",
    icon: <CreditCard size={20} />, requirements: ["preise", "raten"], phase: "Kernsystem",
    points: ["Preislisten und Leistungen je Klasse und Standort", "Rechnungen, Gutschriften und ZUGFeRD-Ausgabe", "Ratenplan mit Anzahlung, Fälligkeiten und Schlussrate", "Automatische Erkennung säumiger Raten", "Zahlungserinnerungen automatisch oder nach Bürofreigabe", "Teilzahlungen, Rücklastschriften und Zahlungsaufschub", "Getrennte Rechnungen bei mehreren Zahlern"],
  },
  {
    number: "07", id: "foerderung", title: "Förderung und Kostenträger",
    purpose: "Bildungsgutscheine und Kostenübernahmen werden mit Gültigkeit, Grenzen und Abrechnung verwaltet.",
    icon: <Landmark size={20} />, requirements: ["bildungsgutschein"], phase: "Kernsystem",
    points: ["Agentur für Arbeit, Jobcenter, Rentenversicherung und weitere Kostenträger", "Vollständige oder anteilige Kostenübernahme", "Höchstbeträge, Stundenbegrenzungen und Gültigkeitsdauer", "Regeln für Fehlstunden und zusätzliche Fahrstunden", "Warnung bei ausgeschöpfter Kostenübernahme", "AZAV-relevante Unterlagen und Nachweise"],
  },
  {
    number: "08", id: "personal", title: "Fahrlehrer-App, Personal und Arbeitszeit",
    purpose: "Fahrlehrer erfassen Ausbildung, Kurse, sonstige Tätigkeiten und Abwesenheiten direkt mobil.",
    icon: <Smartphone size={20} />, requirements: ["fahrlehrer-app", "datev-lohn"], phase: "Kernsystem",
    points: ["Tagesansicht mit Fahrstunden, Theorie, Prüfungen und Kursen", "Urlaub, Krankheit, Fortbildung und Freizeitausgleich", "BKF-Module 1–5 und 5P, Grundqualifikation Lkw und Bus", "Gabelstapler-, Ladekran-, Baumaschinen- und Ladungssicherungskurse", "ADR Basis, Aufbaukurs Tank und ADR-Fortbildung", "Trennung von Dozent, Unterstützung und eigener Teilnahme", "Vorbereitende Lohnbuchhaltung mit DATEV-Übergabe"],
  },
  {
    number: "09", id: "kurse", title: "Lehrgänge und Teilnehmerverwaltung",
    purpose: "Berufskraftfahrer- und Fachlehrgänge werden vom Kurskalender bis zum Nachweis organisiert.",
    icon: <FileCheck2 size={20} />, requirements: [], phase: "Erweiterung",
    points: ["Kursplanung mit Raum, Dozent, Teilnehmerzahl und Standort", "Online-Anmeldung, Warteliste und Teilnehmerkommunikation", "Anwesenheiten, Bescheinigungen und Ablaufdaten", "Unterrichtsmaterialien und Dozenteneinsatz", "Übernahme freigegebener Termine in den Website-Kurskalender", "Kurskalkulation und Auslastung"],
  },
  {
    number: "10", id: "fuhrpark", title: "Fuhrpark und Fahrzeugeinsatz",
    purpose: "Fahrzeuge werden passend zur Ausbildung geplant und technisch überwacht.",
    icon: <Car size={20} />, requirements: ["fahrzeugkalender", "fahrtenbuch"], phase: "Erweiterung",
    points: ["Fahrzeugstammdaten, Fahrerlaubnisklassen und Standorte", "Kalender mit Terminen, Sperrzeiten und Doppelbuchungsprüfung", "Kilometerstände, Schäden, Wartung, HU und SP", "Zuordnung zu Fahrstunden und Prüfungen", "Optionales elektronisches Fahrtenbuch", "Spätere Anbindung von GPS- oder Fahrzeugsteckern"],
  },
  {
    number: "11", id: "schnittstellen", title: "Schnittstellen und Datenaustausch",
    purpose: "Doppelerfassung wird vermieden, ohne fremde Systeme unsicher zu automatisieren.",
    icon: <Banknote size={20} />, requirements: ["datev-rewe", "datev-lohn", "tuev"], phase: "Erweiterung",
    points: ["DATEV Rechnungsdatenservice oder Buchungsstapel", "DATEV LODAS beziehungsweise Lohn und Gehalt", "Lohnimportdatenservice für Stamm- und Bewegungsdaten", "Bankumsätze und automatischer Zahlungsabgleich", "TÜV-NORD-Anbindung nur über freigegebene Schnittstelle", "Import aus der bisherigen Verwaltungssoftware", "Website-Schnittstelle für Unterrichtszeiten und Kurskalender"],
  },
  {
    number: "12", id: "sicherheit", title: "Datenschutz, Recht und Qualitätssicherung",
    purpose: "Personen-, Ausbildungs- und Finanzdaten werden geschützt und Änderungen bleiben nachvollziehbar.",
    icon: <LockKeyhole size={20} />, requirements: ["dsgvo", "fahrlg", "raten"], phase: "Kernsystem",
    points: ["Datenschutzinformation, Einwilligungen und Auftragsverarbeitung", "Aufbewahrungs- und Löschkonzept", "Versionshistorie für Verträge und Vereinbarungen", "GoBD-Verfahrensdokumentation und unveränderbare Buchungsbelege", "Rechtliche Prüfung der Vertrags- und Ratenvorlagen", "Freigabeworkflows für sensible Aktionen", "Protokollierung sicherheitsrelevanter Änderungen"],
  },
  {
    number: "13", id: "online-anmeldung", title: "Online-Anmeldung und Eingangskorb",
    purpose: "Anmeldungen von der FTG-Internetseite werden sicher, vollständig und ohne Doppelerfassung in die Fahrschulsoftware übernommen.",
    icon: <Globe2 size={20} />, requirements: ["online-anmeldung", "dsgvo"], phase: "Kernsystem",
    points: [
      "Responsive Anmeldeformulare für Fahrschüler und Kursteilnehmer auf der FTG-Internetseite",
      "Erfassung von Kontaktdaten, Geburtsdatum, Anschrift, gewünschter Fahrerlaubnisklasse, bevorzugtem Standort und Kontaktweg",
      "Bei Minderjährigen zusätzliche Erfassung der gesetzlichen Vertretung; Kostenträger kann abweichend angegeben werden",
      "Datenschutzinformation und erforderliche Einwilligungen werden vor dem Absenden bestätigt und protokolliert",
      "Verschlüsselte Übertragung über eine freigegebene Schnittstelle; keine manuelle Übernahme aus E-Mails",
      "Neue Anmeldung landet zunächst im zentralen Eingangskorb mit Status ‚Prüfung erforderlich‘",
      "Dashboard-Meldung mit Name, Fahrerlaubnisklasse, gewünschtem Standort, Herkunft ‚Website‘ und Eingangszeit",
      "Gut sichtbarer Zähler für neue und noch nicht bearbeitete Anmeldungen",
      "Büro prüft und ergänzt die Angaben, ordnet Preisliste, Vertrag und zuständigen Standort zu und übernimmt den Datensatz erst danach als aktiven Fahrschüler",
      "Dublettenprüfung anhand von Name, Geburtsdatum, E-Mail und Telefonnummer mit Warnung vor der Übernahme",
      "Eindeutige Übertragungs-ID verhindert eine doppelte Anlage bei wiederholtem Absenden oder technischen Wiederholungen",
      "Automatische Eingangsbestätigung an den Anmeldenden; fehlgeschlagene Übertragungen werden protokolliert und erneut zugestellt",
      "Spam-Schutz, Eingabeprüfung, Berechtigungen und vollständiges Änderungsprotokoll",
    ],
  },
];

export default function PflichtenheftPage() {
  const [stored, setStored] = useState<SavedRequirement[]>([]);

  useEffect(() => {
    fetch("/api/requirements").then((response) => response.ok ? response.json() : Promise.reject())
      .then((data: unknown) => setStored((data as { requirements?: SavedRequirement[] }).requirements ?? []))
      .catch(() => undefined);
  }, []);

  const completed = useMemo(() => chapters.filter((chapter) => chapter.requirements.length > 0 && chapter.requirements.every((id) => stored.find((item) => item.requirementId === id)?.status === "erledigt")).length, [stored]);

  function chapterStatus(chapter: Chapter) {
    const statuses = chapter.requirements.map((id) => stored.find((item) => item.requirementId === id)?.status).filter(Boolean) as Status[];
    if (!chapter.requirements.length || !statuses.length) return { label: "Entwurf", className: "chapter-draft" };
    if (statuses.length === chapter.requirements.length && statuses.every((status) => status === "erledigt")) return { label: "Geprüft", className: "chapter-done" };
    if (statuses.some((status) => status === "in_pruefung" || status === "erledigt")) return { label: "In Prüfung", className: "chapter-review" };
    return { label: "Offen", className: "chapter-open" };
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-white/95 backdrop-blur print:static">
        <div className="mx-auto flex max-w-[1220px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3"><img src="/ftg-logo.jpg" alt="Fahrschulteam" className="h-11 w-auto max-w-[190px] object-contain sm:h-12 sm:max-w-[245px]" /><div className="hidden border-l border-border pl-3 sm:block"><p className="text-sm font-bold">Pflichtenheft</p><p className="text-xs text-muted-foreground">Neue Fahrschulsoftware</p></div></div>
          <div className="flex items-center gap-2 print:hidden"><a className="secondary-button" href="/"><ArrowLeft size={16} /> Übersicht</a><button className="primary-button" onClick={() => window.print()}><Printer size={16} /><span className="hidden sm:inline">Drucken</span></button></div>
        </div>
      </header>

      <div className="mx-auto max-w-[1220px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <section className="pflichtenheft-cover">
          <div><p className="text-sm font-bold uppercase tracking-wider text-primary">Arbeitsstand · 16. September 2026</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Pflichtenheft<br />FTG Fahrschulsoftware</h1><p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">Verbindliche Arbeitsgrundlage für die schrittweise Entwicklung der Bürosoftware, Fahrlehrer-App und des Fahrschülerportals.</p></div>
          <div className="pflichtenheft-progress"><p className="text-sm font-bold text-muted-foreground">Kapitelstand</p><p className="mt-1 text-4xl font-black text-primary">{completed}<span className="text-xl text-muted-foreground"> / {chapters.length}</span></p><p className="mt-2 text-sm text-muted-foreground">vollständig geprüft</p></div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="print:hidden">
            <div className="sticky top-24 rounded-2xl border border-border bg-white p-3 shadow-sm">
              <p className="px-2 pb-2 text-xs font-extrabold uppercase tracking-wide text-muted-foreground">Kapitel</p>
              <nav className="space-y-1" aria-label="Kapitelübersicht">{chapters.map((chapter) => <a key={chapter.id} className="toc-link" href={`#${chapter.id}`}><span>{chapter.number}</span>{chapter.title}</a>)}</nav>
            </div>
          </aside>

          <section className="space-y-4">
            {chapters.map((chapter) => {
              const state = chapterStatus(chapter);
              return <article key={chapter.id} id={chapter.id} className="chapter-card">
                <div className="chapter-head">
                  <div className="chapter-number">{chapter.number}</div>
                  <div className="chapter-icon">{chapter.icon}</div>
                  <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-extrabold sm:text-xl">{chapter.title}</h2><span className={`chapter-status ${state.className}`}>{state.label}</span><span className="phase-badge">{chapter.phase}</span></div><p className="mt-2 text-sm leading-6 text-muted-foreground sm:text-base">{chapter.purpose}</p></div>
                </div>
                <div className="chapter-points">{chapter.points.map((point) => <div key={point} className="chapter-point"><CheckCircle2 size={16} /> <span>{point}</span></div>)}</div>
              </article>;
            })}
          </section>
        </div>

        <footer className="mt-8 rounded-2xl border border-border bg-white p-5 text-sm text-muted-foreground">
          <div className="flex items-start gap-3"><Stethoscope className="mt-0.5 shrink-0 text-primary" size={19} /><p><strong className="text-foreground">Prüfhinweis:</strong> Vertragsmuster, Datenschutz, GoBD, Ausbildungsnachweise, Ratenvereinbarungen und externe Schnittstellen müssen vor dem Echtbetrieb durch die jeweils zuständige Fachstelle freigegeben werden.</p></div>
        </footer>
      </div>
    </main>
  );
}
