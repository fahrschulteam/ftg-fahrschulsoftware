// DEGENER Runde 3; sources and interpretation documented in docs/BKF-RECHNER.md.
export type Transport = "C" | "D" | "CD";
export type Training = { selected: boolean; date: string };
export type ExternalTraining = { id: string; title: string; date: string; hours: string; knowledge: string[]; safety: "unknown" | "yes" | "no" };
export type BkfState = { transport: Transport; reference: string; start: string; expiry: string; own: Record<number, Training>; adr: Training; animal: Training; external: ExternalTraining[] };
export type BkfCourseDate = { id: string; title: string; appointmentDate: string; startTime: string; endTime: string; branch: string; status: string };
export type BkfModule = { nr: number; title: string; knowledgeC: readonly string[]; knowledgeD: readonly string[]; safety: boolean; slug: string };
export const KNOWLEDGE = [
  ["1.1", "Antrieb und Kraftübertragung"], ["1.2", "Sicherheitsausstattung"], ["1.3", "Kraftstoffverbrauch"], ["1.3a", "Verkehrsrisiken erkennen"],
  ["1.4", "Ladungssicherung Lkw"], ["1.5", "Fahrgastsicherheit"], ["1.6", "Ladungssicherung Bus"], ["2.1", "Sozialvorschriften"],
  ["2.2", "Vorschriften Güterverkehr"], ["2.3", "Vorschriften Personenverkehr"], ["3.1", "Verkehrsrisiken und Arbeitsunfälle"],
  ["3.2", "Kriminalität vorbeugen"], ["3.3", "Gesundheit schützen"], ["3.4", "Körperliche und geistige Verfassung"],
  ["3.5", "Notfälle"], ["3.6", "Unternehmensimage"], ["3.7", "Wirtschaft Güterverkehr"], ["3.8", "Wirtschaft Personenverkehr"],
] as const;
export const MODULES: readonly BkfModule[] = [
  { nr: 1, title: "Risikobewusstsein und Verhalten", knowledgeC: ["1.3", "1.3a", "3.1"], knowledgeD: ["1.3", "1.3a", "3.1"], safety: true, slug: "band1-risikobewusstsein-und-verhalten" },
  { nr: 2, title: "Rahmenbedingungen und Ereignisse", knowledgeC: ["1.3a", "1.4"], knowledgeD: ["1.3a", "1.5"], safety: true, slug: "band2-rahmenbedingungen-und-ereignisse" },
  { nr: 3, title: "Gefahrensituationen, Stress und Unfälle", knowledgeC: ["1.2", "2.1", "3.4", "3.5"], knowledgeD: ["1.2", "2.1", "3.4", "3.5"], safety: true, slug: "band3-gefahrensituationen-stress-und-unfaelle" },
  { nr: 4, title: "Firma – Fahrer – Fahrzeug", knowledgeC: ["2.1", "2.2", "3.6", "3.7"], knowledgeD: ["2.1", "2.2", "3.6", "3.7", "3.8"], safety: false, slug: "band4-firma-fahrer-fahrzeug" },
  { nr: 5, title: "Recht und Dokumente", knowledgeC: ["2.2"], knowledgeD: ["2.3"], safety: false, slug: "" },
];
export const localToday = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
export const initialBkfState = (): BkfState => ({ transport: "C", reference: localToday(), start: "", expiry: "", own: {}, adr: { selected: false, date: "" }, animal: { selected: false, date: "" }, external: [] });
export const formatDate = (date: string) => date.split("-").reverse().join(".");
export function yearsBefore(date: string, years: number) {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y - years, m, 0)).getUTCDate();
  return `${y - years}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
export function validDate(date: string) { return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number(date.slice(0, 4)) >= 1900 && !Number.isNaN(Date.parse(date)) && new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date; }
export function moduleKnowledge(module: BkfModule, transport: Transport) {
  if (transport === "C") return [...module.knowledgeC];
  if (transport === "D") return [...module.knowledgeD];
  return [...new Set([...module.knowledgeC, ...module.knowledgeD])];
}
export function moduleTitle(module: BkfModule, transport: Transport) {
  if (module.nr !== 5) return module.title;
  return transport === "C" ? "Recht und Dokumente im Güterkraftverkehr" : transport === "D" ? "Recht und Dokumente im Personenkraftverkehr" : "Recht und Dokumente im Güter- und Personenkraftverkehr";
}
export function moduleSource(module: BkfModule, transport: Transport) {
  if (module.nr !== 5) return `https://www.degener.de/produkt/bkf-weiterbildung-runde3-${module.slug}/`;
  return transport === "D" ? "https://www.degener.de/produkt/bkf-weiterbildung-runde3-band5p-recht-und-dokumente-im-personenkraftverkehr/" : "https://www.degener.de/produkt/bkf-weiterbildung-runde3-band5g-recht-und-dokumente-im-gueterkraftverkehr/";
}
const normalize = (value: string) => value.toLocaleLowerCase("de-DE").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
export function courseMatchesModule(course: Pick<BkfCourseDate, "title">, module: BkfModule, transport: Transport) {
  const title = normalize(course.title);
  const numbered = new RegExp(`(?:^| )(?:bkf |bkrfq |weiterbildung )?(?:modul|module|m) ?0?${module.nr}(?: |$)`).test(title);
  const phrase = normalize(moduleTitle(module, transport)).split(" ").filter(word => word.length > 3).filter(word => !["recht", "dokumente", "kraftverkehr"].includes(word));
  const descriptive = phrase.length >= 2 && phrase.filter(word => title.includes(word)).length >= 2;
  if (module.nr !== 5) return numbered || descriptive;
  const goods = /(?:^| )(?:5g|modul 5 g|guter|gueter)(?: |$)/.test(title);
  const people = /(?:^| )(?:5p|modul 5 p|personen)(?: |$)/.test(title);
  if (transport === "C") return (numbered || /recht.*dokument/.test(title)) && !people || goods;
  if (transport === "D") return (numbered || /recht.*dokument/.test(title)) && !goods || people;
  return numbered || goods || people || /recht.*dokument/.test(title);
}
export function matchingCourseDates(courses: BkfCourseDate[], module: BkfModule, transport: Transport, today = localToday()) {
  return courses.filter(course => course.appointmentDate >= today && !["abgesagt", "storniert"].includes(normalize(course.status)) && courseMatchesModule(course, module, transport)).sort((a, b) => `${a.appointmentDate} ${a.startTime}`.localeCompare(`${b.appointmentDate} ${b.startTime}`));
}
const hasArea = (knowledge: Set<string>, area: string) => [...knowledge].some(k => k.startsWith(`${area}.`));
export function evaluateBkf(state: BkfState, today = localToday()) {
  const reference = validDate(state.reference) ? state.reference : today;
  const start = validDate(state.start) ? state.start : yearsBefore(reference, 5);
  const errors: string[] = [];
  const notes: string[] = [];
  if (!validDate(state.reference)) errors.push("Bitte einen gültigen Stichtag eingeben.");
  if (state.start && (!validDate(state.start) || state.start > reference)) errors.push("Der Beginn des Weiterbildungszeitraums muss am oder vor dem Stichtag liegen.");
  if (state.expiry && !validDate(state.expiry)) errors.push("Bitte ein gültiges Ablaufdatum eingeben.");
  if (!state.start) notes.push("Zeitraum vorläufig: letzte fünf Jahre bis zum Stichtag. Beginn des aktuellen Weiterbildungszyklus abfragen; bereits für einen früheren Nachweis verwendete Schulungen nicht erneut eintragen.");
  if (state.expiry && validDate(state.expiry) && state.expiry < reference) notes.push("FQN / Schlüsselzahl 95 ist am Stichtag abgelaufen. Wiedereinstieg und Frist mit der zuständigen Stelle klären.");
  const credited: { title: string; hours: number; knowledge: string[]; provisional: boolean }[] = [];
  const knowledge = new Set<string>();
  const visited = new Set<number>();
  let safety = false;
  function dateStatus(date: string, title: string, special = false): "excluded" | "provisional" | "valid" {
    if (!date) { notes.push(`${title}: Abschlussdatum noch abfragen; vorläufig mitgerechnet.`); return "provisional"; }
    if (!validDate(date)) { errors.push(`${title}: ungültiges Datum.`); return "excluded"; }
    if (date > today || date > reference) { notes.push(`${title}: noch nicht abgeschlossen; nicht mitgerechnet.`); return "excluded"; }
    if (special ? date < yearsBefore(reference, 5) : date < start) { notes.push(`${title}: ${special ? "am Stichtag älter als fünf Jahre" : "vor dem angegebenen Weiterbildungszeitraum"}; nicht mitgerechnet.`); return "excluded"; }
    return "valid";
  }
  for (const module of MODULES) {
    const training = state.own[module.nr];
    if (!training?.selected) continue;
    const title = `Modul ${module.nr} – ${moduleTitle(module, state.transport)}`;
    const status = dateStatus(training.date, title);
    if (status === "excluded") continue;
    const kb = moduleKnowledge(module, state.transport);
    credited.push({ title, hours: 7, knowledge: kb, provisional: status === "provisional" });
    kb.forEach(k => knowledge.add(k)); safety ||= module.safety; visited.add(module.nr);
  }
  for (const [training, title] of [[state.adr, "ADR-Fahrerschulung"], [state.animal, "Tiertransport-Schulung"]] as const) {
    if (!training.selected) continue;
    const status = dateStatus(training.date, title, true);
    if (status === "excluded") continue;
    credited.push({ title, hours: 7, knowledge: [], provisional: true });
    notes.push(`${title}: 7 UE vorbehaltlich behördlicher Anrechnung; im aktuellen Zyklus nur einmal. Kenntnisbereiche und Verkehrssicherheit werden daraus nicht automatisch abgeleitet.`);
  }
  for (const [index, training] of state.external.entries()) {
    const title = training.title.trim() || `Externe Schulung ${index + 1}`;
    const hours = Number(training.hours.replace(",", "."));
    if (!Number.isFinite(hours) || hours < 7 || hours > 35) { errors.push(`${title}: 7 bis 35 UE angeben. Teilstücke nur als abgeschlossene Ausbildungseinheit zusammenfassen.`); continue; }
    const status = dateStatus(training.date, title);
    if (status === "excluded") continue;
    const kb = [...new Set(training.knowledge.filter(k => KNOWLEDGE.some(([key]) => key === k)))];
    if (!kb.length) notes.push(`${title}: Kenntnisbereiche von der Bescheinigung abfragen. Die Empfehlung kann sich dadurch ändern.`);
    if (training.safety === "unknown") notes.push(`${title}: Ausbildungseinheit zur Straßenverkehrssicherheit noch bestätigen lassen.`);
    credited.push({ title, hours, knowledge: kb, provisional: status === "provisional" || !kb.length || training.safety === "unknown" });
    // Completed Weiterbildung applies across license classes (§ 5(4) BKrFQG).
    kb.forEach(k => knowledge.add(k)); safety ||= training.safety === "yes";
  }
  const hours = credited.reduce((sum, item) => sum + item.hours, 0);
  const checks = (kb: Set<string>, total: number, safe: boolean) => [
    { title: "35 UE", ok: total >= 35 },
    ...["1", "2", "3"].map(area => ({ title: `Kenntnisbereich ${area}`, ok: hasArea(kb, area) })),
    { title: "Verkehrssicherheit", ok: safe },
  ];
  const currentChecks = checks(knowledge, hours, safety);
  const candidates = MODULES.filter(module => !visited.has(module.nr));
  // Exhaustive search: fewest bookings, then broadest additional coverage.
  const solutions: { modules: BkfModule[]; added: number }[] = [];
  for (let mask = 0; mask < (1 << candidates.length); mask++) {
    const modules = candidates.filter((_, index) => mask & (1 << index));
    const planned = new Set([...knowledge, ...modules.flatMap(module => moduleKnowledge(module, state.transport))]);
    if (checks(planned, hours + modules.length * 7, safety || modules.some(module => module.safety)).every(check => check.ok)) solutions.push({ modules, added: planned.size - knowledge.size });
  }
  solutions.sort((a, b) => a.modules.length - b.modules.length || b.added - a.added || a.modules.map(m => m.nr).join("").localeCompare(b.modules.map(m => m.nr).join("")));
  const best = solutions[0];
  const selected = best?.modules ?? [];
  const recommended = selected.map(module => {
    const kb = moduleKnowledge(module, state.transport);
    const reasons = ["1", "2", "3"].filter(area => !hasArea(knowledge, area) && kb.some(k => k.startsWith(`${area}.`))).map(area => `schließt Kenntnisbereich ${area}`);
    if (!safety && module.safety) reasons.push("ergänzt Verkehrssicherheit");
    const fresh = kb.filter(k => !knowledge.has(k));
    if (fresh.length) reasons.push(`neue Inhalte: ${fresh.join(", ")}`);
    if (!reasons.length) reasons.push("ergänzt den fehlenden Stundenumfang");
    return { ...module, title: moduleTitle(module, state.transport), knowledge: kb, reasons };
  });
  const planned = new Set([...knowledge, ...selected.flatMap(module => moduleKnowledge(module, state.transport))]);
  return { hours, missingHours: Math.max(0, 35 - hours), knowledge, credited, notes, errors, start, reference, currentChecks, plannedChecks: checks(planned, hours + selected.length * 7, safety || selected.some(module => module.safety)), recommended, alternatives: solutions.filter(s => s.modules.length === best?.modules.length && s.added === best?.added).slice(1, 4).map(s => s.modules), provisional: !state.start || credited.some(item => item.provisional), possible: Boolean(best), complete: currentChecks.every(check => check.ok) && !errors.length };
}
export function bkfSummary(state: BkfState, result: ReturnType<typeof evaluateBkf>) {
  return ["FTG · BKF-Modul-Rechner · DEGENER Runde 3", `Stichtag: ${formatDate(result.reference)} · ${state.transport}`, `Angaben für die Vorabauskunft: ${result.hours} / 35 UE`,
    ...result.credited.map(item => `${item.title}: ${item.hours} UE${item.provisional ? " (vorläufig)" : ""}`),
    ...(result.errors.length ? ["Eingaben zuerst korrigieren", ...result.errors] : result.complete ? ["Nach den Angaben keine weiteren Module erforderlich; Nachweise prüfen."] : ["Empfehlung:", ...result.recommended.map(module => `Modul ${module.nr}: ${module.title} – ${module.reasons.join("; ")}`)]),
    ...result.notes.map(note => `Hinweis: ${note}`), "Vorabauskunft; maßgeblich sind Nachweise und behördliche Anrechnung."].join("\n");
}
