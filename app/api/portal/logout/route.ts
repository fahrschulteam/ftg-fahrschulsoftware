import { portalDb, sessionToken, hashSecret, sessionCookie, privateHeaders } from '@/lib/portal-auth';
export async function POST(request: Request) {
  try { const token=sessionToken(request); if(token) await portalDb().prepare('DELETE FROM portal_sessions WHERE token_hash=?').bind(await hashSecret(token)).run(); }
  catch { return Response.json({error:'Abmeldung fehlgeschlagen. Bitte erneut versuchen.'},{status:503,headers:privateHeaders}); }
  return Response.json({ok:true},{headers:{...privateHeaders,'Set-Cookie':sessionCookie(request,'',0)}});
}
