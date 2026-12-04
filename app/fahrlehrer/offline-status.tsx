"use client";
import {useEffect,useRef,useState} from 'react';
import {preloadDriverFeatures} from '@/lib/driver-features';
import {cacheDriverAssets,offlineMessage} from '@/lib/driver-offline';
type Item={id:string;path:string;capturedAt:string;status:string;error:string;subject:string;body:Record<string,unknown>};
type Status={pending:number;blocked:number;ready:boolean;preparedAt:string;preparing:boolean;items:Item[]};
const label=(i:Item)=>i.path.endsWith('/diagram')?'ADK':i.path==='/api/mobile/attendance'?'Teilnahme / Unterschrift':i.path.includes('appointments')?'Termin':i.path.includes('staff-activities')?'Tätigkeit':i.path.includes('preferences')?'Einstellungen':'Fahrtenbuch';
export default function OfflineStatus(){
  const [status,setStatus]=useState<Status|null>(null),[online,setOnline]=useState(true),[error,setError]=useState('');
  const preparing=useRef(false),lastPreparation=useRef(0);
  async function update(sync=false){try{setStatus(await offlineMessage<Status>(sync?'FTG_SYNC':'FTG_STATUS'));setError('');}catch(e){setError((e as Error).message);}}
  async function prepare(){
    if(!navigator.onLine||preparing.current||Date.now()-lastPreparation.current<300000)return;
    preparing.current=true;
    try{await preloadDriverFeatures();await cacheDriverAssets();const next=await offlineMessage<Status>('FTG_PREPARE',{},300000);setStatus(next);lastPreparation.current=next.ready?Date.now():Date.now()-240000;setError('');}
    catch(e){lastPreparation.current=Date.now()-240000;setError((e as Error).message);}
    finally{preparing.current=false;}
  }
  useEffect(()=>{
    let prepareTimer:ReturnType<typeof setTimeout>|undefined;const refresh=async()=>{if(document.hidden)return;setOnline(navigator.onLine);await update(navigator.onLine);if(navigator.onLine){if(prepareTimer)clearTimeout(prepareTimer);prepareTimer=setTimeout(()=>void prepare(),3000);}};
    const change=()=>{void refresh();};
    const visible=()=>{if(!document.hidden)void refresh();};
    const message=(e:MessageEvent)=>{if(e.data?.type==='FTG_OFFLINE_CHANGED')void update();};
    void refresh();
    window.addEventListener('online',change);window.addEventListener('offline',change);window.addEventListener('focus',change);document.addEventListener('visibilitychange',visible);navigator.serviceWorker?.addEventListener('message',message);
    const timer=setInterval(visible,30000);
    return()=>{if(prepareTimer)clearTimeout(prepareTimer);clearInterval(timer);window.removeEventListener('online',change);window.removeEventListener('offline',change);window.removeEventListener('focus',change);document.removeEventListener('visibilitychange',visible);navigator.serviceWorker?.removeEventListener('message',message);};
  },[]);
  async function discard(item:Item){if(!confirm('Diesen lokalen Vorgang entfernen? Prüfe zuerst im Büro, ob er bereits übernommen oder separat erfasst wurde. Die hier gespeicherten Angaben und Unterschriften werden entfernt.'))return;try{setStatus(await offlineMessage<Status>('FTG_DISCARD',{id:item.id}));}catch(e){setError((e as Error).message);}}
  if(online&&!status?.blocked&&!error)return null;
  return <section className={`driver-offline-status${!online||status?.pending?' has-pending':''}`} aria-label="Verbindung und Übertragung"><div role="status" aria-live="polite"><strong>{!online?'Offline':status?.pending?'Übertragung ausstehend':'Online'}</strong>{Boolean(status?.pending)&&<span>{`${status!.pending} Vorgänge auf diesem Gerät · ${status!.blocked?`${status!.blocked} bitte prüfen`:'werden bei Verbindung automatisch übertragen'}`}</span>}</div>{error&&<p role="alert">{error}</p>}{Boolean(status?.items.length)&&<details><summary>Ausstehende Vorgänge ansehen</summary>{status!.items.map(item=><details className="offline-sync-item" key={item.id}><summary>{label(item)}{item.subject?` · ${item.subject}`:''} · {new Date(item.capturedAt).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'})} · {item.status==='blocked'?'Prüfung erforderlich':'Auf Gerät gespeichert'}</summary>{item.error&&<p role="alert">{item.error}</p>}<p>Diese Angaben bleiben auf dem Gerät, bis die Übertragung bestätigt ist. Bei einem Konflikt bitte mit dem Büro vergleichen.</p><dl>{Object.entries(item.body).filter(([key])=>['note','title','appointmentDate','startTime','endTime','startOdometer','endOdometer','vehicle','itemKey','delta','tripDate','odometer','location','startLocation','destination','purpose','reason','startDate','endDate'].includes(key)).map(([key,value])=><div key={key}><dt>{({appointmentId:'Termin',studentId:'Fahrschüler',action:'Vorgang',profile:'Vorlage',itemKey:'Ausbildungsinhalt',delta:'Zähleränderung',note:'Notiz',title:'Bezeichnung',appointmentDate:'Datum',startTime:'Beginn',endTime:'Ende',startOdometer:'Startkilometer',endOdometer:'Endkilometer',vehicle:'Fahrzeug'} as Record<string,string>)[key]||key}</dt><dd>{typeof value==='object'?JSON.stringify(value):String(value??'')}</dd></div>)}</dl>{typeof item.body.studentSignature==='string'&&<><strong>Gesicherte Unterschrift Fahrschüler</strong><img src={item.body.studentSignature} alt="Auf diesem Gerät gesicherte Unterschrift" /></>}{typeof item.body.instructorSignature==='string'&&item.body.instructorSignature&&<img src={item.body.instructorSignature} alt="Auf diesem Gerät gesicherte Fahrlehrer-Unterschrift" />}{item.status==='blocked'&&<button className="secondary-button" onClick={()=>void discard(item)}>Nach Prüfung lokalen Vorgang entfernen</button>}</details>)}</details>}</section>;
}
