import { requestPasswordReset } from '@/lib/office-auth';
// Antwortet immer gleich, damit niemand herausfinden kann, welche Adressen freigegeben sind.
export async function POST(request: Request) {
  try { const { email } = await request.json() as { email?: string }; await requestPasswordReset(String(email || ''), new URL(request.url).origin); }
  catch { /* bewusst keine Auskunft */ }
  return Response.json({ ok: true, message: 'Falls die Adresse für die Schülerverwaltung freigegeben ist, ist eine E-Mail mit einem Link unterwegs.' });
}
