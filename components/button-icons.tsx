"use client";
// Ergänzt eindeutige Text-Knöpfe in der ganzen App automatisch um ein passendes Symbol
// (z. B. „Drucken“ → Drucker, „Per E-Mail senden“ → Briefumschlag). Knöpfe, die schon ein
// Symbol haben, bleiben unverändert. Ändert sich die Beschriftung, wird das Symbol angepasst.
import { useEffect } from "react";

const P: Record<string, string> = {
  printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  next: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"/>',
};

// Reihenfolge ist wichtig: die erste passende Regel gewinnt.
const RULES: [RegExp, string][] = [
  [/e-?mail|per mail/i, "mail"],
  [/drucken|^pdf\b|pdf \//i, "printer"],
  [/herunterladen|download|exportieren|export\b|datev-?paket/i, "download"],
  [/hochladen|importieren|datei auswählen|upload/i, "upload"],
  [/stornier/i, "ban"],
  [/löschen|entfernen/i, "trash"],
  [/bearbeiten|ändern|korrigieren/i, "pencil"],
  [/speichern|übernehmen$/i, "save"],
  [/abbrechen|schließen|verwerfen/i, "x"],
  [/aktualisieren|erneut laden|neu laden|erneut versuchen/i, "refresh"],
  [/zurücksetzen/i, "reset"],
  [/kopieren/i, "copy"],
  [/ansehen|anzeigen|vorschau/i, "eye"],
  [/öffnen/i, "external"],
  [/senden|versenden|einladen|verschicken/i, "send"],
  [/anrufen/i, "phone"],
  [/freigeben|bestätigen|abschließen|erledigt/i, "check"],
  [/hinzufügen|anlegen|erfassen|vereinbaren|^neue?r?s?\b/i, "plus"],
  [/^weiter\b/i, "next"],
  [/^zurück\b/i, "back"],
  [/^filter/i, "filter"],
];

const SELECTOR = ":is(button,a).primary-button, :is(button,a).secondary-button, :is(button,a).danger-button";

function iconFor(text: string) {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t || t.length > 48) return "";
  for (const [re, name] of RULES) if (re.test(t)) return name;
  return "";
}

function decorate(el: Element) {
  const existing = el.querySelector(":scope > svg.ftg-auto-icon");
  const foreign = [...el.querySelectorAll("svg,img")].some((n) => !n.classList.contains("ftg-auto-icon"));
  const name = foreign ? "" : iconFor(el.textContent || "");
  if (existing && existing.getAttribute("data-icon") === name) return;
  existing?.remove();
  if (!name) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "ftg-auto-icon"); svg.setAttribute("data-icon", name); svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("width", "16"); svg.setAttribute("height", "16");
  svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "2"); svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round");
  svg.innerHTML = P[name];
  el.insertBefore(svg, el.firstChild);
}

export default function ButtonIcons() {
  useEffect(() => {
    let queued = false;
    const run = () => { queued = false; document.querySelectorAll(SELECTOR).forEach(decorate); };
    const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
    run();
    const observer = new MutationObserver((records) => { if (records.some((r) => !(r.target instanceof SVGElement))) schedule(); });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
