export type LegacyRecord = Record<string, unknown>;
export type FullExport = { Meta: { FormatVersion: string; ErstelltAm: string }; Fahrschule: { Name: string; Filialen: Array<LegacyRecord & { Fahrschueler: LegacyRecord[] }>; Fahrlehrer: LegacyRecord[]; Fahrzeuge: LegacyRecord[] } };

export const obj = (value: unknown): LegacyRecord => value && typeof value === 'object' && !Array.isArray(value) ? value as LegacyRecord : {};
export const list = (value: unknown): LegacyRecord[] => Array.isArray(value) ? value.filter(v => v && typeof v === 'object' && !Array.isArray(v)) as LegacyRecord[] : [];
export const str = (value: unknown) => value == null ? '' : String(value).trim();
export function iso(value: unknown) {
  const raw = str(value);
  const german = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw);
  return german ? `${german[3]}-${german[2]}-${german[1]}` : /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
}
export function cents(value: unknown) { const n = Number(value); return Number.isFinite(n) ? Math.round(n * 100) : 0; }
export const key = (kind: string, source: unknown) => `degener:${kind}:${str(source)}`;
export function isFullExport(value: unknown): value is FullExport {
  const data = obj(value), meta = obj(data.Meta), school = obj(data.Fahrschule);
  return str(meta.FormatVersion) === '2.1' && Array.isArray(school.Filialen) && Array.isArray(school.Fahrlehrer) && Array.isArray(school.Fahrzeuge);
}
export function trainingSummary(student: LegacyRecord) {
  const rows = list(student.Ausbildungen);
  const selected = [...rows].sort((a,b) => (iso(b.Beginn) || '').localeCompare(iso(a.Beginn) || ''));
  const current = selected.find(a => !iso(a.Ende)) ?? selected[0];
  const byClass: Record<string, Record<string, string>> = {};
  for (const row of rows) {
    const c = str(row.Klasse);
    if (!c) continue;
    const previous = byClass[c];
    if (!previous || iso(row.Beginn) >= previous.trainingStart) byClass[c] = { trainingStart: iso(row.Beginn), trainingEnd: iso(row.Ende), contractDate: iso(row.Vertragsabschluss), trainingType: str(row.Typ), priceListSource: str(obj(row.AusbildungsPreise).PreislisteBezeichnung), completed: iso(row.Ende) ? 'yes' : '' };
  }
  return { current, classes: [...new Set(rows.map(a => str(a.Klasse)).filter(Boolean))], byClass };
}

// Enrich existing imports without replacing later edits in the new app.
export function exportStudentFields(raw:LegacyRecord,previous:LegacyRecord={}) {
 const {current,byClass}=trainingSummary(raw);
 const priorLicenses=list(raw.Vorbesitz).map(v=>({licenseClass:str(v.Klasse),acquiredAt:iso(v.Erworben)}));
 const existingLicense=priorLicenses.map(v=>v.licenseClass).filter(Boolean).join(', ');
 const patch:LegacyRecord={};
 for(const [k,v] of Object.entries({priorLicenses,existingLicense,trainingStart:iso(current?.Beginn),contractSignedAt:iso(current?.Vertragsabschluss)})) {
  if(v && (!Array.isArray(v)||v.length) && (!previous[k]||(Array.isArray(previous[k])&&!previous[k].length))) patch[k]=v;
 }
 const old=obj(previous.classTraining),merged:LegacyRecord={...old};
 for(const [c,fields] of Object.entries(byClass)) {
  const own=obj(old[c]);merged[c]={...own};
  for(const [k,v] of Object.entries({...fields,existingLicense})) if(v&&!own[k]) obj(merged[c])[k]=v;
 }
 if(JSON.stringify(merged)!==JSON.stringify(old))patch.classTraining=merged;
 return patch;
}
