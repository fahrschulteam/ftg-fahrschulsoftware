// Verwaltung: Mitarbeiter-Abgleich mit der Fahrschulverwaltung ein-/ausschalten und letzten Lauf anzeigen.
import { lastStaffSync, setStaffSyncEnabled, staffSyncEnabled } from '@/lib/staff-sync';
const headers = { 'Cache-Control': 'no-store' };
export async function GET() { return Response.json({ enabled: await staffSyncEnabled(), last: await lastStaffSync() }, { headers }); }
export async function PUT(request: Request) {
  const body = await request.json().catch(() => ({})) as { enabled?: unknown };
  if (typeof body.enabled !== 'boolean') return Response.json({ error: 'Ungültige Einstellung.' }, { status: 400, headers });
  await setStaffSyncEnabled(body.enabled);
  return Response.json({ ok: true, enabled: body.enabled }, { headers });
}
