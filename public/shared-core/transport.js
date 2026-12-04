(()=>{
 const app=document.documentElement.dataset.app;
 const nativeFetch=window.fetch.bind(window);
 let client;
 const api=app==='verwaltung'?window.FTG_SHARED_CORE.endpoint:'/api/shared-core';
 window.sharedCoreCall=async(path,options={})=>{
  const headers=new Headers(options.headers||{});
  if(app==='verwaltung'){
   client=client||supabase.createClient(FST_CONFIG.SUPABASE_URL,FST_CONFIG.SUPABASE_ANON_KEY);
   const result=await client.auth.getSession();const token=result.data?.session?.access_token;
   if(!token)throw Error('Bitte zuerst in der Fahrschulverwaltung anmelden.');
   headers.set('Authorization','Bearer '+token);
  }
  return nativeFetch(api+path,{...options,headers,credentials:app==='verwaltung'?'omit':'same-origin',redirect:'error',signal:AbortSignal.timeout(10000)});
 };
 window.fetch=(input,options)=>{
  const path=typeof input==='string'?input:'';
  if(path==='/api/ftg-master-data'||path==='/api/verwaltung-master-data')return sharedCoreCall('/master',options);
  if(path==='/api/shared-prices')return sharedCoreCall('/prices',options);
  return nativeFetch(input,options);
 };
})();