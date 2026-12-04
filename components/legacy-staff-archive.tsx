"use client";
import { useEffect, useState } from "react";

type Count = { count:number; minutes:number };
type Staff = { sourceId:string; linkedId:string; name:string; active:boolean; counts:Record<string,Count> };
type Detail = { total:number; minutes:number; entries:Array<Record<string,unknown>> };
const groups = [["Fahrstunden","Fahrstunden"],["Theorieunterrichte","Theorieunterricht"],["SonstigeBeruflicheTaetigkeiten","Sonstige Tätigkeiten"],["Kurseinheiten","Kurseinheiten"]] as const;
const hours = (minutes:number) => `${new Intl.NumberFormat('de-DE',{maximumFractionDigits:1}).format(minutes/60)} Std.`;
export default function LegacyStaffArchive() {
  const [opened,setOpened]=useState(false),[staff,setStaff]=useState<Staff[]>([]),[selected,setSelected]=useState<Staff|null>(null),[kind,setKind]=useState<string>('Fahrstunden'),[page,setPage]=useState(0),[detail,setDetail]=useState<Detail|null>(null),[error,setError]=useState('');
  useEffect(()=>{if(!opened)return;let active=true;fetch('/api/staff/legacy').then(r=>r.json() as Promise<{staff?:Staff[];error?:string}>).then((v)=>{if(active){setStaff(v.staff||[]);setError(v.error||'');}}).catch(()=>{if(active)setError('Altbestand konnte nicht geladen werden.');});return()=>{active=false;};},[opened]);
  useEffect(()=>{if(!selected)return;let active=true;setDetail(null);fetch(`/api/staff/legacy?sourceId=${encodeURIComponent(selected.sourceId)}&kind=${encodeURIComponent(kind)}&page=${page}`).then(r=>r.json() as Promise<Detail>).then((v)=>{if(active)setDetail(v);}).catch(()=>{if(active)setError('Einträge konnten nicht geladen werden.');});return()=>{active=false;};},[selected,kind,page]);
  return <details className="settings-disclosure" style={{marginTop:20}} onToggle={event=>setOpened(event.currentTarget.open)}><summary>Fahrlehrer-Altbestand · Stunden und Tätigkeiten</summary>
    <div className="core-card" style={{padding:20,marginTop:12}}>
    {error&&<p role="alert">{error}</p>}
    {!selected?staff.map(person=><button key={person.sourceId} className="secondary-button" style={{display:'block',margin:'8px 0',textAlign:'left'}} onClick={()=>{setSelected(person);setKind('Fahrstunden');setPage(0);}}>{person.name}{person.active?' · aktiv':' · ehemalig'} · {groups.map(([key,label])=>`${label}: ${person.counts[key]?.count||0} (${hours(person.counts[key]?.minutes||0)})`).join(' · ')}</button>):<>
      <button className="secondary-button" onClick={()=>{setSelected(null);setDetail(null);}}>Alle Fahrlehrer</button><h3>{selected.name}</h3>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{groups.map(([key,label])=><button key={key} className="secondary-button" disabled={kind===key} onClick={()=>{setKind(key);setPage(0);}}>{label} · {selected.counts[key]?.count||0}</button>)}</div>
      <p>{detail?`${detail.total} Einträge · ${hours(detail.minutes)} insgesamt`:'Einträge werden geladen …'}</p>
      {detail?.entries.map((entry,index)=><p key={`${page}-${index}`} style={{borderBottom:'1px solid #ddd',padding:'6px 0'}}>{String(entry.Datum||'')} · {String(entry.Art||entry.Bezeichnung||entry.Thema||kind)} · {Number(entry.DauerInMinuten)||0} Min.{entry.Klasse?` · Klasse ${entry.Klasse}`:''}{entry.IsVerguetet===false?' · nicht vergütet':''}{entry.IsNachweispflichtig===true?' · nachweispflichtig':''}</p>)}
      {detail&&detail.total>100&&<div style={{display:'flex',gap:8}}><button className="secondary-button" disabled={page===0} onClick={()=>setPage(page-1)}>Zurück</button><span>Seite {page+1} von {Math.ceil(detail.total/100)}</span><button className="secondary-button" disabled={(page+1)*100>=detail.total} onClick={()=>setPage(page+1)}>Weiter</button></div>}
    </>}
    </div></details>;
}
