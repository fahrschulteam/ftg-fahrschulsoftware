"use client";
// Fortschrittsleiste der Fahrschülerakte: Anmeldung → Antragsverfahren → Ausbildung → Abrechnung → Prüfung.
// Jede Kachel zeigt den Stand auf einen Blick und springt zum passenden Abschnitt.
import { BookOpenCheck, FileBadge, CheckCircle2, ClipboardSignature, ReceiptText } from "lucide-react";
import { contractStart } from "@/lib/price-change";
import { applicationComplete, classDeadlines, headlineDeadline } from "@/lib/application-deadline";

type Ev = { id?: string; licenseClass?: string; kind: string; result?: string | null; eventDate?: string };
type Sv = { status: string; quantity: number; unitPriceCents: number; taxRate: number };
type State = "done" | "active" | "open";

const PRACTICE = ["uebungsfahrt", "ueberland", "autobahn", "dunkelheit", "grundfahraufgabe", "b197_schaltung", "b197_test", "testfahrt", "perfektionsfahrt", "unterweisung"];
const money = (c: number) => (c / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const de = (v: string) => new Date(v.slice(0, 10) + "T12:00:00").toLocaleDateString("de-DE");
const last = (items: Ev[]) => [...items].sort((a, b) => String(a.eventDate || "").localeCompare(String(b.eventDate || ""))).at(-1)?.result || "";
const resultText = (r: string) => r === "bestanden" ? "bestanden" : r === "nicht_bestanden" ? "nicht bestanden" : r ? "geplant" : "offen";

export default function RecordPhases({ data, events, services, onJump, licenseClass = "" }: { data: Record<string, unknown>; events: Ev[]; services: Sv[]; onJump: (tab: string) => void; licenseClass?: string }) {
  const signed = contractStart(data);
  const theory = events.filter((e) => e.kind === "theorie_grundstoff" || e.kind === "theorie_zusatzstoff").length;
  const drives = events.filter((e) => PRACTICE.includes(e.kind)).length;
  const openCents = services.filter((s) => s.status === "offen").reduce((n, s) => n + Math.round(s.quantity * s.unitPriceCents * (1 + s.taxRate / 100)), 0);
  const billed = services.some((s) => s.status !== "offen");
  const t = last(events.filter((e) => e.kind === "pruefung_theorie")), p = last(events.filter((e) => e.kind === "pruefung_praxis"));
  // Kopfzeile: Fristablauf (TÜV, 1 Jahr ab Antragsabgabe) statt Datum der Antragsabgabe.
  const deadlines = classDeadlines({ licenseClass, data }, new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }), events.map((e) => ({ id: e.id || "", licenseClass: e.licenseClass, kind: e.kind, eventDate: e.eventDate || "", result: e.result || "" })));
  const next = headlineDeadline(deadlines), several = deadlines.filter((d) => d.deadline && !d.completed).length > 1;
  const complete = applicationComplete(next);
  const deadlineText = !next ? "Nicht abgeschlossen · kein Antrag" : `${next.state === "expired" ? "Nicht abgeschlossen · Frist abgelaufen" : "Fristablauf"} ${de(next.deadline)}${several ? ` · ${next.licenseClass}` : ""}`;
  const phases: { key: string; tab: string; anchor?: string; title: string; text: string; state: State; icon: React.ReactNode; warn?: string }[] = [
    { key: "anmeldung", tab: "overview", title: "Anmeldung", icon: <ClipboardSignature size={18} />, state: signed ? "done" : "active", text: signed ? `Vertrag vom ${de(signed)}` : "Vertrag noch nicht unterschrieben" },
    { key: "antrag", tab: "overview", anchor: "antragsverfahren", title: "Antragsverfahren", icon: <FileBadge size={18} />, state: complete ? "done" : signed || next ? "active" : "open", warn: next?.state === "expired" ? "expired" : next?.state === "soon" ? "soon" : "", text: deadlineText },
    { key: "ausbildung", tab: "training", title: "Ausbildung", icon: <BookOpenCheck size={18} />, state: p === "bestanden" ? "done" : theory || drives ? "active" : "open", text: `${theory} Theorie · ${drives} Fahrstunden` },
    { key: "abrechnung", tab: "services", title: "Abrechnung", icon: <ReceiptText size={18} />, state: openCents ? "active" : billed ? "done" : "open", text: openCents ? `${money(openCents)} noch nicht abgerechnet` : billed ? "Alles abgerechnet" : "Noch keine Leistungen" },
    { key: "pruefung", tab: "exams", title: "Prüfung", icon: <CheckCircle2 size={18} />, state: p === "bestanden" ? "done" : t || p ? "active" : "open", text: `Theorie ${resultText(t)} · Praxis ${resultText(p)}` },
  ];
  return <nav className="record-phases" aria-label="Ausbildungsablauf">
    {phases.map((ph) => <a key={ph.key} href={`#${ph.anchor || "phase-" + ph.key}`} className={`record-phase is-${ph.state}${ph.warn ? " is-deadline-" + ph.warn : ""}`} onClick={() => onJump(ph.tab)}>
      <span className="record-phase-step" aria-label={ph.state === "done" ? "erledigt" : ph.state === "active" ? "in Arbeit" : "offen"}>{ph.state === "done" ? "✓" : null}</span>
      <span className="record-phase-body"><strong>{ph.icon}{ph.title}</strong><small>{ph.text}</small></span>
    </a>)}
  </nav>;
}
