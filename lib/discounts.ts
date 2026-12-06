// Rabatte für ausgewählte Fahrschüler.
// Ein Rabatt wird am Schüler hinterlegt (data.discounts) und beim Erstellen einer
// Rechnung automatisch als eigene, negative Rechnungszeile ergänzt. Die regulären
// Preise bleiben dadurch unverändert und für den Kunden nachvollziehbar.

export type DiscountKind = "percent" | "once" | "per_unit";
export type Discount = {
  id: string;
  kind: DiscountKind;
  /** Prozent (bei "percent") oder Bruttobetrag in Cent (bei "once"/"per_unit"). */
  value: number;
  groups: string[];
  reason: string;
  validFrom: string;
  validTo: string;
  /** Höchstbetrag brutto in Cent über die gesamte Ausbildung, 0 = ohne Grenze. */
  maxCents: number;
  active: boolean;
  createdAt: string;
};

export const DISCOUNT_GROUPS: { key: string; label: string }[] = [
  { key: "fahrstunden", label: "Fahrstunden (Übungs-, Sonder-, Prüfungsfahrten)" },
  { key: "grundbetrag", label: "Grundbetrag" },
  { key: "lernmaterial", label: "Lehrmaterial" },
  { key: "pruefung", label: "Vorstellung zur Prüfung" },
  { key: "antrag", label: "Antrag / Unfallversicherung" },
  { key: "sonstiges", label: "Sonstige Leistungen" },
];

const DRIVING = new Set(["uebungsfahrt", "ueberland", "autobahn", "dunkelheit", "sonderfahrt", "b197_schaltung", "b197_test", "nachweisfahrt_b197", "pruefungsfahrt", "grundfahraufgabe", "testfahrt", "perfektionsfahrt", "fahrstunde", "gruppenfahrt"]);

/** Ordnet eine Leistungsart (z. B. „B:grundbetrag“) einer Rabattgruppe zu. */
export function discountGroup(kind: string): string {
  const k = String(kind || "").replace(/^[A-Z0-9]+:/, "").toLowerCase();
  if (DRIVING.has(k)) return "fahrstunden";
  if (k.startsWith("grundbetrag")) return "grundbetrag";
  if (k === "lernmaterial" || k === "lehrmaterial") return "lernmaterial";
  if (k === "theoriepruefung" || k === "praxispruefung") return "pruefung";
  if (k === "antrag" || k === "unfallversicherung") return "antrag";
  return "sonstiges";
}

const clean = (v: unknown, max = 120) => String(v ?? "").trim().slice(0, max);
const isDate = (v: string) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Prüft und normalisiert Rabatte aus Eingaben oder gespeicherten Daten. Wirft bei ungültigen Angaben. */
export function normalizeDiscounts(input: unknown, strict = false): Discount[] {
  if (!Array.isArray(input)) return [];
  const out: Discount[] = [];
  for (const raw of input.slice(0, 10)) {
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const kind = (["percent", "once", "per_unit"].includes(String(r.kind)) ? r.kind : "") as DiscountKind | "";
    const value = Math.round(Number(r.value) * (kind === "percent" ? 100 : 1)) / (kind === "percent" ? 100 : 1);
    const groups = Array.isArray(r.groups) ? r.groups.map(String).filter((g) => DISCOUNT_GROUPS.some((d) => d.key === g)) : [];
    const d: Discount = {
      id: clean(r.id, 60) || crypto.randomUUID(), kind: (kind || "percent") as DiscountKind, value: Number.isFinite(value) ? value : 0,
      groups: [...new Set(groups)], reason: clean(r.reason, 80), validFrom: clean(r.validFrom, 10), validTo: clean(r.validTo, 10),
      maxCents: Math.max(0, Math.round(Number(r.maxCents) || 0)), active: r.active !== false, createdAt: clean(r.createdAt, 40) || new Date().toISOString(),
    };
    if (strict) {
      if (!kind) throw new Error("Bitte die Rabattart wählen.");
      if (!d.reason) throw new Error("Bitte einen Grund für den Rabatt angeben (steht auf der Rechnung).");
      if (!d.groups.length) throw new Error("Bitte mindestens eine Leistungsgruppe für den Rabatt auswählen.");
      if (kind === "percent" && !(d.value > 0 && d.value <= 100)) throw new Error("Der Rabatt in Prozent muss zwischen 0 und 100 liegen.");
      if (kind !== "percent" && !(d.value > 0 && d.value <= 1_000_000)) throw new Error("Bitte einen gültigen Rabattbetrag eingeben.");
      if (!isDate(d.validFrom) || !isDate(d.validTo)) throw new Error("Ungültiges Datum beim Rabatt.");
      if (d.validFrom && d.validTo && d.validTo < d.validFrom) throw new Error("Das Ende des Rabatts liegt vor dem Beginn.");
    }
    if (d.value > 0 && d.groups.length) out.push(d);
  }
  return out;
}

export const euro = (cents: number) => (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });

