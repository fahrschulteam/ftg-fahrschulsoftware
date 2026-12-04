import { env } from 'cloudflare:workers';
import { rawDb } from '@/db';
import config from '@/lib/shared-core/config.json';
import { route } from '@/lib/shared-core/service.mjs';
import { handle } from '@/lib/shared-core/auth.mjs';
import { verifySource } from '@/lib/shared-core/preflight.mjs';
async function authorizedRoute(request:Request,db:any,actor:any,cfg:any){
 if(new URL(request.url).pathname==='/api/shared-core/verify-source'&&request.method==='POST'){
  if(actor.app!=='verwaltung'||!actor.admin)return Response.json({error:'Bestehendes Verwaltungskonto mit Administratorrolle erforderlich.'},{status:403});
  const text=await request.text();if(text.length>400000)return Response.json({error:'Paket zu groß.'},{status:413});
  return Response.json(await verifySource(db,request,JSON.parse(text),cfg));
 }
 return route(request,db,actor,cfg);
}
function dispatch(request:Request){return handle(request,rawDb(),config,env.FTG_ADMIN_EMAILS||'',authorizedRoute);}
export const GET=dispatch;
export const POST=dispatch;
export const OPTIONS=dispatch;
