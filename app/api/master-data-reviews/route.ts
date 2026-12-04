import {env} from 'cloudflare:workers';
import {isOfficeIdentity,sameOriginMutation} from '@/lib/access-policy';
import {listMasterReviews,saveMasterReview,ReviewError} from '@/lib/master-data-review-store';
function json(v:unknown,status=200){return Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}});}
async function handle(request:Request){
 if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||''))return json({error:'Nur für die Verwaltung freigegeben.'},403);
 try{if(request.method==='GET')return json(await listMasterReviews());
 if(!sameOriginMutation(request))return json({error:'Bitte direkt in der App ausführen.'},403);
 const text=await request.text();if(text.length>100000)return json({error:'Entscheidung zu groß; vollständig abgewiesen.'},413);
 return json(await saveMasterReview(JSON.parse(text),request.headers.get('oai-authenticated-user-email')||'Verwaltung'));
 }catch(e){if(e instanceof ReviewError)return json({error:e.message},e.status);return json({error:'Prüfentscheidung nicht eindeutig gespeichert. Bitte den Verlauf laden, bevor du erneut speicherst.'},500);}
}
export const GET=handle,POST=handle;
