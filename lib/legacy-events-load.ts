import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { legacySnapshots, legacyTrainings, students } from '@/db/schema';
import { legacyEvents } from './legacy-events';

// Alte Ausbildungsnachweise (DEGENER-Übernahme) eines Schülers als Ereignisse,
// mit Fahrlehrer- und Fahrzeugnamen. Wird von Schülerakte und Schüler-App genutzt.
export async function loadLegacyEvents(studentId: string) {
  const db = getDb();
  const historical = await db.select().from(legacyTrainings).where(eq(legacyTrainings.studentId, studentId));
  const names: { instructors: Record<string, string>; vehicles: Record<string, string> } = { instructors: {}, vehicles: {} };
  if (!historical.length) return [];
  const snapshots = await db.select({ kind: legacySnapshots.kind, sourceKey: legacySnapshots.sourceKey, payload: legacySnapshots.payload }).from(legacySnapshots).where(sql`${legacySnapshots.kind} IN ('staff', 'vehicle')`);
  for (const snapshot of snapshots) {
    const record = JSON.parse(snapshot.payload) as Record<string, unknown>;
    if (snapshot.kind === 'staff') names.instructors[snapshot.sourceKey] = [record.Vorname, record.Name].filter(Boolean).join(' ').trim();
    if (snapshot.kind === 'vehicle') names.vehicles[snapshot.sourceKey] = [record.Kennzeichen, record.Bezeichnung].filter(Boolean).join(' · ').trim();
  }
  return legacyEvents(historical, names);
}

/**
 * Fahrstunden und Praxisprüfungen aus der Fahrschuloffice-Übernahme für alle Fahrschüler mit mehreren Klassen.
 * Lädt nur die beiden benötigten Bereiche, weil der gesamte Altbestand sehr groß ist.
 */
export async function loadLegacyPractice(scope: string) {
  const rows = await getDb().select({
    id: legacyTrainings.id, studentId: legacyTrainings.studentId, licenseClass: legacyTrainings.licenseClass, startDate: legacyTrainings.startDate,
    trainingProgress: sql<string>`json_object('Fahrstunden', json_extract(${legacyTrainings.trainingProgress}, '$.Fahrstunden'), 'Praxispruefungen', json_extract(${legacyTrainings.trainingProgress}, '$.Praxispruefungen'))`,
  }).from(legacyTrainings).innerJoin(students, eq(students.id, legacyTrainings.studentId))
    .where(sql`json_array_length(${students.data}, '$.licenseClasses') > 1${scope === 'active' ? sql` AND ${students.status} <> 'archiviert'` : scope === 'archived' ? sql` AND ${students.status} = 'archiviert'` : sql``}`);
  return legacyEvents(rows as unknown as Parameters<typeof legacyEvents>[0]);
}
