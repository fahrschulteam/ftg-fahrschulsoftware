"use client";
import {useEffect,useState} from 'react';
import './exam-bookings.css';
import { ClipboardList, RefreshCw, Search, Trash2, UserPlus } from 'lucide-react';
type Slot={id:string;licenseClass:string;startTime:string;durationMinutes:number;instructor?:string;mine?:boolean};
type Plan={id:string;examType:string;title:string;examDate:string;startTime:string;location:string;capacity:number;occupied:number;capacityMinutes:number;usedMinutes:number;published?:number;slots?:Slot[];mine?:number};
type Candidate={id:string;planId:string;slotId?:string|null;studentName:string;position:number;startTime:string;durationMinutes:number;instructor:string;vehicle:string;ownInstructor:number;examResult:string};
type Found={id:string;firstName:string;lastName:string;studentNo:string;licenseClass:string;branch:string;examOrderReceived:boolean};
const day=(v:string)=>new Date(v+'T12:00:00').toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'});
const result=(v:string)=>v==='bestanden'?'Bestanden':v==='nicht_bestanden'?'Nicht bestanden':'Ausstehend';

export default function DriverExamBookings({api}:{api:(path:string,init?:RequestInit)=>Promise<Response>}){
 const [plans,setPlans]=useState<Plan[]>([]),[candidates,setCandidates]=useState<Candidate[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(true);
 const [tab,setTab]=useState<'theorie'|'praxis'>('theorie'),[dayId,setDayId]=useState('');
 async function load(){setBusy(true);try{const r=await api('/api/exam-plans');const j=await r.json() as {plans:Plan[];candidates:Candidate[];error?:string};if(!r.ok)throw Error(j.error||'Prüflisten nicht verfügbar.');setPlans(j.plans);setCandidates(j.candidates);setError('');}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 useEffect(()=>{void load();const timer=setInterval(()=>{if(document.visibilityState==='visible')void load()},30000);const visible=()=>{if(document.visibilityState==='visible')void load()};document.addEventListener('visibilitychange',visible);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visible)}},[]);
 const theory=plans.filter(p=>p.examType==='theoretisch'),practical=plans.filter(p=>p.examType!=='theoretisch');
 return <section className="driver-exams">
  <header className="driver-exam-tabs"><div className="driver-exam-switch" role="tablist"><button type="button" role="tab" aria-selected={tab==='theorie'} className={`driver-exam-tab${tab==='theorie'?' active':''}`} onClick={()=>setTab('theorie')}>Theorie</button><button type="button" role="tab" aria-selected={tab==='praxis'} className={`driver-exam-tab${tab==='praxis'?' active':''}`} onClick={()=>setTab('praxis')}>Praxis</button></div><button type="button" className="driver-exam-refresh" aria-label="Prüflisten aktualisieren" title="Aktualisieren" disabled={busy} onClick={()=>void load()}><RefreshCw size={19} aria-hidden="true"/></button></header>
  {busy && !plans.length && <p className="driver-exam-empty" role="status">Prüflisten werden geladen …</p>}{error&&<p role="alert" className="core-message core-message-error">{error}</p>}
  {tab==='theorie'&&<>
   <span className="driver-exam-readonly">Schüler können eingetragen werden, sobald der Prüfauftrag vom Landkreis da ist.</span>
   {theory.map(plan=><TheoryCard key={plan.id} plan={plan} candidates={candidates.filter(c=>c.planId===plan.id)} api={api} reload={load}/>)}
   {!theory.length&&!busy&&!error&&<div className="driver-exam-empty"><ClipboardList size={26} aria-hidden="true"/><strong>Keine Theorieprüfungen</strong><span>Vom Büro angelegte Termine erscheinen hier.</span></div>}
  </>}
  {tab==='praxis'&&<>
   <span className="driver-exam-readonly">Auf deinen Plätzen („Mein Termin“) kannst du deinen Fahrschüler selbst eintragen – sobald der Prüfauftrag da ist.</span>
   {practical.length>0&&<nav className="driver-exam-days" aria-label="Prüfungstage">{practical.map(plan=>{const total=(plan.slots?.length||0)||candidates.filter(c=>c.planId===plan.id).length;const active=(dayId||practical.find(p=>p.mine)?.id||practical[0].id)===plan.id;return <button type="button" key={plan.id} className={`${active?'active':''}${plan.mine?' mine':''}`} aria-pressed={active} onClick={()=>setDayId(plan.id)}><span className="driver-exam-day-date">{day(plan.examDate)}</span><span className="driver-exam-day-meta">{total} Plätze · {plan.location||'Prüfort offen'}</span>{plan.mine?<em>Du prüfst{plan.mine>1?` (${plan.mine})`:''}</em>:<i>–</i>}</button>;})}</nav>}
   {(()=>{const sel=practical.find(p=>p.id===(dayId||practical.find(x=>x.mine)?.id||practical[0]?.id));return sel?<PracticalCard plan={sel} candidates={candidates.filter(c=>c.planId===sel.id)} api={api} reload={load}/>:null;})()}
   {!practical.length&&!busy&&!error&&<div className="driver-exam-empty"><ClipboardList size={26} aria-hidden="true"/><strong>Noch keine Prüflisten</strong><span>Vom Büro angelegte Prüfungstage erscheinen hier.</span></div>}
  </>}
 </section>;
}

