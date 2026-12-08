import { login } from '@/lib/office-auth';
import { officeDeviceCookie } from '@/lib/office-devices';
export async function POST(request: Request) {
  try {
    const { email, password, deviceName } = await request.json() as { email?: string; password?: string; deviceName?: string };
    const r = await login(String(email || ''), String(password || ''), String(deviceName || 'Browser'), request.headers.get('user-agent') || '');
    if (!r.token) return Response.json({ error: r.error }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    return Response.json({ ok: true }, { headers: { 'Set-Cookie': officeDeviceCookie(request, r.token), 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ error: 'Anmeldung zurzeit nicht möglich.' }, { status: 500 }); }
}
