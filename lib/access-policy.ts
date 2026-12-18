// Only the Sites dispatcher may supply the authenticated identity headers.
export function isOfficeIdentity(headers: Headers, allowedEmails: string): boolean {
  const email = headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
  if (!email) return false;
  // Gesperrte Personen (auch Hauptzugänge) haben keinen Zugriff.
  const store = (globalThis as { __ftgOfficeUsers?: { emails?: Set<string>; blocked?: Set<string> } }).__ftgOfficeUsers;
  if (store?.blocked?.has(email)) return false;
  if (allowedEmails.split(',').map(s => s.trim().toLowerCase()).filter(Boolean).includes(email)) return true;
  // In der App vergebene Büro-Zugänge (lib/office-allowlist.ts, von der Middleware aktuell gehalten).
  const extra = (globalThis as { __ftgOfficeUsers?: { emails?: Set<string> } }).__ftgOfficeUsers?.emails;
  return !!extra && extra.has(email);
}

export function isPublicPortalPath(path: string, method: string): boolean {
  if (method === 'GET' || method === 'HEAD') {
    return path === '/signin-with-chatgpt' || path === '/signout-with-chatgpt' || path === '/callback'
      || path === '/anmeldung' || path === '/zugang' || path === '/schueler' || path === '/manifest-schueler.webmanifest'
      || path === '/fahrlehrer' || path === '/fahrlehrer/verbinden' || path === '/fahrlehrer/manifest' || path === '/manifest-fahrlehrer.webmanifest' || path === '/fahrlehrer-sw.js'
      || path === '/mitarbeiter-belege' || path === '/manifest-belege.webmanifest' || path === '/api/receipt-mobile'
      || path === '/api/mobile-device-session' || path === '/api/mobile/driver'
      || path === '/forms/FTG-Anmeldeformular.pdf'
      || /^\/adk-images\/[a-f0-9]{24}\.jpg$/.test(path) || /^\/api\/diagram-images\/[a-f0-9-]{36}$/.test(path)
      || path === '/ftg-logo.jpg' || path === '/ftg-logo-mail.png' || path === '/favicon.svg'
      || /^\/(?:app-icon-(?:192|512|maskable-512)-v2\.png|apple-touch-icon-v2\.png|favicon-(?:v2\.ico|32-v2\.png))$/.test(path) || path === '/lernmaterial/Begriffsbestimmungen.pdf'
      || path === '/buero-verbinden' || path === '/anmelden' || path === '/passwort-setzen' || path === '/manifest-v2.webmanifest' || path === '/manifest.webmanifest' || path === '/api/public-kva-prices' || path === '/api/lesson-plan' || path === '/api/portal/me'
      || /^\/api\/portal\/invoices\/[A-Za-z0-9_-]+\/pdf$/.test(path)
      || /^\/assets\/[A-Za-z0-9_./-]+\.(js|css|woff2?|png|svg|jpg)$/.test(path)
      || /^\/_next\/static\//.test(path);
  }
  return (method === 'POST' && (path === '/api/automation/daily' || path === '/api/automation/weekly-push' || path === '/api/automation/backup' || path === '/api/automation/staff-sync' || path === '/api/public-registration' || path === '/api/portal/redeem' || path === '/api/office-devices/connect' || path === '/api/office-auth/login' || path === '/api/office-auth/logout' || path === '/api/office-auth/reset-request' || path === '/api/office-auth/reset' || path === '/api/portal/logout' || path === '/api/portal/theory-checkin' || path === '/api/mobile-device-connect' || path === '/api/mobile-device-install' || path === '/api/mobile/driver' || path === '/api/mobile/sync'))
    || (method === 'POST' && path === '/api/receipt-mobile')
    || ((method === 'PUT' || method === 'DELETE') && path === '/api/mobile/driver');
}

export function sameOriginMutation(request: Request): boolean {
  const origin = request.headers.get('origin');
  return !!origin && origin === new URL(request.url).origin && request.headers.get('sec-fetch-site') !== 'cross-site';
}
