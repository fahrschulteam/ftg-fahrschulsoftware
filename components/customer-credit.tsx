"use client";
import {useEffect,useState} from 'react';
export default function CustomerCredit({studentId,refreshKey}:{studentId:string;refreshKey:unknown}) {
 const [credit,setCredit]=useState<number|null>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;setCredit(null);setError('');fetch('/api/students/'+studentId+'/payments').then(async r=>{if(!r.ok)throw Error('Guthaben konnte nicht geladen werden.');return r.json() as Promise<{unallocatedCreditCents:number}>}).then(a=>{if(active)setCredit(a.unallocatedCreditCents||0)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[studentId,refreshKey]);
 return <section className="detail-card customer-credit-card"><h2>Kundenguthaben</h2>{error?<p role="alert">{error}</p>:credit===null?<p>Wird geladen …</p>:<><strong>{(credit/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'})}</strong></>}</section>;
}
