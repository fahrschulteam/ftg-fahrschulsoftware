import {env} from 'cloudflare:workers';
import {isOfficeIdentity,sameOriginMutation} from '@/lib/access-policy';
import {beginBrowserBackup,readBrowserBackupPart,finishBrowserBackup,readBrowserBackupObject} from '@/lib/backup-server';
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
// POST carries private keys/parameters in the body. Every action is read-only.
export async function POST(request:Request){
 if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||'')||!sameOriginMutation(request))return Response.json({error:'Nur direkt in der angemeldeten Verwaltung verfügbar.'},{status:403,headers});
 try{if(!env.DB||!env.DOCUMENTS)throw Error('Ablage nicht verfügbar.');if(Number(request.headers.get('content-length')||0)>20000)throw Error('Anfrage zu groß.');const raw=await request.text();if(raw.length>20000)throw Error('Anfrage zu groß.');const body=JSON.parse(raw);
  if(body.action==='start')return Response.json(await beginBrowserBackup(env.DB,env.DOCUMENTS,request.headers.get('oai-authenticated-user-email')||''),{headers});
  if(body.action==='part')return Response.json(await readBrowserBackupPart(env.DB,body),{headers});
  if(body.action==='finish')return Response.json(await finishBrowserBackup(env.DB,env.DOCUMENTS),{headers});
  if(body.action==='object'){const object=await readBrowserBackupObject(env.DOCUMENTS,body.key,body.expected);return new Response(object.body,{headers:{...headers,'content-type':'application/octet-stream'}});}
  throw Error('Unbekannter Leseauftrag.');
 }catch(e){console.error('[ftg-backup-read]',(e as Error).message);return Response.json({error:'Sicherungsabschnitt fehlt, ist geändert oder nicht vollständig lesbar. Es wurde nichts verändert.'},{status:/internal|10001|temporar|overloaded|rate limit/i.test((e as Error).message)?503:409,headers});}
}