function TheoryCard({plan,candidates,api,reload}:{plan:Plan;candidates:Candidate[];api:(path:string,init?:RequestInit)=>Promise<Response>;reload:()=>Promise<void>}){
 const free=Math.max(0,plan.capacity-plan.occupied);
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[found,setFound]=useState<Found[]>([]),[message,setMessage]=useState(''),[saving,setSaving]=useState('');
 useEffect(()=>{if(!open||query.trim().length<2){setFound([]);return;}const t=setTimeout(async()=>{try{const r=await api(`/api/mobile/theory-exam-students?query=${encodeURIComponent(query.trim())}`);const j=await r.json() as {students?:Found[]};setFound(j.students||[]);}catch{setFound([])}},300);return()=>clearTimeout(t)},[open,query]);
 async function book(s:Found){setSaving(s.id);setMessage('');try{const r=await api('/api/mobile/theory-exam-booking',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({planId:plan.id,studentId:s.id})});const j=await r.json() as {error?:string};if(!r.ok)throw Error(j.error||'Eintragen nicht möglich.');setMessage(`${s.firstName} ${s.lastName} ist eingetragen.`);setQuery('');setOpen(false);await reload();}catch(e){setMessage((e as Error).message)}finally{setSaving('')}}
 async function remove(c:Candidate){if(!confirm(`${c.studentName} wieder austragen?`))return;setSaving(c.id);setMessage('');try{const r=await api('/api/mobile/theory-exam-booking',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({planId:plan.id,candidateId:c.id})});const j=await r.json() as {error?:string};if(!r.ok)throw Error(j.error||'Austragen nicht möglich.');await reload();}catch(e){setMessage((e as Error).message)}finally{setSaving('')}}
 return <article className="driver-exam-card">
  <header><div><h2>{day(plan.examDate)}{plan.startTime?` · ${plan.startTime} Uhr`:''}</h2><span>{plan.title} · {plan.location||'Prüfort offen'}</span></div><strong className={free?'driver-exam-free':'driver-exam-full'}>{free} von {plan.capacity} frei</strong></header>
  <div className="driver-exam-capacity" aria-label="Prüfungsplätze"><span><b>{plan.capacity}</b> Plätze</span><span><b>{plan.occupied}</b> belegt</span><span className={free?'ok':'full'}><b>{free}</b> frei</span>{!plan.published&&<em>noch nicht endgültig freigegeben</em>}</div>
  {candidates.length>0&&<div className="driver-exam-list">{candidates.map(c=><article key={c.id} className="own"><div><b>{c.studentName||'Schüler'}</b><span>{result(c.examResult)}{c.instructor?` · eingetragen von ${c.instructor}`:''}</span></div><button type="button" className="driver-exam-remove" aria-label={`${c.studentName} austragen`} title="Austragen" disabled={!!saving} onClick={()=>void remove(c)}><Trash2 size={18}/></button></article>)}</div>}
  <div className="driver-exam-book">
   {!open?<button type="button" className="primary-button" disabled={!free} onClick={()=>setOpen(true)}><UserPlus size={18}/> {free?'Schüler eintragen':'Ausgebucht'}</button>:<>
    <label><span><Search size={16}/> Schüler suchen (Name oder Nummer)</span><input autoFocus className="form-control" value={query} onChange={e=>setQuery(e.target.value)} placeholder="mind. 2 Buchstaben"/></label>
    <button type="button" className="secondary-button" onClick={()=>{setOpen(false);setQuery('')}}>Abbrechen</button>
    <div className="driver-exam-results">{found.map(s=><button type="button" key={s.id} disabled={!s.examOrderReceived||!!saving} onClick={()=>void book(s)}><b>{s.lastName}, {s.firstName}</b><span>{s.studentNo} · Klasse {s.licenseClass} · {s.branch}</span><em className={s.examOrderReceived?'ok':'missing'}>{s.examOrderReceived?'Prüfauftrag da – antippen zum Eintragen':'Prüfauftrag fehlt noch'}</em></button>)}{query.trim().length>=2&&!found.length&&<p>Keine Treffer.</p>}</div>
   </>}
  </div>
  {message&&<p className="core-message" role="status">{message}</p>}
 </article>;
}