/** Kurzbeschreibung für Rechnung, Vertrag und Schüler-App. */
export function discountLabel(d: Discount) {
  const amount = d.kind === "percent" ? `${d.value.toLocaleString("de-DE")} %` : d.kind === "once" ? `${euro(d.value)} einmalig` : `${euro(d.value)} je Einheit`;
  return `Rabatt ${d.reason} · ${amount}`;
}
export function discountScope(d: Discount) {
  const names = d.groups.map((g) => DISCOUNT_GROUPS.find((x) => x.key === g)?.label.replace(/ \(.*\)$/, "") ?? g);
  const period = d.validFrom || d.validTo ? ` · gültig ${d.validFrom ? "ab " + de(d.validFrom) : ""}${d.validFrom && d.validTo ? " " : ""}${d.validTo ? "bis " + de(d.validTo) : ""}` : "";
  return `auf ${names.join(", ")}${d.maxCents ? ` · höchstens ${euro(d.maxCents)}` : ""}${period}`;
}
const de = (v: string) => new Date(v + "T12:00:00").toLocaleDateString("de-DE");

export type DiscountEntry = { id: string; kind: string; description: string; quantity: number; unitPriceCents: number; taxRate: number; serviceDate: string };
export type DiscountItem = { description: string; quantity: number; unitPriceCents: number; taxRate: number; discountId: string };

const gross = (net: number, tax: number) => Math.round(net * (1 + tax / 100));
// Netto mit Nachkommastellen in Cent, damit der Bruttorabatt auf der Rechnung exakt (z. B. −13,00 €) erscheint.
const netOf = (grossCents: number, tax: number) => Math.round(grossCents / (1 + tax / 100) * 100) / 100;

/** Bereits gewährte Rabatte (brutto) je Rabatt-ID aus nicht stornierten Rechnungen. */
export function usedDiscounts(invoiceItemLists: string[]): Map<string, number> {
  const used = new Map<string, number>();
  for (const json of invoiceItemLists) {
    let items: unknown[] = [];
    try { items = JSON.parse(json || "[]"); } catch { continue; }
    for (const it of items as Array<Record<string, unknown>>) {
      const id = typeof it?.discountId === "string" ? it.discountId : "";
      if (!id) continue;
      const g = -Math.round(Number(it.quantity) * Number(it.unitPriceCents) * (1 + (Number(it.taxRate) || 0) / 100));
      used.set(id, (used.get(id) || 0) + g);
    }
  }
  return used;
}

/**
 * Berechnet die Rabattzeilen für eine Rechnung. Je Rabatt und Steuersatz entsteht
 * höchstens eine Zeile; ein Rabatt ist nie höher als die betroffenen Leistungen.
 */
export function discountItems(discounts: Discount[], entries: DiscountEntry[], used: Map<string, number>, today: string): DiscountItem[] {
  const items: DiscountItem[] = [];
  // Restbetrag je Leistung (brutto), damit mehrere Rabatte zusammen nie mehr als 100 % ergeben.
  const remaining = new Map(entries.map((e) => [e.id, gross(Math.round(e.quantity * e.unitPriceCents), e.taxRate)]));
  for (const d of discounts) {
    if (!d.active) continue;
    if (d.validTo && today > d.validTo) continue;
    const eligible = entries.filter((e) => e.unitPriceCents > 0 && d.groups.includes(discountGroup(e.kind)) && (!d.validFrom || e.serviceDate >= d.validFrom) && (!d.validTo || e.serviceDate <= d.validTo));
    if (!eligible.length) continue;
    let budget = d.maxCents ? Math.max(0, d.maxCents - (used.get(d.id) || 0)) : Infinity;
    if (d.kind === "once") budget = Math.min(budget, Math.max(0, d.value - (used.get(d.id) || 0)));
    if (budget <= 0) continue;
    const perTax = new Map<number, number>();
    for (const e of eligible) {
      const left = remaining.get(e.id) || 0;
      if (left <= 0 || budget <= 0) continue;
      let want = d.kind === "percent" ? Math.round(gross(Math.round(e.quantity * e.unitPriceCents), e.taxRate) * d.value / 100)
        : d.kind === "per_unit" ? Math.round(d.value * e.quantity) : left;
      want = Math.min(want, left, budget);
      if (want <= 0) continue;
      remaining.set(e.id, left - want); budget -= want;
      perTax.set(e.taxRate, (perTax.get(e.taxRate) || 0) + want);
    }
    for (const [taxRate, grossCents] of [...perTax.entries()].sort((a, b) => b[0] - a[0])) {
      const net = netOf(grossCents, taxRate);
      if (net <= 0) continue;
      items.push({ description: discountLabel(d) + (perTax.size > 1 ? ` (${taxRate} % USt.)` : ""), quantity: 1, unitPriceCents: -net, taxRate, discountId: d.id });
    }
  }
  return items;
}

export function invoiceTotals(items: Array<{ quantity: number; unitPriceCents: number; taxRate: number }>) {
  const net = items.reduce((s, i) => s + Math.round(i.quantity * i.unitPriceCents), 0);
  const tax = items.reduce((s, i) => s + (Math.round(i.quantity * i.unitPriceCents * (1 + i.taxRate / 100)) - Math.round(i.quantity * i.unitPriceCents)), 0);
  return { netAmountCents: net, taxAmountCents: tax, grossAmountCents: net + tax };
}
