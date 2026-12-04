"use client";
import {currentBillingServices} from '@/lib/legacy-transition';
import {contractStart} from '@/lib/price-change';
import {displayName,descriptionName} from "@/lib/display-labels";

import {useEffect,useState} from 'react';
import {classBalances,classProgress,eventClass,studentClasses,type ClassEvent,type ClassService} from '@/lib/class-training';
type Student={id:string;birthDate:string;phone:string;email:string;branch:string;licenseClass:string;status:string;data:Record<string,unknown>;assignedInstructorIds?:string[]};
type Bill={id:string;status:string;grossAmountCents:number;paidCents:number;dueDate?:string};
type Appointment={id:string;studentId:string;appointmentDate:string;startTime:string;endTime:string;licenseClass:string;type:string;instructor:string;status:string};
const money=(n:number)=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const value=(v:unknown)=>typeof v==='string'&&v.trim()?v:'Nicht hinterlegt';
const date=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}/.test(v)?new Date(v.slice(0,10)+'T12:00:00').toLocaleDateString('de-DE'):value(v);
const label=(v:unknown)=>displayName(value(v));
export default function StudentRecordAccount({student,events,services}:{student:Student;events:ClassEvent[];services:ClassService[]}){
 const [freeCredit,setFreeCredit]=useState(0);
 const [baseFees,setBaseFees]=useState<Record<string,number>>({});
 const [bills,setBills]=useState<Bill[]|null>(null),[accountError,setAccountError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{let alive=true;setBills(null);setAccountError('');fetch('/api/students/'+student.id+'/payments').then(async r=>{const j=await r.json() as {baseFees:Record<string,number>;invoices:Bill[];unallocatedCreditCents:number;error?:string};if(!r.ok||!Array.isArray(j.invoices))throw Error(j.error||'Salden konnten nicht geladen werden.');if(alive){setBills(j.invoices);setBaseFees(j.baseFees||{});setFreeCredit(j.unallocatedCreditCents||0)}}).catch(e=>{if(alive)setAccountError(e.message)});return()=>{alive=false}},[student.id,services,retry]);
 const currentServices=currentBillingServices(student.data,services);
 const classes=studentClasses(student),d=student.data,balances=bills?classBalances(student,events,currentServices,bills,freeCredit,baseFees):[];
 const debit=balances.reduce((n,b)=>n+b.debit,0),credit=balances.reduce((n,b)=>n+b.credit,0);

 return ( <section className="detail-card dashboard-account"><h3>Salden nach Fahrerlaubnisklasse</h3>{accountError?<div role="alert">{accountError} <button className="secondary-button" onClick={()=>setRetry(n=>n+1)}>Erneut laden</button></div>:bills===null?<p>Salden werden geladen …</p>:<><div className="dashboard-money"><div><span>Saldo neuer Vorgänge</span><strong className={debit-credit>0?'dashboard-debt':'dashboard-credit'}>{money(debit-credit)}</strong><small>{debit-credit<0?'Guthaben':'Rechnungen und offene Leistungen abzüglich Zahlungen'}</small></div><div><span>Soll</span><strong>{money(debit)}</strong><small>Rechnungen und noch nicht abgerechnete Leistungen</small></div><div><span>Haben</span><strong>{money(credit)}</strong><small>Zahlungen inklusive Kundenguthaben</small></div></div><div className="record-table-wrap"><table className="record-table dashboard-balances"><thead><tr><th>Klasse / Zuordnung</th><th>Soll</th><th>Haben</th><th>Saldo</th></tr></thead><tbody>{balances.map(b=><tr key={b.class}><th>{b.class}</th><td>{money(b.debit)}</td><td>{money(b.credit)}</td><td className={b.debit-b.credit>0?'class-open':'class-done'}>{money(b.debit-b.credit)}</td></tr>)}</tbody></table></div><p className="dashboard-note">Nicht verrechnetes Kundenguthaben: <strong>{money(freeCredit)}</strong></p></>}</section>);
}
