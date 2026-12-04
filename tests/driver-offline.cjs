const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const records=new Map();let online=false,lost=false,failConflict=false;const serverReceipts=new Map(),calls=[];let count=0,serverId=0;
function makeWorker(){
 const context=vm.createContext({Response,Request,URL,TextEncoder,AbortController,crypto:webcrypto,setTimeout,clearTimeout,navigator:{get onLine(){return online;}},self:{location:{origin:'https://test'},addEventListener(){},clients:{async matchAll(){return[]}},registration:{sync:{async register(){}}}},fetch:async request=>{
  if(!online)throw Error('network offline');const c=await request.json();calls.push(c);
  if(serverReceipts.has(c.id))return Response.json(serverReceipts.get(c.id));
  if(failConflict)return Response.json({error:'Im Büro geändert'},{status:409});
  let r={ok:true,syncVersion:'server-'+c.id};if(c.path.endsWith('/diagram'))r.syncCount=++count;if(c.path==='/api/appointments')r.id='server-'+(++serverId);
  serverReceipts.set(c.id,r);if(lost){lost=false;throw Error('response lost');}return Response.json(r);
 }});
 vm.runInContext(fs.readFileSync('public/fahrlehrer-sw.js','utf8'),context);
 context.records=records;vm.runInContext(`readRecord=async key=>records.get(key);allRecords=async()=>[...records.values()].map(clone);prefixRecords=async prefix=>[...records.values()].filter(r=>r.key.startsWith(prefix)).map(clone);commit=async(puts=[],deletes=[])=>{for(const p of puts)records.set(p.key,clone(p));for(const k of deletes)records.delete(k);};`,context);
 context.pendingFor=vm.runInContext("pendingFor",context);const write=context.queueWrite;context.queueWrite=(...args)=>write(...args,()=>{});return context;
}
(async()=>{
 let w=makeWorker(),device=await w.digest('token');
 await w.commit([{key:'active-token',token:'token'}]);
 await w.saveBase(device,'session',{instructor:{id:'teacher',firstName:'Test',lastName:'Teacher'}});
 await w.saveBase(device,'/api/students/student/diagram',{counts:{b:{'erste.0':0}},notes:{},events:[]});
 const req=(path,body,method='POST')=>new Request('https://test/api/mobile/driver?path='+encodeURIComponent(path),{method,headers:{authorization:'Bearer token','content-type':'application/json'},...(method==='DELETE'?{}:{body:JSON.stringify(body)})});
 const increment={id:'mutation_001',action:'count',profile:'b',itemKey:'erste.0',delta:1};
 let r=await w.queueWrite(req('/api/students/student/diagram',increment),'/api/students/student/diagram',device,'token');assert.equal(r.status,202);assert.equal((await w.cachedView(device,'/api/students/student/diagram')).value.counts.b['erste.0'],1);
 // Repeated click retry with the same mutation ID cannot create a second item.
 await w.queueWrite(req('/api/students/student/diagram',increment),'/api/students/student/diagram',device,'token');assert.equal(w.pendingFor(await w.allRecords(),device).length,1);
 // Reload keeps both the outbox and the projected count.
 w=makeWorker();assert.equal((await w.cachedView(device,'/api/students/student/diagram')).value.counts.b['erste.0'],1);
 // Server accepts, network loses reply, retransmission uses the same receipt.
 online=true;lost=true;await w.drain();assert.equal(count,1);assert.equal(w.pendingFor(await w.allRecords(),device).length,1);await w.drain();assert.equal(count,1);assert.equal(w.pendingFor(await w.allRecords(),device).length,0);
 online=false;await w.saveBase(device,'/api/appointments',{appointments:[{id:'lesson',type:'fahrstunde',studentId:'student',title:'Übungsfahrt',appointmentDate:'2026-10-03',startTime:'10:00',endTime:'10:45',updatedAt:'original',status:'geplant'}]});await w.saveBase(device,'/api/mobile/attendance?appointmentId=lesson',{attendance:[]});
 const ink='data:image/png;base64,'+'A'.repeat(120);const sign={appointmentId:'lesson',studentId:'student',action:'sign',studentSignature:ink,instructorSignature:'',startOdometer:0,endOdometer:0};
 r=await w.queueWrite(req('/api/mobile/attendance',sign),'/api/mobile/attendance',device,'token');assert.equal(r.status,202);let view=await w.cachedView(device,'/api/mobile/attendance?appointmentId=lesson');assert.equal(view.value.attendance[0].studentSignature,ink);const captured=view.value.attendance[0].signedAt;assert.ok(captured);
 r=await w.queueWrite(req('/api/appointments/lesson',{status:'geplant'},'PUT'),'/api/appointments/lesson',device,'token');assert.equal(r.status,409,'pending signature locks the appointment');
 w=makeWorker();assert.equal((await w.cachedView(device,'/api/mobile/attendance?appointmentId=lesson')).value.attendance[0].signedAt,captured);
 online=true;failConflict=true;await w.drain();const blocked=w.pendingFor(await w.allRecords(),device);assert.equal(blocked.length,1);assert.equal(blocked[0].status,'blocked');assert.equal(blocked[0].body.studentSignature,ink,'conflict retains signature');failConflict=false;
 // An unrelated newly created lesson can still synchronize. Its edit depends
 // on the locally returned ID and must be translated before transmission.
 online=false;const draft={type:'fahrstunde',studentId:'student',appointmentDate:'2026-10-04',startTime:'10:00',endTime:'10:45',instructor:'Test Teacher',status:'geplant'};
 r=await w.queueWrite(req('/api/appointments',draft),'/api/appointments',device,'token');const local=(await r.json()).id;assert.ok(local.startsWith('offline_'));
 r=await w.queueWrite(req('/api/appointments/'+local,{...draft,title:'Geändert'},'PUT'),'/api/appointments/'+local,device,'token');assert.equal(r.status,202);
 online=true;await w.drain();const last=calls.at(-1);assert.ok(last.path.startsWith('/api/appointments/server-'));assert.ok(last.expectedVersion.startsWith('local-version:'));assert.equal(w.pendingFor(await w.allRecords(),device).length,1,'only retained conflict remains');
 // Cache and queue never expose another device's data.
 assert.equal(await w.cachedView(await w.digest('other-token'),'/api/appointments'),null);
 console.log('Offline passed: durable reload, repeated ADK IDs, lost reply, signature retention and lock, conflict isolation, dependent local IDs, per-device cache.');
})().catch(e=>{console.error(e);process.exitCode=1});
