import QRCode from 'qrcode';
import { createOfficePairing, listOfficeDevices, removeOfficeDevice } from '@/lib/office-devices';
import { portalOrigin } from '@/lib/portal-auth';

// Nur für angemeldete Büro-Personen (Middleware). Die E-Mail stammt aus der geprüften Anmeldung.
const officeEmail = (request: Request) => request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase() || '';

export async function GET() {
  try { return Response.json({ devices: await listOfficeDevices() }, { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return Response.json({ error: 'Geräte konnten nicht geladen werden.' }, { status: 500 }); }
}

export async function POST(request: Request) {
  try {
    const email = officeEmail(request);
    if (!email) return Response.json({ error: 'Bitte am PC in der Schülerverwaltung anmelden.' }, { status: 401 });
    const { code, expiresAt } = await createOfficePairing(email);
    // Öffentliche Adresse: das Handy braucht keine Cloudflare-Access-Anmeldung.
    const connectUrl = `${portalOrigin()}/buero-verbinden?code=${encodeURIComponent(code)}`;
    const qrCode = await QRCode.toDataURL(connectUrl, { width: 360, margin: 2, color: { dark: '#20242a', light: '#ffffff' } });
    return Response.json({ qrCode, connectUrl, expiresAt, email });
  } catch { return Response.json({ error: 'QR-Code konnte nicht erstellt werden.' }, { status: 500 }); }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json() as { id?: string };
    if (!id) return Response.json({ error: 'Gerät fehlt.' }, { status: 400 });
    await removeOfficeDevice(id); return Response.json({ ok: true });
  } catch { return Response.json({ error: 'Gerät konnte nicht abgemeldet werden.' }, { status: 500 }); }
}
