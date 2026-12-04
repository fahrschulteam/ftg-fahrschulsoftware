import {env} from 'cloudflare:workers';
import {isOfficeIdentity} from '@/lib/access-policy';
import {backupInventory} from '@/lib/backup-server';
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
export async function GET(request:Request){
 if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||'')||request.headers.get('sec-fetch-site')==='cross-site')return Response.json({error:'Nur in der angemeldeten Verwaltung verfügbar.'},{status:403,headers});
 try{if(!env.DB||!env.DOCUMENTS)throw Error('Ablage nicht verfügbar.');const db=env.DB;if(new URL(request.url).searchParams.get('download')==='1')return Response.json({error:'Große Sicherungen bitte über die Sicherungsfunktion in Einstellungen starten.'},{status:409,headers});
 const data=await backupInventory(db,env.DOCUMENTS);return Response.json({capturedAt:new Date().toISOString(),tables:data.counts,tableCount:data.tables.length,fileCount:data.fileCount,fileBytes:data.fileBytes,scope:'FTG-Datenbank und DOCUMENTS-Ablage',excluded:['Verwaltungsapp/Supabase','Ungesendete Handy-Daten','Lokale Browserbestände anderer Geräte','Betriebs-/Provider-Konfiguration']},{headers});
 }catch(e){const message=(e as Error).message;console.error('[ftg-backup]',message);return Response.json({error:/Exportgrenze|Export erforderlich|keine verkürzte|keine gekürzte|Keine Kürzung|Keine Kürzung|Sicherung erneut|gesonderten Export/.test(message)?message:'Sicherung nicht vollständig möglich. Es wurde keine vollständige Sicherung bestätigt.'},{status:503,headers});}
}
