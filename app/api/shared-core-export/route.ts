import { env } from 'cloudflare:workers';
import { rawDb } from '@/db';
import { isOfficeIdentity } from '@/lib/access-policy';
import { limitedCoreRead } from '@/lib/limited-core-read';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 // Existing office access only. No new token, audience or permission.
 if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||''))return Response.json({error:'Bitte mit einem freigegebenen Bürokonto anmelden.'},{status:401,headers:{'Cache-Control':'no-store'}});
 return limitedCoreRead(request,rawDb());
}
