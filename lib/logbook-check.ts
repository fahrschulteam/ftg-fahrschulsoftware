export type BookTrip = { id: string; vehicle: string; driver: string; tripDate: string; startTime: string; endTime: string; startOdometer: number; endOdometer: number; category: string; purpose: string; destination: string; source: string; note: string; createdAt: string; lockedAt: string; startLocation: string; staffId: string };
export type BookDay = { id: string; vehicle: string; staffId: string; driver: string; tripDate: string; startOdometer: number; previousOdometer: number | null; endOdometer: number | null; startLocation: string; endLocation: string; openedAt: string; closedAt: string };
export type BookCheckpoint = { id: string; dayId: string; type: string; odometer: number; location: string; recordedAt: string; note: string };
export type BookCorrection = { id: string; tripId: string; staffId: string; driver: string; before: string; after: string; reason: string; createdAt: string };
export function effectiveTrips(trips: BookTrip[], corrections: BookCorrection[]): BookTrip[] {
  const latest = new Map<string, BookCorrection>();
  for (const correction of [...corrections].sort((a,b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))) latest.set(correction.tripId, correction);
  return trips.map(trip => { const correction = latest.get(trip.id); return correction ? { ...trip, ...JSON.parse(correction.after) } : trip; });
}
export function checkDay(day: BookDay, trips: BookTrip[], checkpoints: BookCheckpoint[]) {
  const issues: string[] = [];
  const relevant = trips.filter(t => t.vehicle === day.vehicle && t.driver === day.driver && t.tripDate === day.tripDate).sort((a,b) => a.startOdometer - b.startOdometer || a.endOdometer - b.endOdometer || a.createdAt.localeCompare(b.createdAt));
  if(day.previousOdometer !== null && day.previousOdometer !== day.startOdometer) issues.push(`Vor Tagesbeginn: Fahrzeugstand ${day.previousOdometer} km weicht vom tatsächlichen Beginn ${day.startOdometer} km ab. Übergang mit der Verwaltung klären.`);
  let cursor = day.startOdometer;
  for (const trip of relevant) {
    if (trip.startOdometer > cursor) issues.push(`${trip.startOdometer-cursor} km ohne Fahrtzuordnung (${cursor}–${trip.startOdometer} km).`);
    if (trip.startOdometer < cursor) issues.push(`Überschneidung bei ${trip.purpose}: Start ${trip.startOdometer} km, vorheriger Stand ${cursor} km.`);
    if (!trip.purpose || !trip.category || (!['lehrfahrt','privat','wohnung_betrieb'].includes(trip.category) && !trip.destination)) issues.push(`Angaben fehlen bei ${trip.purpose || 'einer Fahrt'}.`);
    cursor = Math.max(cursor, trip.endOdometer);
  }
  if (day.endOdometer !== null && day.endOdometer !== cursor) issues.push(`Tagesendstand ${day.endOdometer} km stimmt nicht mit dem letzten Fahrtende ${cursor} km überein.`);
  for (const point of checkpoints.filter(c => c.dayId === day.id)) {
    if (point.odometer > cursor) issues.push(`Kilometer am Kontrollpunkt ${point.odometer} km sind noch nicht vollständig zugeordnet.`);
  }
  const points = checkpoints.filter(c => c.dayId === day.id).sort((a,b) => a.recordedAt.localeCompare(b.recordedAt));
  const lastPause = [...points].reverse().find(p => p.type === 'pause_start' || p.type === 'pause_end');
  if (lastPause?.type === 'pause_start') issues.push('Pause wurde noch nicht beendet.');
  return { issues: [...new Set(issues)], cursor, trips: relevant };
}
