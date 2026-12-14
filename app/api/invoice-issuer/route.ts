import { sql } from 'drizzle-orm';
import { sharedActive } from '@/lib/shared-core/native';
import { getDb } from '@/db';
import { appSettings } from '@/db/schema';
import { cleanIssuer, INVOICE_ISSUER_KEY, readInvoiceIssuer } from '@/lib/invoice-issuer';

function validIban(value: string) {
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(value)) return false;
  const moved = value.slice(4) + value.slice(0, 4);
  let remainder = 0;
  for (const character of moved) {
    const digits = /[A-Z]/.test(character) ? String(character.charCodeAt(0) - 55) : character;
    for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}

export async function GET() {
  try { return Response.json({ issuer: await readInvoiceIssuer() }); }
  catch { return Response.json({ error: 'Rechnungsangaben konnten nicht geladen werden.' }, { status: 503 }); }
}
export async function PUT(request: Request) {
  try {
    const issuer = cleanIssuer(await request.json());
    const shared = await sharedActive();
    if (shared) { const current=await readInvoiceIssuer(); if (['name','street','city','phone','email'].some(k=>issuer[k as keyof typeof issuer]!==current[k as keyof typeof current])) return Response.json({error:'Bitte gemeinsame Firmenangaben unter Gemeinsame Stammdaten speichern.',url:'/shared-core/index.html'},{status:409}); }
    if (!issuer.name || !issuer.street || !issuer.city) return Response.json({ error: 'Name und vollständige Anschrift der Fahrschule fehlen.' }, { status: 400 });
    if (issuer.taxId && !/^[A-Za-z0-9/ .-]{6,30}$/.test(issuer.taxId)) return Response.json({ error: 'Bitte Steuernummer oder USt-IdNr. prüfen.' }, { status: 400 });
    issuer.eInvoice = issuer.eInvoice === 'aus' ? 'aus' : 'an';
    if (!issuer.taxExemptNote || !issuer.passThroughNote || !issuer.azavNote) return Response.json({ error: 'Bitte alle drei Hinweise für Positionen ohne Umsatzsteuer ausfüllen.' }, { status: 400 });
    const iban = issuer.iban.replace(/\s/g, '').toUpperCase();
    if (iban && !validIban(iban)) return Response.json({ error: 'Die IBAN ist ungültig. Bitte Zahl und Prüfziffern kontrollieren.' }, { status: 400 });
    issuer.iban = iban.replace(/.{4}(?=.)/g, '$& ');
    const now = new Date().toISOString();
    if(shared){ const local={...issuer} as Record<string,string>;for(const k of ['name','street','city','phone','email'])delete local[k];await getDb().update(appSettings).set({value:sql`json_patch(${appSettings.value},${JSON.stringify(local)})`,updatedAt:now}).where(sql`${appSettings.key}=${INVOICE_ISSUER_KEY}`); } else { await getDb().insert(appSettings).values({ key: INVOICE_ISSUER_KEY, value: JSON.stringify(issuer), updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value: JSON.stringify(issuer), updatedAt: now } }); }
    return Response.json({ issuer });
  } catch { return Response.json({ error: 'Rechnungsangaben konnten nicht gespeichert werden.' }, { status: 503 }); }
}
