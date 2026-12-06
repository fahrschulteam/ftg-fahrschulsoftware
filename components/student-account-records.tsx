"use client";
import SearchableSelect from '@/components/searchable-select';
import {displayName,descriptionName} from "@/lib/display-labels";

import {useEffect,useState} from 'react';
type Bill={id:string;invoiceNo:string;issueDate:string;createdAt:string;dueDate:string;status:string;grossAmountCents:number;paidCents:number;manualPaid:boolean;items:{description:string;quantity:number;unitPriceCents:number;taxRate:number}[]};
type Payment={id:string;invoiceNo:string;bookingDate:string;amountCents:number;purpose:string};
type Event={id:string;eventDate:string;createdAt?:string;kind:string;topic:string;note:string;result:string;durationMinutes?:number;licenseClass?:string};
const money=(v:number)=>(v/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'}),date=(v:string)=>v?new Date(v.slice(0,10)+'T12:00:00').toLocaleDateString('de-DE'):'—';
export default function StudentAccountRecords({studentId,events=[],mode}:{studentId:string;events?:Event[];mode:'invoices'|'history'}){
 const [account,setAccount]=useState<{invoices:Bill[];payments:Payment[]}|null>(null),[error,setError]=useState(''),[filter,setFilter]=useState('alle'),[query,setQuery]=useState('');
 const [sendingId,setSendingId]=useState(''),[notice,setNotice]=useState('');
 const invoicePdf=(id:string)=>`/api/portal/invoices/${encodeURIComponent(id)}/pdf?preview=${encodeURIComponent(studentId)}&v=2`;
 async function resend(bill:Bill){
  setNotice('');setSendingId(bill.id);
  try{
   const url=`/api/invoices/${encodeURIComponent(bill.id)}/send`;
   const preview=await fetch(url);
   const destination=await preview.json() as {recipient?:string;error?:string};
   if(!preview.ok)throw Error(destination.error||'Empfänger konnte nicht ermittelt werden.');
   if(!window.confirm(`Rechnung ${bill.invoiceNo} als PDF erneut per E-Mail an ${destination.recipient} senden?`))return;
   const response=await fetch(url,{method:'POST'});
   const result=await response.json() as {recipient?:string;error?:string};
   if(!response.ok)throw Error(result.error||'Versand fehlgeschlagen.');
   setNotice(`Rechnung ${bill.invoiceNo} wurde als PDF an ${result.recipient} versendet.`);
  }catch(cause){setNotice(cause instanceof Error?cause.message:'Versand fehlgeschlagen.')}finally{setSendingId('')}
 }
 useEffect(()=>{let active=true;fetch('/api/students/'+studentId+'/payments').then(async r=>{if(!r.ok)throw Error('Daten konnten nicht geladen werden.');return r.json() as Promise<NonNullable<typeof account>>}).then(j=>{if(active)setAccount(j)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[studentId]);
 if(error)return <p role="alert">{error}</p>;if(!account)return <p>Daten werden geladen …</p>;
 if(mode==='invoices'&&!account.invoices.length)return <p className="account-empty">Noch keine Rechnungen vorhanden.</p>;
 const entries=[...events.map(e=>({id:'e'+e.id,date:e.eventDate||e.createdAt||'',kind:e.kind,text:[e.licenseClass?(e.licenseClass==='gemeinsam'?'Klassenübergreifend':'Klasse '+e.licenseClass):'',descriptionName(e.topic),e.durationMinutes?e.durationMinutes+' Min.':'',e.result?displayName(e.result):'',e.note].filter(Boolean).join(' · ')})),...account.invoices.map(b=>({id:'i'+b.id,date:b.createdAt||b.issueDate,kind:'Rechnung',text:`${b.invoiceNo} · ${money(b.grossAmountCents)} · ${displayName(b.status)}`})),...account.payments.map(p=>({id:'p'+p.id,date:p.bookingDate||'',kind:'Zahlung',text:[p.invoiceNo,money(p.amountCents),p.purpose].filter(Boolean).join(' · ')}))].sort((a,b)=>b.date.localeCompare(a.date));
 const shown=entries.filter(e=>(filter==='alle'||e.kind===filter)&&(e.text+' '+displayName(e.kind)).toLocaleLowerCase('de-DE').includes(query.toLocaleLowerCase('de-DE')));
 return <section className={`detail-card class-training-table ${mode==='history'?'chronology-card':'student-invoice-card'}`}>{mode==='history'&&<div className="training-toolbar"><h2>Chronologie</h2></div>}{mode==='history'?<><div className="form-grid"><label className="field-label">Art<SearchableSelect className="form-control" value={filter} onChange={e=>setFilter(e.target.value)}><option value="alle">Alle</option>{[...new Set(entries.map(e=>e.kind))].map(k=><option key={k} value={k}>{displayName(k)}</option>)}</SearchableSelect></label><label className="field-label">Suche<input className="form-control" value={query} onChange={e=>setQuery(e.target.value)}/></label></div><div className="record-table-wrap"><table className="record-table"><thead><tr><th>Datum</th><th>Art</th><th>Zusammenfassung</th></tr></thead><tbody>{shown.map(e=><tr key={e.id}><td>{date(e.date)}</td><td>{displayName(e.kind)}</td><td>{e.text||'—'}</td></tr>)}{!shown.length&&<tr><td colSpan={3}>Keine passenden Einträge.</td></tr>}</tbody></table></div></>:<><div className="record-table-wrap"><table className="record-table"><thead><tr>{['Rechnungsdatum','Rechnung','Betrag','Bezahlt','Offen','Fälligkeit','Status','Aktionen'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{account.invoices.map(b=><tr key={b.id}><td>{date(b.issueDate)}</td><td>{b.invoiceNo}</td><td>{money(b.grossAmountCents)}</td><td>{money(b.paidCents)}{b.manualPaid&&<small>Manuell als bezahlt markiert</small>}</td><td>{['entwurf','storniert'].includes(b.status)?'Nicht gebucht':money(b.grossAmountCents-b.paidCents)}</td><td>{date(b.dueDate)}</td><td><span className={`invoice-state invoice-state-${b.status}`}>{displayName(b.status)}</span></td><td><div className="student-invoice-actions">{b.status==='entwurf'?<a className="secondary-button" href={invoicePdf(b.id)} target="_blank" rel="noopener noreferrer" title="Entwurf als PDF ansehen (mit Hinweis „Entwurf“)">Entwurf ansehen</a>:<><a className="secondary-button" href={invoicePdf(b.id)} target="_blank" rel="noopener noreferrer" title="PDF öffnen, ansehen oder drucken">PDF / Drucken</a><button className="secondary-button" type="button" disabled={!!sendingId||b.status==='storniert'} onClick={()=>void resend(b)}>{sendingId===b.id?'Sende …':'Erneut senden'}</button></>}</div></td></tr>)}{!account.invoices.length&&<tr><td colSpan={8}>Noch keine Rechnungen vorhanden.</td></tr>}</tbody></table></div>{notice&&<p className="record-note" role="status">{notice}</p>}</>}</section>
}