function PracticalCard({plan,candidates,api,reload}:{plan:Plan;candidates:Candidate[];api:(path:string,init?:RequestInit)=>Promise<Response>;reload:()=>Promise<void>}){
 // Alle Prüfungsplätze zeigen – auch freie – mit dem vorgesehenen Fahrlehrer. Eigene freie Plätze: Fahrschüler eintragen.
 const slots=plan.slots||[];const bySlot=new Map(candidates.filter(c=>c.slotId).map(c=>[c.slotId as string,c]));
 const rows=[...slots.map(s=>({key:s.id,slotId:s.id,time:bySlot.get(s.id)?.startTime||s.startTime,duration:bySlot.get(s.id)?.durationMinutes||s.durationMinutes,cls:s.licenseClass.replace('_aufstieg',''),instructor:bySlot.get(s.id)?.instructor||s.instructor||'',c:bySlot.get(s.id),slotMine:!!s.mine})),
  ...candidates.filter(c=>!c.slotId||!slots.some(s=>s.id===c.slotId)).map(c=>({key:c.id,slotId:'',time:c.startTime,duration:c.durationMinutes,cls:'',instructor:c.instructor,c,slotMine:false}))].sort((a,b)=>(a.time||'').localeCompare(b.time||''));
 const booked=rows.filter(r=>r.c).length;
 const [openSlot,setOpenSlot]=useState(''),[query,setQuery]=useState(''),[found,setFound]=useState<Found[]>([]),[message,setMessage]=useState(''),[saving,setSaving]=useState('');
 useEffect(()=>{if(!openSlot||query.trim().length<2){setFound([]);return;}const t=setTimeout(async()=>{try{const r=await api(`/api/mobile/theory-exam-students?query=${encodeURIComponent(query.trim())}`);const j=await r.json() as {students?:Found[]};setFound(j.students||[]);}catch{setFound([])}},300);return()=>clearTimeout(t)},[openSlot,query]);
 async function book(slotId:string,s:Found){setSaving(s.id);setMessage('');try{const r=await api('/api/mobile/practical-exam-booking',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({planId:plan.id,slotId,studentId:s.id})});const j=await r.json() as {error?:string};if(!r.ok)throw Error(j.error||'Eintragen nicht möglich.');setMessage(`${s.firstName} ${s.lastName} ist eingetragen.`);setOpenSlot('');setQuery('');await reload();}catch(e){setMessage((e as Error).message)}finally{setSaving('')}}
 async function remove(c:Candidate){if(!confirm(`${c.studentName||'Fahrschüler'} wieder austragen?`))return;setSaving(c.id);setMessage('');try{const r=await api('/api/mobile/practical-exam-booking',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({planId:plan.id,candidateId:c.id})});const j=await r.json() as {error?:string};if(!r.ok)throw Error(j.error||'Austragen nicht möglich.');await reload();}catch(e){setMessage((e as Error).message)}finally{setSaving('')}}
 return <article className="driver-exam-card"><header><div><h2>{day(plan.examDate)}</h2><span>{plan.title} · {plan.location||'Prüfort offen'}</span></div><strong>{rows.length} Plätze · {booked} belegt</strong></header>
  {!plan.published&&<p className="driver-exam-draft">Planung noch nicht endgültig freigegeben – Änderungen möglich.</p>}
  <div className="driver-exam-list">{rows.map(r=>{const own=r.c?!!r.c.ownInstructor:r.slotMine;const canBook=!r.c&&r.slotMine&&!!r.slotId;const canRemove=!!r.c&&!!r.c.ownInstructor;return <article key={r.key} className={`${own?'own':''}${openSlot===r.slotId&&canBook?' booking':''}`}><strong>{r.time||'Zeit offen'}</strong><div><b>{r.instructor||'Fahrlehrer noch offen'}</b>{r.c?.studentName?<span>{r.c.studentName}</span>:<span>{r.c?'Fahrschüler eingetragen':'Platz frei'}</span>}<span>{r.cls?`Klasse ${r.cls} · `:''}{r.duration} Min.</span>{r.c&&<span>{result(r.c.examResult)}</span>}
   {canBook&&openSlot!==r.slotId&&<button type="button" className="primary-button driver-exam-slot-book" disabled={!!saving} onClick={()=>{setOpenSlot(r.slotId);setQuery('');setMessage('')}}><UserPlus size={17}/> Fahrschüler eintragen</button>}
   {canBook&&openSlot===r.slotId&&<div className="driver-exam-book"><label><span><Search size={16}/> Fahrschüler suchen (Name oder Nummer)</span><input autoFocus className="form-control" value={query} onChange={e=>setQuery(e.target.value)} placeholder="mind. 2 Buchstaben"/></label><button type="button" className="secondary-button" onClick={()=>{setOpenSlot('');setQuery('')}}>Abbrechen</button>
    <div className="driver-exam-results">{found.map(s=>{const fits=!r.cls||s.licenseClass.split(/[,\s]+/).some(k=>k===r.cls||k.startsWith(r.cls));return <button type="button" key={s.id} disabled={!s.examOrderReceived||!!saving} onClick={()=>void book(r.slotId,s)}><b>{s.lastName}, {s.firstName}</b><span>{s.studentNo} · Klasse {s.licenseClass} · {s.branch}</span><em className={s.examOrderReceived?'ok':'missing'}>{s.examOrderReceived?(fits?'Prüfauftrag da – antippen zum Eintragen':`Prüfauftrag da – Klasse passt evtl. nicht zu ${r.cls}`):'Prüfauftrag fehlt noch'}</em></button>;})}{query.trim().length>=2&&!found.length&&<p>Keine Treffer.</p>}</div></div>}
  </div>{own&&<strong>Mein Termin</strong>}{canRemove&&!saving&&<button type="button" className="driver-exam-remove" aria-label="Austragen" title="Austragen" onClick={()=>void remove(r.c!)}><Trash2 size={18}/></button>}</article>;})}</div>
  {message&&<p className="core-message" role="status">{message}</p>}
 </article>;
}
