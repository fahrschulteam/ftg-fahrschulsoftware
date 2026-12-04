import {env} from 'cloudflare:workers';
import {isOfficeIdentity,sameOriginMutation} from '@/lib/access-policy';
import {RestoreError,restoreBegin,restoreFinish,restoreObject,restoreRows,restoreStatus,type RestoreBucket,type RestoreDb} from '@/lib/backup-restore';
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const json=(value:unknown,status=200)=>Response.json(value,{status,headers});
function runtime(){if(!env.DB||!env.DOCUMENTS)throw new RestoreError('Datenbank oder Ablage nicht verfügbar.',503);return {db:env.DB as unknown as RestoreDb,bucket:env.DOCUMENTS as unknown as RestoreBucket};}
function fail(e:unknown){if(e instanceof RestoreError)return json({error:e.message},e.status);const m=(e as Error)?.message||'';console.error('[ftg-restore]',m);return json({error:/FOREIGN KEY/i.test(m)?'FOREIGN KEY':'Einspielen fehlgeschlagen: '+m.slice(0,200)},/FOREIGN KEY/i.test(m)?409:500);}
export async function GET(request:Request){
 if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||''))return json({error:'Verwaltungsanmeldung erforderlich.'},401);
 try{return json(await restoreStatus(runtime().db));}catch(e){return fail(e);}
}
export async function POST(request:Request){
 if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||'')||!sameOriginMutation(request))return json({error:'Verwaltungsanmeldung erforderlich.'},403);
 try{
  const {db,bucket}=runtime(),url=new URL(request.url);
  if(url.searchParams.get('object')==='1'){
   const h=request.headers;
   return json(await restoreObject(db,bucket,h.get('x-ftg-sha')||'',decodeURIComponent(h.get('x-ftg-key')||''),h.get('x-ftg-hash')||'',h.get('x-ftg-type')||'',await request.arrayBuffer()));
  }
  const body=await request.json() as {action?:string}&Record<string,unknown>;
  if(body.action==='begin')return json(await restoreBegin(db,body as never));
  if(body.action==='rows')return json(await restoreRows(db,body as never));
  if(body.action==='finish')return json(await restoreFinish(db,body as never));
  return json({error:'Unbekannte Aktion.'},400);
 }catch(e){return fail(e);}
}
