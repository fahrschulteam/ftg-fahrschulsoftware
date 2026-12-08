import { officeDeviceCookie, redeemOfficePairing } from '@/lib/office-devices';

// Öffentlich erreichbar: löst den einmaligen QR-Code ein und setzt das Geräte-Cookie.
export async function POST(request: Request) {
  try {
    const { code, name } = await request.json() as { code?: string; name?: string };
    if (!code || !/^[a-f0-9]{64}$/.test(code)) return Response.json({ error: 'Der Verbindungscode fehlt oder ist ungültig.' }, { status: 400 });
    const token = await redeemOfficePairing(code, String(name || 'Handy').trim(), request.headers.get('user-agent') || '');
    if (!token) return Response.json({ error: 'Dieser QR-Code ist abgelaufen oder wurde bereits verwendet. Bitte am PC einen neuen erzeugen.' }, { status: 410 });
    return Response.json({ ok: true }, { headers: { 'Set-Cookie': officeDeviceCookie(request, token), 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ error: 'Das Handy konnte nicht verbunden werden.' }, { status: 500 }); }
}
