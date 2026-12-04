import {eq} from 'drizzle-orm';
import {getDb} from '@/db';
import {staffMembers} from '@/db/schema';
import {officeRequest,privateHeaders} from '@/lib/portal-auth';
import {serveDriverRequest} from '@/app/api/mobile/driver/route';

export async function GET(request:Request){
 if(!officeRequest(request))return Response.json({error:'Bitte die Vorschau aus der Verwaltung öffnen.'},{status:403,headers:privateHeaders});
 const url=new URL(request.url),staffId=url.searchParams.get('staffId')||'';
 if(!staffId)return Response.json({error:'Bitte einen Fahrlehrer auswählen.'},{status:400,headers:privateHeaders});
 try{
  if(url.searchParams.get('path')==='session'){
   const [person]=await getDb().select().from(staffMembers).where(eq(staffMembers.id,staffId)).limit(1);
   if(!person||person.status!=='aktiv'||person.role!=='Fahrlehrer')return Response.json({error:'Fahrlehrer ist nicht aktiv.'},{status:404,headers:privateHeaders});
   return Response.json({instructor:{...person,branches:JSON.parse(person.branches||'[]')}},{headers:privateHeaders});
  }
  const response=await serveDriverRequest(request,undefined,undefined,staffId);
  const headers=new Headers(response.headers);Object.entries(privateHeaders).forEach(([key,value])=>headers.set(key,value));
  return new Response(response.body,{status:response.status,headers});
 }catch{return Response.json({error:'Vorschau konnte nicht geladen werden.'},{status:503,headers:privateHeaders});}
}
