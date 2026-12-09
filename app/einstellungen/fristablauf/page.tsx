'use client';
import {useState} from 'react';
import '@/app/auswertungen/reports.css';
type Report={updated:number;alreadySet:number;notFound:string[];classMissing:string[];invalid:string[];changes:{studentNo:string;name:string;licenseClass:string;submittedAt:string;deadline:string}[];applied:boolean;error?:string};
const de=(v:string)=>new Date(v+'T12:00:00').toLocaleDateString('de-DE');
// CSV mit den Spalten Nr;Klasse;Fristablauf (z. B. aus der Fahrschuloffice-Liste „Ausbildungsstände“).
function parse(text:string){const lines=text.replace(/^﻿/,'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean);const head=lines.shift()?.toLowerCase().split(/[;,\t]/).map(h=>h.trim())||[];const at=(n:string)=>head.findIndex(h=>h.includes(n));const [i,k,f]=[at('nr'),at('klasse'),at('frist')];if(i<0||k<0||f<0)throw Error('Die Datei braucht die Spalten „Nr“, „Klasse“ und „Fristablauf“.');return lines.map(l=>l.split(/[;,\t]/)).map(c=>({nr:c[i]?.trim()||'',klasse:c[k]?.trim()||'',fristablauf:c[f]?.trim()||''})).filter(r=>r.fristablauf);}
export default function DeadlineImport(){
 const [rows,setRows]=useState<{nr:string;klasse:string;fristablauf:string}[]>([]),[report,setReport]=useState<Report|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function run(apply:boolean){setBusy(true);setError('');try{const r=await fetch('/api/admin/application-deadlines',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({rows,apply})});const j=await r.json() as Report;if(!r.ok)throw Error(j.error);setReport(j);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <main className="office-reports-page"><a className="secondary-button" href="/">Zur Verwaltung</a>
 <section className="office-report-controls" style={{marginTop:24}}><h1>TÜV-Fristabläufe übernehmen</h1>
 <p>Übernimmt die Fristabläufe aus Fahrschuloffice in die Schülerakten. Je Klasse wird daraus die Antragsabgabe berechnet (Fristablauf minus ein Jahr). Bereits im Programm eingetragene Antragsdaten werden <strong>nicht</strong> überschrieben.</p>
 <label className="field-label">Datei mit Fristabläufen (CSV: Nr;Klasse;Fristablauf)<input className="form-control" type="file" accept=".csv,text/csv" disabled={busy} onChange={async e=>{setReport(null);setError('');const file=e.target.files?.[0];if(!file)return;try{setRows(parse(await file.text()));}catch(x){setRows([]);setError((x as Error).message);}}}/></label>
 {rows.length>0&&<p>{rows.length} Zeilen mit Fristablauf gelesen.</p>}
 <div className="office-report-actions" style={{marginTop:12}}><button className="secondary-button" disabled={!rows.length||busy} onClick={()=>void run(false)}>1. Prüfen (ändert nichts)</button><button className="primary-button" disabled={!report||report.applied||!report.updated||busy} onClick={()=>{if(confirm(`${report?.updated} Fristabläufe jetzt in die Schülerakten übernehmen?`))void run(true);}}>2. Übernehmen</button></div>
 {error&&<p role="alert">{error}</p>}
 {report&&<div className="office-report-document" style={{marginTop:24}}>
  <h2>{report.applied?`✔ ${report.updated} Fristabläufe übernommen`:`Prüfung: ${report.updated} Fristabläufe können übernommen werden`}</h2>
  <p>Schon eingetragen (bleibt unverändert): {report.alreadySet} · Schüler nicht gefunden: {report.notFound.length} · Klasse fehlt in der Akte: {report.classMissing.length}{report.invalid.length?` · ungültige Zeilen: ${report.invalid.length}`:''}</p>
  {report.changes.length>0&&<table><thead><tr><th>Schüler</th><th>Klasse</th><th>Antrag abgegeben</th><th>Fristablauf</th></tr></thead><tbody>{report.changes.map(c=><tr key={c.studentNo+c.licenseClass}><td>{c.name}<small>{c.studentNo}</small></td><td>{c.licenseClass}</td><td>{de(c.submittedAt)}</td><td>{de(c.deadline)}</td></tr>)}</tbody></table>}
  {report.classMissing.length>0&&<details><summary>Klasse fehlt in der Akte ({report.classMissing.length})</summary><ul>{report.classMissing.map(x=><li key={x}>{x}</li>)}</ul></details>}
  {report.notFound.length>0&&<details><summary>Schülernummer nicht gefunden ({report.notFound.length})</summary><p>{report.notFound.join(' · ')}</p></details>}
 </div>}
 </section></main>;
}
