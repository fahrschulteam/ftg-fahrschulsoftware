import { Car, School, Users } from "lucide-react";
import { registrationGroups } from "@/lib/registration-fields";

// Zusätzliche Anmeldeangaben in derselben Darstellung wie „Persönliche Angaben“ (Bezeichnung grau, Wert fett).
const shownInBasics = new Set(["guardianName", "guardianPhone", "guardianEmail"]);
const formatValue = (key: string, value: unknown) => {
  const text = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text) && /(Birth|OwnedSince|Since|Date)/.test(key)) return new Date(`${text}T12:00:00`).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  return text;
};

const shortLabel = (label: string) => { const map: Record<string, string> = { "vollständiger Name": "Name", "Straße, Hausnummer, PLZ und Ort": "Anschrift" }; if (map[label]) return map[label]; if (/^mindestens 30 Jahre/.test(label)) return "Voraussetzungen (30 Jahre, 5 Jahre Klasse B, max. 1 Punkt)"; if (/einverstanden/i.test(label)) return "Einverständnis zur Benennung"; return label.charAt(0).toLocaleUpperCase("de-DE") + label.slice(1); };

export default function RegistrationExtraSummary({ data, classes, birthDate }: { data: Record<string, unknown>; classes: string[]; birthDate: string }) {
  const groups = registrationGroups(data, classes, birthDate).filter((group) => group.title.startsWith("Begleitetes Fahren") || group.title === "Fahrschulwechsel" || group.title === "Gesetzliche Vertretung");
  const cards = groups.flatMap((group) => {
    const fields = group.fields.filter((field) => !shownInBasics.has(field.key) && String(data[field.key] ?? "").trim());
    if (!fields.length) return [];
    if (group.title.startsWith("Begleitetes Fahren")) {
      // Je Begleitperson ein eigener Block, Bezeichnungen ohne „Begleitperson n:“
      return [1, 2, 3].flatMap((n) => {
        const own = fields.filter((field) => new RegExp(`^bf17[A-Za-z]+${n}$`).test(field.key));
        if (!own.length) return [];
        return [{ key: `bf17-${n}`, title: `Begleitperson ${n} (BF17)`, icon: <Car size={18} />, rows: own.map((field) => ({ key: field.key, label: shortLabel(field.label.replace(/^Begleitperson \d+:\s*/, "")), value: formatValue(field.key, data[field.key]) })) }];
      });
    }
    return [{ key: group.title, title: group.title === "Gesetzliche Vertretung" ? "Weitere gesetzliche Vertretung" : group.title, icon: group.title === "Fahrschulwechsel" ? <School size={18} /> : <Users size={18} />, rows: fields.map((field) => ({ key: field.key, label: field.label.replace(/\s*\(falls [^)]*\)$/, ""), value: formatValue(field.key, data[field.key]) })) }];
  });
  if (!cards.length) return null;
  return <div className="registration-extra-summary">{cards.map((card) => <article className="detail-card record-basics-card" key={card.key}><h3>{card.icon}{card.title}</h3><dl className="record-facts">{card.rows.map((row) => <div key={row.key}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl></article>)}</div>;
}
