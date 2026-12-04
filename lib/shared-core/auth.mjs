const denied=(message,status=403)=>Object.assign(Error(message),{status});
export async function authenticate(request,config,adminEmails,fetcher=fetch){
 const origin=request.headers.get('Origin'),own=new URL(request.url).origin;
 const bearer=request.headers.get('Authorization');
 if(origin&&origin!==own&&origin!==config.verwaltungOrigin)throw denied('Diese Herkunft ist nicht freigegeben.');
 if(!['GET','HEAD','OPTIONS'].includes(request.method)&&!origin)throw denied('Herkunft der Änderung fehlt.');
 if(bearer){
  if(!/^Bearer [A-Za-z0-9._-]+$/.test(bearer)||bearer.length>12000)throw denied('Anmeldung ungültig.',401);
  const headers={Authorization:bearer,apikey:config.anonKey,Accept:'application/json'};
  const user=await fetcher(config.supabaseUrl+'/auth/v1/user',{headers,redirect:'manual',signal:AbortSignal.timeout(8000)});
  if(!user.ok)throw denied('Anmeldung bitte erneuern.',401);
  const identity=await user.json();if(typeof identity.id!=='string'||! /^[a-f0-9-]{36}$/i.test(identity.id))throw denied('Anmeldung ungültig.',401);
  const result=await fetcher(config.supabaseUrl+'/rest/v1/app_users?select=id,rolle,aktiv,module&id=eq.'+encodeURIComponent(identity.id),{headers,redirect:'manual',signal:AbortSignal.timeout(8000)});
  if(!result.ok)throw denied('Bestehende Berechtigung konnte nicht geprüft werden.',503);
  const profiles=await result.json(),p=profiles?.[0];
  if(!Array.isArray(profiles)||profiles.length!==1||p.id!==identity.id||p.aktiv!==true)throw denied('Kein aktiver Verwaltungszugang.');
  // The existing administration settings are administrator-only. Module labels
  // alone must never grant a new write permission through the shared endpoint.
  const admin=p.rolle==='admin',write=admin;
  // Existing staff may read office master data only if the established module is
  // assigned. A role name by itself never grants a new module permission.
  if(!admin&&!write&&!Array.isArray(p.module))throw denied('Modulberechtigung fehlt.');
  if(!admin&&!write&&!p.module.some(m=>['schulung','kva','einstellungen'].includes(m)))throw denied('Modulberechtigung fehlt.');
  return {app:'verwaltung',id:identity.id,write,admin};
 }
 const email=(request.headers.get('oai-authenticated-user-email')||'').trim().toLowerCase();
 const allowed=String(adminEmails||'').split(/[,;\s]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);
 if(!email||!allowed.includes(email))throw denied('FTG-Büroanmeldung erforderlich.',401);
 if(origin&&origin!==own)throw denied('FTG-Änderung benötigt dieselbe Herkunft.');
 return {app:'ftg',id:email,write:true,admin:true};
}
export async function handle(request,db,config,emails,router,fetcher=fetch){
 const origin=request.headers.get('Origin'),own=new URL(request.url).origin;
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
 if(origin===config.verwaltungOrigin){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Headers']='Authorization, Content-Type';headers['Access-Control-Allow-Methods']='GET, POST, OPTIONS';}
 try{
  if(origin&&origin!==own&&origin!==config.verwaltungOrigin)throw denied('Herkunft nicht freigegeben.');
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  const actor=await authenticate(request,config,emails,fetcher);
  const response=await router(request,db,actor,config);
  for(const[k,v]of Object.entries(headers))response.headers.set(k,v);
  return response;
 }catch(e){return Response.json({error:e.status?e.message:'Gemeinsamer Anschluss vorübergehend nicht verfügbar. Bitte neu laden.'},{status:e.status||503,headers});}
}
