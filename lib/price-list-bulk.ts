import { contractStart } from './price-change';
import { studentClasses } from './class-training';

// Sammelzuordnung der Preisliste: Jede Ausbildung (Klasse) ohne hinterlegte
// Preisliste bekommt die Preisliste, die am Tag des Vertragsabschlusses galt.
// Bereits zugeordnete Preislisten werden nie geändert (Wechsel nur über
// Preisänderungsvereinbarung).

export type BulkStudent = { id: string; studentNo: string; firstName: string; lastName: string; licenseClass: string; status: string; data: Record<string, unknown> };
export type BulkVersion = { effectiveFrom: string; source: string };
export type BulkItem = { studentId: string; studentNo: string; name: string; licenseClass: string; referenceDate: string; referenceSource: string; effectiveFrom: string; label: string };
export type ReviewItem = { studentId: string; studentNo: string; name: string; licenseClass: string; reason: string };

const SELF_PAYERS = new Set(['', 'selbstzahler', 'eltern/familie']);
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v);
const de = (v: string) => v.slice(0, 10).split('-').reverse().join('.');

export function planPriceLists(students: BulkStudent[], versions: BulkVersion[]) {
  const sorted = [...new Map(versions.filter(v => isDate(v.effectiveFrom)).map(v => [v.effectiveFrom.slice(0, 10), v])).values()]
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  const assign: BulkItem[] = [], review: ReviewItem[] = [];
  for (const s of students) {
    if (s.status === 'archiviert') continue;
    const name = `${s.lastName}, ${s.firstName}`.trim();
    const byClass = (s.data.classTraining || {}) as Record<string, Record<string, string>>;
    for (const c of studentClasses({ licenseClass: s.licenseClass, data: s.data })) {
      const ct = byClass[c] || {};
      if (isDate(ct.priceListEffectiveFrom) || isDate(s.data.priceListEffectiveFrom)) continue; // schon zugeordnet
      if (ct.completed === 'yes') continue; // abgeschlossene Ausbildung braucht keine Zuordnung mehr
      const payer = String(ct.payerType || s.data.payerType || '').trim().toLowerCase();
      const base = { studentId: s.id, studentNo: s.studentNo, name, licenseClass: c };
      if (!SELF_PAYERS.has(payer)) { review.push({ ...base, reason: `Kostenträger „${ct.payerType || s.data.payerType}“ – Sonderkonditionen prüfen` }); continue; }
      const ref = isDate(ct.contractDate) ? { d: ct.contractDate.slice(0, 10), src: 'Vertrag (Klasse)' }
        : contractStart(s.data) ? { d: contractStart(s.data), src: 'Vertrag' }
        : isDate(ct.trainingStart) ? { d: ct.trainingStart.slice(0, 10), src: 'Ausbildungsbeginn' }
        : isDate(s.data.trainingStart) ? { d: String(s.data.trainingStart).slice(0, 10), src: 'Ausbildungsbeginn' } : null;
      if (!ref) { review.push({ ...base, reason: 'Kein Vertragsdatum und kein Ausbildungsbeginn hinterlegt' }); continue; }
      const version = sorted.filter(v => v.effectiveFrom.slice(0, 10) <= ref.d).at(-1);
      if (!version) { review.push({ ...base, reason: `Keine Preisliste vor dem ${de(ref.d)} angelegt` }); continue; }
      assign.push({ ...base, referenceDate: ref.d, referenceSource: ref.src, effectiveFrom: version.effectiveFrom.slice(0, 10), label: `${version.source} · gültig ab ${de(version.effectiveFrom)}` });
    }
  }
  const byName = (a: { name: string; licenseClass: string }, b: { name: string; licenseClass: string }) => a.name.localeCompare(b.name, 'de') || a.licenseClass.localeCompare(b.licenseClass);
  return { assign: assign.sort(byName), review: review.sort(byName) };
}
