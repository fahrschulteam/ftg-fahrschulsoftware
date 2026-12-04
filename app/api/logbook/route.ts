import { readLogbook } from '@/lib/logbook-server';
export async function GET(request: Request) {
  try { return Response.json(await readLogbook(new URL(request.url).searchParams.get('month') || new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}).slice(0,7))); }
  catch { return Response.json({error:'Fahrtenbuchdaten sind nicht verfügbar.'},{status:503}); }
}
