import { rawDb } from '@/db';
import { planPriceLists, type BulkStudent, type BulkVersion } from '@/lib/price-list-bulk';

async function load() {
  const db = rawDb();
  const [s, p] = await Promise.all([
    db.prepare("SELECT id, student_no, first_name, last_name, license_class, status, data FROM students WHERE status != 'archiviert'").all<{ id: string; student_no: string; first_name: string; last_name: string; license_class: string; status: string; data: string }>(),
    db.prepare('SELECT effective_from, source FROM price_catalog WHERE active = 1 ORDER BY effective_from').all<{ effective_from: string; source: string }>(),
  ]);
  const students: BulkStudent[] = (s.results || []).map(r => ({ id: r.id, studentNo: r.student_no, firstName: r.first_name, lastName: r.last_name, licenseClass: r.license_class, status: r.status, data: JSON.parse(r.data || '{}') }));
  const versions: BulkVersion[] = (p.results || []).map(r => ({ effectiveFrom: r.effective_from, source: r.source }));
  return { plan: planPriceLists(students, versions), versions: versions.length };
}

// Vorschau: nichts wird gespeichert.
export async function GET() {
  try { const { plan, versions } = await load(); return Response.json({ ...plan, versions }, { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return Response.json({ error: 'Vorschau konnte nicht erstellt werden.' }, { status: 500 }); }
}

// Übernehmen: plant neu (gleiche Regeln) und schreibt nur in noch leere Zuordnungen.
export async function POST() {
  try {
    const { plan } = await load(); const db = rawDb(); const now = new Date().toISOString(); let saved = 0;
    for (const item of plan.assign) {
      const path = '$.classTraining.' + JSON.stringify(item.licenseClass);
      const result = await db.prepare(`UPDATE students SET data = json_set(data, '$.classTraining', json(coalesce(json_extract(data, '$.classTraining'), '{}')), ?, json(json_set(coalesce(json_extract(data, ?), '{}'), '$.priceListEffectiveFrom', ?, '$.priceListSource', 'Sammelzuordnung nach Vertragsdatum'))), updated_at = ?
        WHERE id = ? AND coalesce(json_extract(data, ? || '.priceListEffectiveFrom'), '') = '' AND coalesce(json_extract(data, '$.priceListEffectiveFrom'), '') = ''`)
        .bind(path, path, item.effectiveFrom, now, item.studentId, path).run();
      saved += result.meta.changes || 0;
    }
    return Response.json({ ok: true, saved, review: plan.review.length });
  } catch { return Response.json({ error: 'Zuordnung konnte nicht gespeichert werden.' }, { status: 500 }); }
}
