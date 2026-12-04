"use client";
import {useEffect,useState} from 'react';
import SearchableSelect from '@/components/searchable-select';
type Person={id:string;firstName:string;lastName:string;status:string;role?:string;studentNo?:string};
export default function AppPreviewPicker({kind}:{kind:'fahrlehrer'|'schueler'}){
 const [people,setPeople]=useState<Person[]>([]),[query,setQuery]=useState(''),[selected,setSelected]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');setSelected('');
  const timer=setTimeout(()=>{fetch(kind==='fahrlehrer'?'/api/staff':'/api/students?limit=50&query='+encodeURIComponent(query),{signal:controller.signal,cache:'no-store'}).then(async r=>{const j=await r.json() as {unavailable?:boolean;error?:string;staff?:Person[];students?:Person[]};if(!r.ok||j.unavailable)throw Error(j.error||'Auswahl konnte nicht geladen werden.');const rows:Person[]=((kind==='fahrlehrer'?j.staff:j.students)||[]);setPeople((rows||[]).filter(p=>kind==='fahrlehrer'?p.status==='aktiv'&&p.role==='Fahrlehrer':p.status!=='archiviert'));}).catch(e=>{if(!controller.signal.aborted)setError(e.message)}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});},query?250:0);
  return()=>{clearTimeout(timer);controller.abort()};
 },[kind,query]);
 return <main className="student-detail-page app-preview-picker"><a href="/">Zur Verwaltung</a><h1>{kind==='fahrlehrer'?'Fahrlehrer-App':'Schüler-App'} ansehen</h1><p>Aktuelle Echtdaten · keine zusätzliche Anmeldung · Änderungen und Versand gesperrt</p><nav><a href="/app-vorschau?typ=fahrlehrer" aria-current={kind==='fahrlehrer'?'page':undefined}>Fahrlehrer</a><a href="/app-vorschau?typ=schueler" aria-current={kind==='schueler'?'page':undefined}>Schüler</a></nav>
 {kind==='schueler'&&<label className="field-label">Schüler suchen<input className="form-control" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Name oder Schülernummer"/></label>}
 <label className="field-label">{kind==='fahrlehrer'?'Fahrlehrer':'Schüler'} auswählen<SearchableSelect className="form-control" disabled={loading} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Bitte auswählen</option>{people.map(p=><option key={p.id} value={p.id}>{p.lastName}, {p.firstName}{p.studentNo?' · '+p.studentNo:''}</option>)}</SearchableSelect></label>
 {loading&&<p role="status">Auswahl wird geladen …</p>}{error&&<p role="alert">{error}</p>}{!loading&&!error&&!people.length&&<p>Keine passenden Einträge gefunden.</p>}
 {selected&&<a className="primary-button" href={'/app-vorschau/'+kind+'?'+(kind==='fahrlehrer'?'staffId':'studentId')+'='+encodeURIComponent(selected)}>App öffnen</a>}
 </main>;
}
