import { env } from 'cloudflare:workers';

// Das Logo muss ohne Anmeldung abrufbar sein, sonst bleibt es im Postfach leer.
// Deshalb immer die öffentliche Portal-Adresse, nie die Büro-Adresse (Cloudflare Access).
const PUBLIC_ORIGIN = 'https://ftg-portal.lingen-7bc.workers.dev';
export const MAIL_LOGO_PATH = '/ftg-logo-mail.png';

export function mailLogoUrl() {
  try {
    const url = new URL(env.STUDENT_PORTAL_ORIGIN || PUBLIC_ORIGIN);
    if (url.protocol === 'https:') return url.origin + MAIL_LOGO_PATH;
  } catch { /* Ein falsch eingetragener Wert darf den Versand nicht verhindern. */ }
  return PUBLIC_ORIGIN + MAIL_LOGO_PATH;
}

/** Kopfzeile aller E-Mails: links fertiges HTML, oben rechts das Logo (auch bei arabischen Mails). */
export function mailHeader(left: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="ltr" style="width:100%;border-collapse:collapse;margin:0 0 22px"><tr><td align="left" valign="middle" style="padding:0 12px 0 0;text-align:left">${left}</td><td align="right" valign="middle" width="170" style="width:170px;padding:0;text-align:right"><img src="${mailLogoUrl()}" width="170" alt="Fahrschulteam" style="display:inline-block;width:100%;max-width:170px;height:auto;border:0"></td></tr></table>`;
}
