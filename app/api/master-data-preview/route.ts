import {env} from 'cloudflare:workers';
import {isOfficeIdentity} from '@/lib/access-policy';
import {getDb} from '@/db';
import {staffMembers,vehicles} from '@/db/schema';
import type {MasterSnapshot} from '@/lib/master-data-preview';
export async function GET(request:Request){
 if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||''))return Response.json({error:'Nur für die Verwaltung freigegeben.'},{status:403});
 try{
  const db=getDb();const [staff,fleet]=await Promise.all([db.select().from(staffMembers),db.select().from(vehicles)]);
  const names=['Darme · Hauptstelle','Bramsche (Lingen)','Emsbüren','Dalum','Lingen-City'];
  const snapshot:MasterSnapshot={format:'ftg-master-preview',version:1,sourceId:'ftg',capturedAt:new Date().toISOString(),scope:'Aktueller FTG-Lesestand; Personal- und Fahrzeugfelder vollständig. Standortbezeichnungen aus der bisherigen Konfiguration.',domains:{staff,vehicles:fleet,locations:names.map(name=>({id:'ftg:branch:'+encodeURIComponent(name),name,locationType:'schoolBranch'}))}};
  return Response.json(snapshot,{headers:{'Cache-Control':'private, no-store'}});
 }catch{return Response.json({error:'Der Datenstand konnte nicht vollständig gelesen werden. Bitte erneut versuchen.'},{status:503});}
}
