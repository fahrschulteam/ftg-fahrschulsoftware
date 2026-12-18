import { NextRequest, NextResponse } from 'next/server';
import { env } from 'cloudflare:workers';
import { isOfficeIdentity, isPublicPortalPath, sameOriginMutation } from './lib/access-policy';
import { trustedIdentityHeaders } from './lib/cf-access';
import { officeDeviceEmail } from './lib/office-devices';
import { refreshOfficeAllowList } from './lib/office-allowlist';

// AUTH_MODE=chatgpt: alte ChatGPT-Sites-Umgebung (Hosting setzt die Identität).
// Sonst: Cloudflare Access (siehe lib/cf-access.ts). Lokale Entwicklung nutzt die Test-Anmeldung.
function trustIncomingIdentity() {
  return (env as { AUTH_MODE?: string }).AUTH_MODE === 'chatgpt' || import.meta.env.DEV;
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Standardsymbol des Browsers: aktuelles App-Symbol statt des alten FTG-Symbols (Portal = Schüler-App, sonst Verwaltung).
  if (/^\/favicon(?:-v2)?\.ico$|^\/favicon\.svg$|^\/favicon-32-v2\.png$/.test(path)) {
    const app = request.nextUrl.hostname.startsWith('ftg-portal.') ? 'schueler' : 'verwaltung';
    return NextResponse.redirect(new URL(`/assets/app-icons/v5/${app}-192.png`, request.url));
  }
  await refreshOfficeAllowList();
  const cfg = env as { CF_ACCESS_TEAM_DOMAIN?: string; CF_ACCESS_AUD?: string };
  const headers = await trustedIdentityHeaders(request, { teamDomain: cfg.CF_ACCESS_TEAM_DOMAIN, audience: cfg.CF_ACCESS_AUD, trustIncoming: trustIncomingIdentity() });
  const pass = () => NextResponse.next({ request: { headers } });
  // These exact routes perform their own office/Supabase authentication and CORS.
  if (/^\/api\/shared-core\/(status|state|master|prices|export|activate|freeze|verify-source)$/.test(path)) return pass();
  const allowed = env.FTG_ADMIN_EMAILS || '';
  // Eigene Anmeldung (Passwort oder QR-Code vom PC): Anmelde-Cookie gilt wie die Büro-Anmeldung der zugehörigen Person.
  if (!isOfficeIdentity(headers, allowed) && !trustIncomingIdentity()) {
    const deviceEmail = await officeDeviceEmail(request);
    if (deviceEmail) { headers.set('oai-authenticated-user-email', deviceEmail); headers.set('oai-authenticated-user-id', `office-device:${deviceEmail}`); }
  }
  const office = isOfficeIdentity(headers, allowed);
  if (!isPublicPortalPath(path, request.method) && !office) {
    if (path.startsWith('/api/')) return NextResponse.json({ error: 'Bitte in der Verwaltung anmelden.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    if (headers.get('oai-authenticated-user-email')) return new NextResponse('Für dieses Konto ist die Verwaltung nicht freigegeben. Fahrschüler öffnen bitte /schueler oder ihren Einladungslink.', { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
    if (trustIncomingIdentity()) return NextResponse.redirect(new URL('/signin-with-chatgpt?return_to=' + encodeURIComponent(path), request.url));
    // Eigene Anmeldeseite (E-Mail + Passwort) statt Fehlertext.
    return NextResponse.redirect(new URL('/anmelden?next=' + encodeURIComponent(path + request.nextUrl.search), request.url));
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && !(path === '/mcp' && office) && !((path === '/api/automation/daily' || path === '/api/automation/weekly-push' || path === '/api/automation/backup' || path === '/api/automation/staff-sync') && request.method === 'POST') && !sameOriginMutation(request)) {
    return NextResponse.json({ error: 'Anfrage bitte direkt in der App ausführen.' }, { status: 403 });
  }
  const response = pass();
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  if (path.startsWith('/api/') || path === '/mitarbeiter-belege' || path === '/schueler' || path === '/zugang' || path.startsWith('/fahrlehrer') || office) response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
