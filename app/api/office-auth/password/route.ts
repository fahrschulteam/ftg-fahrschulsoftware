import { hasPassword, passwordProblem, setPassword } from '@/lib/office-auth';
// Nur angemeldet (Middleware): eigenes Passwort festlegen oder ändern.
const me = (r: Request) => r.headers.get('oai-authenticated-user-email')?.trim().toLowerCase() || '';
export async function GET(request: Request) {
  const email = me(request); if (!email) return Response.json({ error: 'Nicht angemeldet.' }, { status: 401 });
  try { return Response.json({ email, hasPassword: await hasPassword(email) }, { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return Response.json({ error: 'Status konnte nicht geladen werden.' }, { status: 500 }); }
}
export async function PUT(request: Request) {
  const email = me(request); if (!email) return Response.json({ error: 'Nicht angemeldet.' }, { status: 401 });
  try { const { password } = await request.json() as { password?: string }; const problem = passwordProblem(String(password || '')); if (problem) return Response.json({ error: problem }, { status: 400 }); await setPassword(email, String(password)); return Response.json({ ok: true }); }
  catch { return Response.json({ error: 'Passwort konnte nicht gespeichert werden.' }, { status: 500 }); }
}
