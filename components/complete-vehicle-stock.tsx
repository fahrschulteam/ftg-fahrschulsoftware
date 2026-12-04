'use client';
import { useState } from 'react';

type Preview = { revision:string; preview:Array<{plate:string;model:string;status:string;kind:'add'|'dates'|'skip';fleetSince:string;plannedFleetEnd:string}> };
const date=(v:string)=>v?v.split('-').reverse().join('.'):'';
export default function CompleteVehicleStock(){
  const [value,setValue]=useState(''),[preview,setPreview]=useState<Preview|null>(null),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(apply=false){
    setBusy(true);setMessage('');setError('');
    try{
      const rows=JSON.parse(value);
      const r=await fetch('/api/vehicles/complete-stock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rows,...(apply&&preview?{revision:preview.revision}:{})})});
      const data=await r.json() as Preview & {error?:string;added?:number;completed?:number};
      if(!r.ok)throw Error(data.error);
      if(apply){setMessage(`${data.added} Fahrzeuge ergänzt, bei ${data.completed} Fahrzeugen Bestandsdaten vervollständigt.`);setPreview(null);setValue('');}
      else setPreview(data as Preview);
    }catch(e){setError(e instanceof SyntaxError?'Bitte eine gültige JSON-Liste einfügen.':(e as Error).message);setPreview(null);}
    finally{setBusy(false);}
  }
  return <details className="core-card">
    <summary className="cursor-pointer font-semibold">Fehlende Fahrzeuge übernehmen</summary>

    <label className="field-label mt-3">Geprüfte Fahrzeugliste (JSON)
      <textarea className="form-control h-28" rows={5} value={value} disabled={busy} onChange={e=>{setValue(e.target.value);setPreview(null);setMessage('');setError('');}}/>
    </label>
    <button type="button" className="secondary-button mt-3" disabled={busy||!value.trim()} onClick={()=>void submit()}>Fahrzeugliste prüfen</button>
    {preview&&<><div className="record-table-wrap mt-3"><table className="record-table"><thead><tr><th>Kennzeichen</th><th>Fahrzeug</th><th>Vorschlag</th><th>Bestandsdaten</th></tr></thead><tbody>{preview.preview.map(r=><tr key={r.plate}><td>{r.plate}</td><td>{r.model}</td><td>{r.kind==='add'?(r.status==='inaktiv'?'Inaktiv anlegen':'Aktiv anlegen'):r.kind==='dates'?'Fehlende Bestandsdaten ergänzen':'Vorhanden, bleibt unverändert'}</td><td>{[r.fleetSince&&'Seit '+date(r.fleetSince),r.plannedFleetEnd&&'Bis '+date(r.plannedFleetEnd)].filter(Boolean).join(' · ')||'—'}</td></tr>)}</tbody></table></div>
      <button type="button" className="primary-button mt-3" disabled={busy||preview.preview.every(r=>r.kind==='skip')} onClick={()=>void submit(true)}>Geprüfte Fahrzeuge übernehmen</button></>}
    {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  </details>;
}
