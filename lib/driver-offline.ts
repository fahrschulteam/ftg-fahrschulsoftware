export function driverPreviewId(){return typeof window!=='undefined'&&window.location.pathname==='/app-vorschau/fahrlehrer'?new URLSearchParams(window.location.search).get('staffId')||'':'';}
let preparation:Promise<ServiceWorkerRegistration|null>|null=null;
export async function prepareDriverOffline(){
  if(typeof window==='undefined'||!('serviceWorker' in navigator))return null;
  if(!preparation)preparation=(async()=>{
    const registration=await navigator.serviceWorker.register('/fahrlehrer-sw.js',{scope:'/',updateViaCache:'none'});
    await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller)await new Promise<void>(resolve=>{const done=()=>{clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',done);resolve();};const timer=setTimeout(done,8000);navigator.serviceWorker.addEventListener('controllerchange',done);});
    return registration;
  })().catch(()=>{preparation=null;return null;});
  return preparation;
}
export async function driverOfflineFetch(url:string,init:RequestInit={}){
 const previewId=driverPreviewId();
 if(previewId){
  if((init.method||'GET').toUpperCase()!=='GET')return Response.json({error:'Vorschau: Änderungen und Versand sind gesperrt.'},{status:403});
  const target=new URL(url,window.location.origin),path=target.pathname==='/api/mobile-device-session'?'session':target.searchParams.get('path');
  if(!path)return Response.json({error:'Dieser Bereich ist in der Vorschau nicht verfügbar.'},{status:403});
  return fetch('/api/app-preview/driver?staffId='+encodeURIComponent(previewId)+'&path='+encodeURIComponent(path),{signal:init.signal,cache:'no-store'});
 }
// Online reads need not wait for service-worker activation. Writes and offline
// reads still wait so queued changes and cached data retain their guarantees.
const onlineRead=(init.method||'GET').toUpperCase()==='GET' && typeof navigator!=='undefined' && navigator.onLine;
if(onlineRead)void prepareDriverOffline();else await prepareDriverOffline();
const response=await fetch(url,init);if(typeof window!=='undefined'&&(response.status===401||response.status===403&&url.startsWith('/api/mobile-device-session')))window.dispatchEvent(new Event('ftg-driver-auth-lost'));return response;}
export async function offlineMessage<T>(type:string,extra:Record<string,unknown>={},timeout=20000):Promise<T>{
  const registration=await prepareDriverOffline(),worker=navigator.serviceWorker?.controller||registration?.active;
  if(!worker)throw Error('Offline-Speicher ist in diesem Browser nicht verfügbar.');
  return new Promise<T>((resolve,reject)=>{const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error('Der Offline-Speicher wird noch vorbereitet.'));},timeout);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data as T);};worker.postMessage({type,token:localStorage.getItem('ftg-mobile-device-token')||'',...extra},[channel.port2]);});
}
export async function cacheDriverAssets(){const urls=[...performance.getEntriesByType('resource').map(e=>e.name),...Array.from(document.querySelectorAll<HTMLScriptElement>('script[src]')).map(e=>e.src),...Array.from(document.querySelectorAll<HTMLLinkElement>('link[href]')).map(e=>e.href),location.origin+'/ftg-logo.jpg',location.origin+'/manifest-fahrlehrer.webmanifest'];const result=await offlineMessage<{failures:number}>('FTG_CACHE_ASSETS',{urls},120000);if(result.failures)throw Error('Einige App-Dateien konnten noch nicht offline gespeichert werden. Die App versucht es bei bestehender Verbindung automatisch erneut.');}
