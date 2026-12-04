'use client';
import {useEffect,useState} from 'react';
import '@/app/auswertungen/reports.css';
import {restoreFromZip,type Progress,type RestoreResult} from '@/lib/backup-restore-client';
type Status={students:number;status:string;startedAt:string;finishedAt:string;error?:string};
async function call(init:RequestInit,query=''){const r=await fetch('/api/admin/restore'+query,{cache:'no-store',...init});let data:Record<string,unknown>={};try{data=await r.json()}catch{}return {status:r.status,data};}
export default function RestorePage(){
 const [status,setStatus]=useState<Status|null>(null),[file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[progress,setProgress]=useState<Progress|null>(null),[result,setResult]=useState<RestoreResult|null>(null),[error,setError]=useState('');
 async function load(){const r=await call({});if(r.status!==200)setError(String(r.data.error||'Status konnte nicht geladen werden.'));else setStatus(r.data as Status);}
 useEffect(()=>{void load()},[]);
 useEffect(()=>{if(!busy)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault()};addEventListener('beforeunload',warn);return()=>removeEventListener('beforeunload',warn)},[busy]);
 async function start(){if(!file)return;setBusy(true);setError('');setResult(null);
  try{const res=await restoreFromZip(file,body=>call({method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),(headers,bytes)=>call({method:'POST',headers,body:bytes as BodyInit},'?object=1'),setProgress);setResult(res);}
  catch(e){setError((e as Error).message+' – Du kannst das Einspielen einfach erneut starten; bereits übertragene Daten werden dabei überschrieben, nicht doppelt angelegt.');}
  finally{setBusy(false);setProgress(null);void load();}}
 const pct=progress&&progress.total?Math.round(progress.done/progress.total*100):0;
 const blocked=!!status&&status.students>0&&status.status!=='running';
 return <main className="office-reports-page"><a className="secondary-button" href="/">Zur Verwaltung</a>
 <section className="office-report-controls" style={{marginTop:24}}><h1>Sicherung einspielen</h1>
 <p>Überträgt eine FTG-Sicherung (ZIP aus „Sicherung &amp; Wiederherstellung“) vollständig in dieses Programm: alle Tabellen und alle gespeicherten Dateien. Jede Datei wird vorher anhand ihrer Prüfsumme kontrolliert.</p>
 <p><strong>Nur für ein leeres Programm.</strong> Sind hier schon Fahrschüler gespeichert, ist das Einspielen gesperrt.</p>
 {status&&<p>Aktueller Stand: {status.students} Fahrschüler · {status.status==='done'?`zuletzt eingespielt am ${new Date(status.finishedAt).toLocaleString('de-DE')}`:status.status==='running'?'ein Einspielen wurde begonnen und nicht abgeschlossen – bitte dieselbe ZIP erneut einspielen':'noch keine Sicherung eingespielt'}</p>}
 {blocked?<p role="alert">Einspielen gesperrt, weil bereits Fahrschüler vorhanden sind.</p>:<>
 <label className="field-label">Sicherungsdatei (ZIP)<input className="form-control" type="file" accept=".zip,application/zip" disabled={busy} onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
 <button className="primary-button" style={{marginTop:16}} disabled={!file||busy} onClick={()=>void start()}>{busy?'Wird eingespielt …':'Einspielen starten'}</button></>}
 {busy&&progress&&<div style={{marginTop:16}}><p><strong>{progress.phase}</strong> {progress.detail&&<>· {progress.detail}</>}</p><progress max={100} value={pct} style={{width:'100%'}}/><p>{pct} % · Bitte dieses Fenster geöffnet lassen.</p></div>}
 {error&&<p role="alert" style={{marginTop:16}}>{error}</p>}
 {result&&<div className="office-report-document" style={{marginTop:24}}>
  <h2>{result.ok?'✔ Sicherung vollständig eingespielt':'⚠ Eingespielt, aber mit Abweichungen'}</h2>
  <p>Übertragene Dateien: {result.files} · Verknüpfungsfehler: {result.foreignKeyIssues}</p>
  {result.missing.length>0&&<><h3>Fehlende Zeilen</h3><table><tbody>{result.missing.map(m=><tr key={m.name}><td>{m.name}</td><td>erwartet {m.expected}, vorhanden {m.found}</td></tr>)}</tbody></table></>}
  {result.skipped.length>0&&<p>Bewusst nicht übernommen: {result.skipped.map(s=>`${s.name} (${s.reason})`).join(', ')}</p>}
  {Object.keys(result.droppedColumns).length>0&&<p>Spalten, die es im neuen Programm nicht mehr gibt: {Object.entries(result.droppedColumns).map(([t,c])=>`${t}: ${c.join(', ')}`).join('; ')}</p>}
 </div>}
 </section></main>;
}
