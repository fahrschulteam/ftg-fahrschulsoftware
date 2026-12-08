import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { legacySnapshots, legacyTrainings } from '@/db/schema';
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
