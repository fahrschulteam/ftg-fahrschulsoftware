// Daten aus der Fahrschuloffice-Übernahme für die Auswertungen.
// Es werden nur die jeweils benötigten Felder gelesen und in der Datenbank zusammengefasst, weil der Altbestand sehr groß ist.
import { rawDb } from '@/db';
import { iso, obj, str } from './full-export';
import { legacyEvents } from './legacy-events';

export type LegacyEnrollment = { studentId: string; licenseClass: string; date: string };
/** Anmeldedatum je Ausbildung: Vertragsabschluss, sonst Ausbildungsbeginn. */
export async function loadLegacyEnrollments(): Promise<LegacyEnrollment[]> {
  const { results } = await rawDb().prepare("SELECT student_id AS studentId, license_class AS licenseClass, CASE WHEN contract_date <> '' THEN contract_date ELSE start_date END AS date FROM legacy_trainings").all<LegacyEnrollment>();
  return results;
}

const scopeSql = (scope: string) => scope === 'active' ? "s.status <> 'archiviert'" : scope === 'archived' ? "s.status = 'archiviert'" : '1 = 1';

/** Theorie- und Fahrstunden je Schüler, nach Art zusammengefasst (gleiche Zuordnung wie in der Schülerakte). */
export async function loadLegacyTrainingTotals(scope: string) {
  type Row = { id: string; studentId: string; licenseClass: string; klasse: string | null; art: string | null; minutes: number; n: number };
  const read = (field: string) => rawDb().prepare(`SELECT t.id AS id, t.student_id AS studentId, t.license_class AS licenseClass, json_extract(x.value, '$.Klasse') AS klasse, ${field === 'Fahrstunden' ? "json_extract(x.value, '$.Art')" : "''"} AS art, COALESCE(CAST(json_extract(x.value, '$.DauerInMinuten') AS REAL), 0) AS minutes, COUNT(*) AS n
    FROM legacy_trainings t JOIN students s ON s.id = t.student_id, json_each(t.training_progress, '$.${field}') x WHERE ${scopeSql(scope)} GROUP BY 1, 2, 3, 4, 5, 6`).all<Row>();
  const [theory, practice] = await Promise.all([read('Theoriebesuche'), read('Fahrstunden')]);
  const expand = (rows: Row[], field: string) => rows.map(r => ({
    id: r.id, studentId: r.studentId, licenseClass: r.licenseClass, startDate: '',
    // Datum ist hier ohne Bedeutung. Einträge ohne Dauer zählen einzeln als eine Einheit.
    trainingProgress: JSON.stringify({ [field]: Array.from({ length: r.minutes > 0 ? 1 : r.n }, () => ({ Datum: '01.01.2000', Klasse: r.klasse, Art: r.art, DauerInMinuten: r.minutes * r.n })) }),
  }));
  return legacyEvents([...expand(theory.results, 'Theoriebesuche'), ...expand(practice.results, 'Fahrstunden')] as unknown as Parameters<typeof legacyEvents>[0]);
}

/** Rechnungsempfänger der jeweils neuesten Ausbildung, sofern er vom Schüler abweicht. */
export async function loadLegacyPayers() {
  const { results } = await rawDb().prepare("SELECT n.linked_id AS studentId, json_extract(n.payload, '$.Name') AS lastName, json_extract(n.payload, '$.Vorname') AS firstName, json_extract(a.value, '$.Beginn') AS start, json_extract(a.value, '$.Rechnungsempfaenger') AS payer FROM legacy_snapshots n, json_each(n.payload, '$.Ausbildungen') a WHERE n.kind = 'student' AND n.linked_id <> ''").all<{ studentId: string; lastName: string; firstName: string; start: string; payer: string | null }>();
  const latest = new Map<string, (typeof results)[number] & { day: string }>();
  for (const row of results) { const day = iso(str(row.start).slice(0, 10)), before = latest.get(row.studentId); if (!before || day > before.day || day === before.day && row.payer) latest.set(row.studentId, { ...row, day }); }
  const payers = new Map<string, Record<string, string>>();
  for (const row of latest.values()) {
    if (!row.payer) continue;
    let p: Record<string, unknown>; try { p = obj(JSON.parse(row.payer)); } catch { continue; }
    const company = str(p.Firma), person = [str(p.Vorname), str(p.Name)].filter(Boolean).join(' '), address = obj(p.Adresse);
    if (!company && (!person || person === [str(row.firstName), str(row.lastName)].filter(Boolean).join(' '))) continue;
    payers.set(row.studentId, { payerType: company ? 'Firma (aus Fahrschuloffice)' : 'Andere Person (aus Fahrschuloffice)', payerName: company || person, billingStreet: str(address.Strasse), billingPostalCode: str(address.PLZ), billingCity: str(address.Ort), billingEmail: str(p.Email) });
  }
  return payers;
}
/** Angaben in der App haben immer Vorrang vor dem Altbestand. */
export function withLegacyPayers<T extends { id: string; data: string }>(students: T[], payers: Map<string, Record<string, string>>): T[] {
  return students.map(s => {
    const payer = payers.get(s.id); if (!payer) return s;
    let d: Record<string, unknown>; try { d = obj(JSON.parse(s.data || '{}')); } catch { return s; }
    return str(d.payerType) || str(d.payerName) ? s : { ...s, data: JSON.stringify({ ...d, ...payer, billingEmail: str(d.billingEmail) || payer.billingEmail }) };
  });
}
