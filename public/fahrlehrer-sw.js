/* FTG driver app: durable device-scoped outbox and cached working data. */
const ASSETS='ftg-driver-assets-v1',DB_NAME='ftg-driver-offline-v1';
let syncing=null,mutationChain=Promise.resolve(),warming=null;
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
function openDb(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'key'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function readRecord(key){const db=await openDb();return new Promise((resolve,reject)=>{const t=db.transaction('records','readonly'),r=t.objectStore('records').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);t.oncomplete=()=>db.close();});}
async function allRecords(){const db=await openDb();return new Promise((resolve,reject)=>{const t=db.transaction('records','readonly'),r=t.objectStore('records').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);t.oncomplete=()=>db.close();});}
async function prefixRecords(prefix){const db=await openDb();return new Promise((resolve,reject)=>{const t=db.transaction('records','readonly'),r=t.objectStore('records').getAll(IDBKeyRange.bound(prefix,prefix+'\uffff'));r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);t.oncomplete=()=>db.close();});}
async function commit(puts=[],deletes=[]){const db=await openDb();return new Promise((resolve,reject)=>{const t=db.transaction('records','readwrite'),s=t.objectStore('records');for(const row of puts)s.put(row);for(const key of deletes)s.delete(key);t.oncomplete=()=>{db.close();resolve();};t.onerror=t.onabort=()=>{db.close();reject(t.error||Error('Gerätespeicher nicht verfügbar.'));};});}
const json=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store',...headers}});
async function digest(value){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');}
const baseKey=(device,path)=>`base:${device}:${path}`;
const clone=value=>JSON.parse(JSON.stringify(value));
async function requestNetwork(request,timeout=8000){const c=new AbortController(),timer=setTimeout(()=>c.abort(),timeout);try{return await fetch(request,{signal:c.signal});}finally{clearTimeout(timer);}}
async function notify(){for(const client of await self.clients.matchAll({type:'window'}))if(new URL(client.url).pathname.startsWith('/fahrlehrer'))client.postMessage({type:'FTG_OFFLINE_CHANGED'});}
function allowed(path,method,body){return path==='/api/appointments'&&method==='POST'||/^\/api\/appointments\/[A-Za-z0-9_-]+$/.test(path)&&['PUT','DELETE'].includes(method)||path==='/api/staff-activities'&&method==='POST'||/^\/api\/staff-activities\/[A-Za-z0-9_-]+$/.test(path)&&['PUT','DELETE'].includes(method)||path==='/api/mobile/attendance'&&['POST','PUT'].includes(method)||path==='/api/mobile/preferences'&&method==='PUT'||path==='/api/logbook'&&method==='POST'||/^\/api\/students\/[^/]+\/diagram$/.test(path)&&method==='POST'&&['count','note'].includes(body.action);}
const pendingFor=(rows,device)=>rows.filter(r=>r.kind==='queue'&&r.device===device).sort((a,b)=>a.order-b.order);
function replaceIds(value,mappings){if(typeof value==='string'){for(const [from,to]of mappings)value=value.replaceAll(from,to);return value;}if(Array.isArray(value))return value.map(v=>replaceIds(v,mappings));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,replaceIds(v,mappings)]));return value;}
function project(value,path,q,context={},result){
  const v=clone(value),b=q.body,version=result?.syncVersion||`local-version:${q.id}`,id=result?.id||q.localId||q.path.split('/').at(-1),staff=context.instructor||{},name=`${staff.firstName||''} ${staff.lastName||''}`.trim();
  if(q.path.endsWith('/diagram')&&path===q.path){
    if(b.action==='count'){v.counts[b.profile]||={};const before=v.counts[b.profile][b.itemKey]||0;v.counts[b.profile][b.itemKey]=result?.syncCount??Math.max(0,Math.min(9999,before+b.delta));v.events.unshift({id:b.id,profile:b.profile,itemKey:b.itemKey,action:'count',beforeValue:String(before),afterValue:String(v.counts[b.profile][b.itemKey]),createdAt:q.capturedAt,actor:name});}
    if(b.action==='note'){v.notes[b.profile]=result?.syncNote||{note:b.note,revision:b.revision+1};}
  }
  for(const [root,property]of [['/api/appointments','appointments'],['/api/staff-activities','activities']])if(path===root&&(q.path===root||q.path.startsWith(root+'/'))){
    if(q.method==='POST')v[property].push({...b,id,updatedAt:version,status:root==='/api/appointments'?'geplant':b.status||'geplant',createdAt:q.capturedAt});
    else if(q.method==='PUT')v[property]=v[property].map(r=>r.id===id?{...r,...b,id,updatedAt:version}:r);
    else v[property]=v[property].filter(r=>r.id!==id);
  }
  if(q.path==='/api/mobile/preferences'&&path.startsWith('/api/mobile/preferences')){const {staffId,...prefs}=b;v.preferences=result?.preferences||prefs;v.offlineVersion=version;}
  if(q.path==='/api/mobile/attendance'){
    const appointment=(context.appointments||[]).find(a=>a.id===b.appointmentId);
    const status=b.action==='absent'?'versäumt':b.action==='sign'||b.action==='complete'?'durchgeführt':'geplant';
    if(path===`/api/mobile/attendance?appointmentId=${b.appointmentId}`){
      if(q.method==='PUT')v.attendance=b.studentIds.map(studentId=>v.attendance.find(a=>a.studentId===studentId)||{id:`${b.appointmentId}:${studentId}`,studentId,status:'geplant',signedAt:'',studentSignature:'',instructorSignature:'',snapshot:''});
      else {const old=v.attendance.find(a=>a.studentId===b.studentId),item={...old,id:old?.id||`${b.appointmentId}:${b.studentId}`,studentId:b.studentId,status,...(b.action==='sign'?{signedAt:q.capturedAt,studentSignature:b.studentSignature,instructorSignature:b.instructorSignature||'',snapshot:JSON.stringify({appointment:{...appointment,...(b.startTime?{startTime:b.startTime,endTime:b.endTime}:{}),status:'durchgeführt',startOdometer:b.startOdometer||0,endOdometer:b.endOdometer||0},offlineCapturedAt:q.capturedAt})}:{signedAt:'',studentSignature:'',instructorSignature:'',snapshot:''})};v.attendance=v.attendance.filter(a=>a.studentId!==b.studentId);v.attendance.push(item);}
    }
    if(path==='/api/appointments'&&q.method==='POST')v.appointments=v.appointments.map(a=>a.id===b.appointmentId?{...a,updatedAt:version,...(appointment?.studentId===b.studentId?{status:b.action==='absent'?'nicht_erschienen':status,...(b.action==='sign'?{startOdometer:b.startOdometer||0,endOdometer:b.endOdometer||0,...(b.startTime?{startTime:b.startTime,endTime:b.endTime}:{})}:{})}:{})}:a);
  }
  if(path.startsWith('/api/logbook')&&q.path==='/api/mobile/attendance'&&b.action==='sign'&&q.expectedLogbookEnabled){const a=(context.appointments||[]).find(r=>r.id===b.appointmentId);if(a?.vehicle){const trip={id:'calendar:'+a.id,appointmentId:a.id,vehicle:a.vehicle,driver:name,staffId:staff.id,tripDate:a.appointmentDate,startTime:b.startTime||a.startTime,endTime:b.endTime||a.endTime,startOdometer:Number(b.startOdometer),endOdometer:Number(b.endOdometer),category:'lehrfahrt',purpose:'Lehrfahrt',source:'Kalender',note:a.note||'',lockedAt:q.capturedAt,createdAt:q.capturedAt};v.trips.push(trip);v.effectiveTrips.push(trip);}}
  if(path.startsWith('/api/logbook')&&q.path==='/api/logbook'){
    const day=v.days.find(d=>d.vehicle===b.vehicle&&d.tripDate===b.tripDate),dayId=day?.id||b.id;
    if(b.action==='start'&&!day){v.days.push({id:b.id,staffId:staff.id,driver:name,vehicle:b.vehicle,tripDate:b.tripDate,startOdometer:Number(b.odometer),previousOdometer:null,startLocation:b.location,openedAt:q.capturedAt,closedAt:'',endOdometer:null,endLocation:''});v.checkpoints.push({id:b.id+':start',dayId:b.id,type:'day_start',odometer:Number(b.odometer),location:b.location,recordedAt:q.capturedAt,note:b.note||''});}
    else if(b.action==='trip'){const t={...b,id:b.id,staffId:staff.id,driver:name,startOdometer:Number(b.startOdometer),endOdometer:Number(b.endOdometer),source:'Fahrlehrer-App',createdAt:q.capturedAt,lockedAt:q.capturedAt};v.trips.push(t);v.effectiveTrips.push(t);}
    else if(b.action==='correct'){const before=v.effectiveTrips.find(t=>t.id===b.tripId);if(before){const after={...before,...b,id:b.tripId,startOdometer:Number(b.startOdometer),endOdometer:Number(b.endOdometer)};v.corrections.push({id:b.id,tripId:b.tripId,driver:name,before:JSON.stringify(before),after:JSON.stringify(after),reason:b.reason,createdAt:q.capturedAt});v.effectiveTrips=v.effectiveTrips.map(t=>t.id===b.tripId?after:t);}}
    else if(day&&['pause_start','pause_end','close'].includes(b.action)){v.checkpoints.push({id:b.id,dayId,type:b.action==='close'?'day_end':b.action,odometer:Number(b.odometer),location:b.location,recordedAt:q.capturedAt,note:b.note||''});if(b.action==='close'){day.closedAt=q.capturedAt;day.endOdometer=Number(b.odometer);day.endLocation=b.location;}}
  }
  if(path==='/api/vehicles'){const end=q.path==='/api/logbook'?Number(b.endOdometer??b.odometer):q.path==='/api/mobile/attendance'?Number(b.endOdometer):0;const plate=b.vehicle||(context.appointments||[]).find(a=>a.id===b.appointmentId)?.vehicle;if(plate&&end)v.vehicles=v.vehicles.map(r=>r.plate===plate?{...r,odometer:Math.max(r.odometer,end)}:r);}
  return v;
}
function contextFrom(rows,device){return{instructor:rows.find(r=>r.key===baseKey(device,'session'))?.value?.instructor,appointments:rows.find(r=>r.key===baseKey(device,'/api/appointments'))?.value?.appointments||[]};}
async function cachedView(device,path){const [base,queue]=await Promise.all([readRecord(baseKey(device,path)),prefixRecords('queue:'+device+':')]);if(!base)return null;if(!queue.length)return base;const rows=(await Promise.all([readRecord(baseKey(device,'session')),readRecord(baseKey(device,'/api/appointments'))])).filter(Boolean);let value=base.value,context=contextFrom(rows,device);for(const q of pendingFor(queue,device)){value=project(value,path,q,context);context.appointments=project({appointments:context.appointments},'/api/appointments',q,context).appointments;}return{...base,value};}
async function saveBase(device,path,value){const savedAt=new Date().toISOString(),rows=[{key:baseKey(device,path),kind:'base',device,path,value,savedAt}];if(path.endsWith('/mobile-summary')&&value.account){const paymentPath=path.replace('/mobile-summary','/payments');rows.push({key:baseKey(device,paymentPath),kind:'base',device,path:paymentPath,value:value.account,savedAt});}await commit(rows);}
const reading=new Map();
function getData(request,path,device){const key=device+':'+path;let pending=reading.get(key);if(!pending){pending=readData(request,path,device).finally(()=>reading.delete(key));reading.set(key,pending);}return pending.then(r=>r.clone());}
async function readData(request,path,device){
  const pending=await prefixRecords('queue:'+device+':');if(path!=='session'&&pendingFor(pending,device).length){const view=await cachedView(device,path);if(view)return json(view.value,200,{'x-ftg-offline':'1','x-ftg-data-time':view.savedAt});}
  try{const r=await requestNetwork(request);if(r.status===401||r.status===403){const rows=await prefixRecords(baseKey(device,''));await commit([] ,rows.map(x=>x.key));return r;}if(!r.ok)throw Error('offline');const value=await r.clone().json();if(value.unavailable)throw Error('offline');await saveBase(device,path,value);const view=await cachedView(device,path);return json(view.value,200,{'x-ftg-data-time':view.savedAt});}
  catch{const view=await cachedView(device,path);return view?json(view.value,200,{'x-ftg-offline':'1','x-ftg-data-time':view.savedAt}):json({error:'Diese Daten sind noch nicht auf dem Gerät. Bitte einmal mit Internet öffnen.'},503);}
}
async function queueWrite(request,path,device,token,background){
  const body=request.method==='DELETE'?{}:await request.clone().json();
  if(!allowed(path,request.method,body)){try{return await requestNetwork(request);}catch{return json({error:'Für diese Funktion wird eine Internetverbindung benötigt.'},503);}}
  const id=path.endsWith('/diagram')&&body.id||crypto.randomUUID(),key=`queue:${device}:${id}`,existing=await readRecord(key);
  const receipt=await readRecord(`receipt:${device}:${id}`);if(receipt)return json(receipt.result,receipt.status);
  if(existing)return json({ok:true,offlineQueued:true,id:existing.localId},202);
  const capturedAt=new Date().toISOString(),rows=await prefixRecords('queue:'),order=Math.max(Date.now(),...rows.filter(r=>r.kind==='queue').map(r=>r.order+1));
  const q={key,kind:'queue',device,token,id,path,method:request.method,body,capturedAt,order,status:'queued',error:'',localId:(path==='/api/appointments'||path==='/api/staff-activities')&&request.method==='POST'?`offline_${id}`:undefined};
  const entity=path.match(/^\/api\/(appointments|staff-activities)\/([A-Za-z0-9_-]+)$/),appointmentId=entity?.[1]==='appointments'?entity[2]:path==='/api/mobile/attendance'?body.appointmentId:null;
  if(entity||appointmentId){const view=await cachedView(device,entity?.[1]==='staff-activities'?'/api/staff-activities':'/api/appointments');const record=(view?.value[entity?.[1]==='staff-activities'?'activities':'appointments']||[]).find(r=>r.id===(entity?.[2]||appointmentId));if(!record?.updatedAt)return json({error:'Den Termin bitte zuerst mit Internet auf diesem Gerät laden.'},409);q.expectedVersion=record.updatedAt;q.snapshot=record;q.subject=record.title||'Fahrstunde';
    if(appointmentId){let attendance=await cachedView(device,`/api/mobile/attendance?appointmentId=${appointmentId}`);if(!attendance&&navigator.onLine&&!String(appointmentId).startsWith('offline_')){const r=await getData(new Request(new URL('/api/mobile/driver?path='+encodeURIComponent(`/api/mobile/attendance?appointmentId=${appointmentId}`),self.location.origin),{headers:{authorization:'Bearer '+token}}),`/api/mobile/attendance?appointmentId=${appointmentId}`,device);if(r.ok)attendance=await cachedView(device,`/api/mobile/attendance?appointmentId=${appointmentId}`);}if(!attendance&&String(appointmentId).startsWith('offline_')){await saveBase(device,`/api/mobile/attendance?appointmentId=${appointmentId}`,{attendance:[]});attendance=await cachedView(device,`/api/mobile/attendance?appointmentId=${appointmentId}`);}if(!attendance)return json({error:'Die Teilnahme ist noch nicht offline verfügbar. Bitte den Termin einmal mit Internet öffnen.'},409);if(attendance.value.attendance.some(a=>a.signedAt))return json({error:'Die unterschriebene Fahrstunde ist auf diesem Gerät gesperrt.'},409);}
  }
  if(path==='/api/mobile/preferences'){const base=await cachedView(device,`/api/mobile/preferences?staffId=${body.staffId}`);if(!base)return json({error:'Bitte die Einstellungen zuerst online laden.'},409);q.expectedVersion=base.value.offlineVersion||await digest(JSON.stringify(base.value.preferences));}
  if(path==='/api/mobile/attendance'||path==='/api/logbook'){const session=(await readRecord(baseKey(device,'session')))?.value;const prefs=session?.instructor?await cachedView(device,`/api/mobile/preferences?staffId=${session.instructor.id}`):null;q.expectedLogbookEnabled=prefs?.value.preferences.logbookEnabled===true;}
  if(path.endsWith('/diagram')){const view=await cachedView(device,path);if(!view)return json({error:'Bitte diese ADK zuerst mit Internet laden.'},409);if(body.action==='count'){const count=view.value.counts[body.profile]?.[body.itemKey]||0;if(count+body.delta<0||count+body.delta>9999)return json({error:'Der Zähler muss zwischen 0 und 9.999 liegen.'},409);}}
  try{await commit([q]);}catch{return json({error:'Die Änderung konnte nicht auf dem Gerät gesichert werden. Bitte Speicherplatz prüfen und erneut versuchen.'},507);}
  await notify();try{await self.registration.sync.register('ftg-driver-sync');}catch{}
  if(path.endsWith('/diagram')&&body.action==='count'){background(drain());return json({ok:true,offlineQueued:true},202);}
  await drain();const confirmed=await readRecord(`receipt:${device}:${id}`),still=await readRecord(key);
  if(confirmed)return json(confirmed.result,confirmed.status);
  // A definite rejection while connected keeps the form open; queued offline
  // changes remain visible and recoverable in the sync panel.
  if(still?.status==='blocked'&&navigator.onLine){await commit([], [key]);await notify();return json({error:still.error},still.httpStatus||409);}
  return json({ok:true,offlineQueued:true,id:q.localId},202);
}
async function confirmQueue(q,result,status){
  const queued=await readRecord(q.key);if(!queued)return;const rows=[queued,...await prefixRecords(baseKey(q.device,''))];const context=contextFrom(rows,q.device),mapping=q.localId&&result.id?[[q.localId,result.id]]:[],puts=[];
  for(const row of rows.filter(r=>r.kind==='base'&&r.device===q.device)){const value=project(row.value,row.path,q,context,result),path=replaceIds(row.path,mapping),key=baseKey(q.device,path);puts.push({...row,key,path,value:replaceIds(value,mapping)});}
  puts.push({key:`receipt:${q.device}:${q.id}`,kind:'receipt',device:q.device,result,status,createdAt:new Date().toISOString()});
  if(q.localId&&result.id)puts.push({key:`map:${q.device}:${q.localId}`,kind:'map',device:q.device,from:q.localId,to:result.id});
  const deletes=[q.key,...rows.filter(r=>r.kind==='base'&&r.device===q.device&&replaceIds(r.path,mapping)!==r.path).map(r=>r.key)];
  // Keep receipt and all projected snapshots in one durable transaction.
  await commit(puts,deletes);
}
async function drain(){
  if(syncing)return syncing;let didWork=false;
  syncing=(async()=>{
    const active=await readRecord('active-token');if(!active?.token||!navigator.onLine)return;
    const device=await digest(active.token);let rows=await prefixRecords('queue:'+device+':');
    for(const q of pendingFor(rows,device)){
      if(q.status==='blocked')continue;didWork=true;
      const maps=(await prefixRecords('map:'+device+':')).map(r=>[r.from,r.to]);
      const path=replaceIds(q.path,maps),body=replaceIds(q.body,maps);
      if(path.includes('/offline_')||String(body.appointmentId||'').startsWith('offline_')){const local=String(body.appointmentId||path.split('/').at(-1));const parent=(await prefixRecords('queue:'+device+':')).find(r=>r.kind==='queue'&&r.device===device&&r.localId===local);if(!parent||parent.status==='blocked')await commit([{...q,status:'blocked',error:'Der zugehörige lokale Termin konnte nicht übernommen werden. Bitte Termin und gespeicherte Angaben zuerst mit dem Büro vergleichen.'}]);continue;}
      try{
        const request=new Request(new URL('/api/mobile/sync',self.location.origin),{method:'POST',headers:{authorization:`Bearer ${active.token}`,'content-type':'application/json'},body:JSON.stringify({id:q.id,path,method:q.method,body,capturedAt:q.capturedAt,...(q.expectedVersion?{expectedVersion:q.expectedVersion}:{}),...(q.expectedLogbookEnabled!==undefined?{expectedLogbookEnabled:q.expectedLogbookEnabled}:{})})});
        const response=await requestNetwork(request,15000),result=await response.json();
        if(response.status>=500||result.syncPending)break;
        if(response.status===401||response.status===403){await commit([{...q,status:'blocked',httpStatus:response.status,error:result.error||'Gerätezugang nicht mehr gültig.'}]);break;}
        if(!response.ok){await commit([{...q,status:'blocked',httpStatus:response.status,error:result.error||'Vorgang bitte prüfen.'}]);continue;}
        // Resolve local IDs for this confirmation too; dependent items retain
        // their immutable payload and are translated only when sent.
        await confirmQueue({...q,path,body},result,response.status);
      }catch{break;}
    }
  })().finally(async()=>{syncing=null;if(didWork)await notify();});return syncing;
}
async function warm(token){
  if(warming)return warming;
  warming=(async()=>{
    const device=await digest(token);let failures=0;
    let revoked=false;const load=async path=>{if(revoked)return null;try{const base=await readRecord(baseKey(device,path)),ttl=path.includes('/diagram')||path.includes('/mobile-summary')?900000:path.includes('/attendance')?600000:60000;if(base&&Date.now()-Date.parse(base.savedAt)<ttl)return base.value;const r=await getData(new Request(new URL(path==='/api/lesson-plan'?path:'/api/mobile/driver?path='+encodeURIComponent(path),self.location.origin),{headers:{authorization:'Bearer '+token}}),path,device);if(r.status===401||r.status===403)revoked=true;if(!r.ok)throw Error();const v=await r.json();if(v.unavailable)throw Error();return v;}catch{failures++;return null;}};
    const session=(await readRecord(baseKey(device,'session')))?.value;if(!session?.instructor)return;
    const paths=['/api/appointments','/api/staff-activities','/api/vehicles',`/api/mobile/preferences?staffId=${session.instructor.id}`,'/api/activity-templates','/api/diagram-shared','/api/lesson-plan'];
    const values=await Promise.all(paths.map(load)),prefs=values[3]?.preferences||{};
    const students=await load(`/api/students?instructorId=${encodeURIComponent(session.instructor.id)}&limit=250`);
    const tasks=[...(students?.students||[]).flatMap(s=>[`/api/students/${encodeURIComponent(s.id)}/diagram`,`/api/students/${encodeURIComponent(s.id)}/mobile-summary`]),...(values[5]?.students||[]).map(s=>`/api/students/${encodeURIComponent(s.id)}/diagram`)];
    const now=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'}),from=new Date(now+'T12:00:00Z'),to=new Date(now+'T12:00:00Z');from.setDate(from.getDate()-(prefs.pastDays||14));to.setDate(to.getDate()+(prefs.futureDays||90));
    for(const a of values[0]?.appointments||[])if(a.appointmentDate>=from.toISOString().slice(0,10)&&a.appointmentDate<=to.toISOString().slice(0,10))tasks.push(`/api/mobile/attendance?appointmentId=${a.id}`);
    tasks.push('/api/logbook?month='+now.slice(0,7));
    const unique=[...new Set(tasks)];let index=0;await Promise.all([0,1].map(async()=>{while(index<unique.length&&!revoked){await load(unique[index++]);}}));
    try{const cache=await caches.open(ASSETS);const r=await fetch('/fahrlehrer',{headers:{accept:'text/html'}});if(!r.ok||new URL(r.url).pathname!=='/fahrlehrer')throw Error();await cache.put('/fahrlehrer',r);}catch{failures++;}
    await commit([{key:`ready:${device}`,kind:'ready',device,completedAt:new Date().toISOString(),failures}]);await notify();
  })().finally(()=>{warming=null;});return warming;
}
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);if(url.origin!==self.location.origin)return;
  if(url.pathname==='/api/lesson-plan'&&event.request.method==='GET'){event.respondWith((async()=>{const active=await readRecord('active-token');if(!active?.token)return fetch(event.request);return getData(event.request,'/api/lesson-plan',await digest(active.token));})());return;}
  if(url.pathname==='/api/mobile/driver'||url.pathname==='/api/mobile-device-session'){
    event.respondWith((async()=>{const token=event.request.headers.get('authorization')?.replace(/^Bearer\s+/i,'')||'';if(!token)return fetch(event.request);await commit([{key:'active-token',token}]);const device=await digest(token),path=url.pathname==='/api/mobile-device-session'?'session':url.searchParams.get('path')||'';if(path.startsWith('/api/mobile/push')){try{return await requestNetwork(event.request,15000);}catch{return json({error:'Benachrichtigungen lassen sich nur mit Internet einrichten.'},503);}}if(path.startsWith('/api/mobile/exam-')){try{return await requestNetwork(event.request,20000);}catch{return json({error:'Die Prüfung kann nur mit Internet unterschrieben werden.'},503);}}if(path.startsWith('/api/mobile/lesson-delete')){try{return await requestNetwork(event.request,20000);}catch{return json({error:'Löschen ist nur mit Internet möglich.'},503);}}if(path.startsWith('/api/vehicle-calendar')){try{return await requestNetwork(event.request,20000);}catch{return json({error:'Der Fahrzeugkalender ist nur mit Internet verfügbar.'},503);}}if(path.startsWith('/api/exam-plans')||path.startsWith('/api/mobile/theory-exam')){try{return await requestNetwork(event.request);}catch{return json({error:'Prüfungsplätze sind nur mit Internet verfügbar.'},503);}}
      if(event.request.method==='GET'){const r=await getData(event.request,path,device);if(path==='session'&&r.ok&&r.headers.get('x-ftg-offline')!=='1')event.waitUntil(drain());return r;}
      const task=mutationChain.then(()=>queueWrite(event.request,path,device,token,task=>event.waitUntil(task)));mutationChain=task.catch(()=>{});return task;
    })().catch(()=>json({error:'Der Gerätespeicher ist nicht verfügbar. Bitte die App erneut öffnen.'},503)));return;
  }
  if(event.request.mode==='navigate'&&url.pathname==='/fahrlehrer'){
    event.respondWith((async()=>{try{const r=await requestNetwork(event.request);if(r.ok&&new URL(r.url).pathname==='/fahrlehrer')await(await caches.open(ASSETS)).put('/fahrlehrer',r.clone());return r;}catch{return(await caches.open(ASSETS)).match('/fahrlehrer')||new Response('Bitte die Fahrlehrer-App einmal mit Internet öffnen.',{status:503,headers:{'content-type':'text/plain;charset=utf-8'}});}})());return;
  }
  if(event.request.method==='GET'&&['script','style','image','font'].includes(event.request.destination))event.respondWith((async()=>{const cache=await caches.open(ASSETS),saved=await cache.match(event.request);if(saved)return saved;const r=await fetch(event.request);const client=await self.clients.get(event.clientId);if(r.ok&&client&&new URL(client.url).pathname.startsWith('/fahrlehrer'))await cache.put(event.request,r.clone());return r;})());
});
self.addEventListener('sync',event=>{if(event.tag==='ftg-driver-sync')event.waitUntil(drain());});
self.addEventListener('message',event=>event.waitUntil((async()=>{
  const {type,token,urls}=event.data||{};if(!type?.startsWith('FTG_'))return;
  if(type==='FTG_CACHE_ASSETS'){let failures=0;const cache=await caches.open(ASSETS);for(const raw of urls||[]){const url=new URL(raw,self.location.origin);if(url.origin!==self.location.origin||!(/\.(js|mjs|css|woff2?|png|jpe?g|svg|webmanifest)$/.test(url.pathname)))continue;try{if(url.pathname.startsWith('/_next/static/')&&await cache.match(url))continue;const r=await fetch(url);if(r.ok)await cache.put(url,r);else failures++;}catch{failures++;}}event.ports[0]?.postMessage({failures});return;}
  if(!token)return;const device=await digest(token);await commit([{key:'active-token',token}]);
  if(type==='FTG_DISCARD'){const key=`queue:${device}:${event.data.id}`,item=await readRecord(key);if(item?.status==='blocked')await commit([],[key]);await drain();await notify();}
  if(type==='FTG_SYNC')await drain();
  if(type==='FTG_PREPARE')await warm(token);
  if(type==='FTG_STATUS'||type==='FTG_SYNC'||type==='FTG_PREPARE'||type==='FTG_DISCARD'){
    const rows=await prefixRecords('queue:'+device+':'),queue=pendingFor(rows,device),ready=await readRecord(`ready:${device}`);
    event.ports[0]?.postMessage({pending:queue.length,blocked:queue.filter(q=>q.status==='blocked').length,ready:!!ready&&!ready.failures,preparedAt:ready?.completedAt||'',preparing:!!warming,items:queue.map(q=>({id:q.id,path:q.path,capturedAt:q.capturedAt,status:q.status,error:q.error,subject:q.subject||q.body.title||'',body:{...q.snapshot,...q.body}}))});
  }
})()));

/* Push-Benachrichtigungen (z. B. Montags-Erinnerung Prüfungsanforderung). */
self.addEventListener('push',event=>{
  let d={};try{d=event.data?event.data.json():{};}catch{d={body:event.data?event.data.text():''};}
  const title=d.title||'Fahrschulteam',url=d.url||'/fahrlehrer';
  event.waitUntil((async()=>{
    await self.registration.showNotification(title,{body:d.body||'',tag:d.tag||'ftg',renotify:true,requireInteraction:true,vibrate:[120,60,120,60,400],icon:'/assets/app-icons/v5/fahrlehrer-192.png',badge:'/assets/app-icons/v5/fahrlehrer-192.png',data:{url}});
    for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true}))client.postMessage({type:'FTG_PUSH',title,body:d.body||''});
  })());
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();const url=new URL(event.notification.data?.url||'/fahrlehrer',self.location.origin).href;
  event.waitUntil((async()=>{for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true}))if(new URL(client.url).pathname.startsWith('/fahrlehrer')&&'focus' in client)return client.focus();return self.clients.openWindow(url);})());
});
