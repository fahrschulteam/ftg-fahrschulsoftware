import { resetPassword } from '@/lib/office-auth';
import { officeDeviceCookie } from '@/lib/office-devices';
export async function POST(request: Request) {
  try {
    const { token, password, deviceName } = await request.json() as { token?: string; password?: string; deviceName?: string };
    const r = await resetPassword(String(token || ''), String(password || ''), String(deviceName || 'Browser'), request.headers.get('user-agent') || '');
    if (!r.token) return Response.json({ error: r.error }, { status: 400 });
    return Response.json({ ok: true }, { headers: { 'Set-Cookie': officeDeviceCookie(request, r.token), 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ error: 'Das Passwort konnte nicht gespeichert werden.' }, { status: 500 }); }
}
