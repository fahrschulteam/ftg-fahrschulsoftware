import { officeDeviceCookie, officeDeviceToken, removeOfficeDeviceByToken } from '@/lib/office-devices';
export async function POST(request: Request) {
  try { const token = officeDeviceToken(request); if (token) await removeOfficeDeviceByToken(token); } catch { /* Cookie wird trotzdem gelöscht */ }
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': officeDeviceCookie(request, '', 0), 'Cache-Control': 'no-store' } });
}
