// Einstellungen „Automatische Nachrichten“ (Büro). GET liefert Schalter + Probelauf ohne Versand.
import { getDb } from '@/db';
import { appSettings } from '@/db/schema';
import { auditActor, writeAuditLog } from '@/lib/audit-log';
import { AUTO_MESSAGES_KEY, loadAutoMessageSettings, previewAutoMessages } from '@/lib/auto-messages-run';

export async function GET() {
  try {
    const [settings, preview] = await Promise.all([loadAutoMessageSettings(), previewAutoMessages()]);
    return Response.json({ settings, preview }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return Response.json({ error: 'Einstellungen konnten nicht geladen werden.' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const current = await loadAutoMessageSettings();
    const next = { ...current };
    if (typeof body.instructorDigest === 'boolean') next.instructorDigest = body.instructorDigest;
    if (typeof body.doubleClassFollowUp === 'boolean') next.doubleClassFollowUp = body.doubleClassFollowUp;
    if (typeof body.examRequestPush === 'boolean') next.examRequestPush = body.examRequestPush;
    if (typeof body.deadlineReminder === 'boolean') next.deadlineReminder = body.deadlineReminder;
    if (JSON.stringify(next) === JSON.stringify(current) && typeof body.instructorDigest !== 'boolean' && typeof body.doubleClassFollowUp !== 'boolean' && typeof body.examRequestPush !== 'boolean' && typeof body.deadlineReminder !== 'boolean') return Response.json({ error: 'Ungültige Einstellung.' }, { status: 400 });
    const now = new Date().toISOString(), value = JSON.stringify(next);
    await getDb().insert(appSettings).values({ key: AUTO_MESSAGES_KEY, value, updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: now } });
    await writeAuditLog({ entityType: 'settings', entityId: AUTO_MESSAGES_KEY, action: 'update', summary: 'Automatische Nachrichten geändert', details: { vorher: current, nachher: next }, actor: auditActor(request) }).catch(() => undefined);
    return Response.json({ ok: true, settings: next });
  } catch {
    return Response.json({ error: 'Einstellung konnte nicht gespeichert werden.' }, { status: 500 });
  }
}
