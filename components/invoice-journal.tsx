"use client";
import SearchableSelect from '@/components/searchable-select';
import { useState } from "react";
import "./invoice-journal.css";

type Invoice = { pdfExport?: {status:string;package_no:string;created_at:string;confirmed_at:string} | null; id: string; invoiceNo: string; studentId: string; recipient: string; issueDate: string; createdAt: string; dueDate: string; grossAmountCents: number; paidCents?: number; openCents?: number; status: string; datevStatus: string };
type Student = { id: string; firstName: string; lastName: string; studentNo: string };
const money = (value: number) => (value / 100).toLocaleString("de-DE", {style:"currency",currency:"EUR"});
export function paymentLabel(invoice: Invoice) {
  if (invoice.status === "entwurf") return "Entwurf";
  if (invoice.status === "storniert") return "Storniert";
  if (invoice.status === "bezahlt") return "Bezahlt";
  const paid = invoice.paidCents ?? 0;
  const open = invoice.openCents ?? Math.max(0, invoice.grossAmountCents - paid);
  return open === 0 ? "Bezahlt" : paid > 0 || invoice.status === "teilbezahlt" ? "Teilweise bezahlt" : "Offen";
}
export function transferLabel(status: string, pdfStatus?:string) {
  if(pdfStatus==='confirmed') return 'DATEV-Übernahme bestätigt';
  if(pdfStatus==='exported') return 'PDF exportiert';
  return status === "übertragen" ? "Übertragen" : ["fehler", "fehlgeschlagen"].includes(status) ? "Fehler" : "Noch nicht exportiert";
}
export default function InvoiceJournal<T extends Invoice>({invoices,students,onOpen}: {invoices:T[];students:Student[];onOpen:(invoice:T)=>void}) {
  const [search,setSearch]=useState("");
  const [payment,setPayment]=useState("");
  const [transfer,setTransfer]=useState("");
  const [from,setFrom]=useState("");
  const [to,setTo]=useState("");
  const [sort,setSort]=useState({key:"date",direction:-1});
  const person=(i:Invoice)=>students.find(s=>s.id===i.studentId);
  const recipient=(i:Invoice)=>i.recipient || [person(i)?.firstName,person(i)?.lastName].filter(Boolean).join(" ") || "Unbekannt";
  const date=(i:Invoice)=>i.issueDate || i.createdAt.slice(0,10);
  const rows=invoices.filter(i=>(!payment||paymentLabel(i)===payment)&&(!transfer||transferLabel(i.datevStatus,i.pdfExport?.status)===transfer)&&(!from||date(i)>=from)&&(!to||date(i)<=to)&&(!search||[i.invoiceNo,recipient(i),person(i)?.studentNo].join(" ").toLocaleLowerCase("de").includes(search.toLocaleLowerCase("de")))).sort((a,b)=>{
    const value=(i:Invoice):string|number=>sort.key==="number"?i.invoiceNo:sort.key==="recipient"?recipient(i):sort.key==="amount"?i.grossAmountCents:sort.key==="payment"?paymentLabel(i):sort.key==="transfer"?transferLabel(i.datevStatus,i.pdfExport?.status):date(i);
    const x=value(a),y=value(b);return (typeof x==="number"&&typeof y==="number"?x-y:String(x).localeCompare(String(y),"de",{numeric:true}))*sort.direction;
  });
  const heading=(key:string,label:string)=><th scope="col" aria-sort={sort.key===key?(sort.direction===1?"ascending":"descending"):"none"}><button type="button" onClick={()=>setSort({key,direction:sort.key===key?-sort.direction:1})}>{label} <span aria-hidden="true">{sort.key===key?(sort.direction===1?"↑":"↓"):"↕"}</span></button></th>;
  return <section className="core-card invoice-journal">
    <div className="invoice-journal-filters">
      <label>Suche<input type="search" placeholder="Rechnung, Empfänger, Schülernummer" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <label>Zahlungsstatus<SearchableSelect value={payment} onChange={e=>setPayment(e.target.value)}><option value="">Alle</option>{["Offen","Teilweise bezahlt","Bezahlt","Entwurf","Storniert"].map(s=><option key={s}>{s}</option>)}</SearchableSelect></label>
      <label>DATEV-Übergabe<SearchableSelect value={transfer} onChange={e=>setTransfer(e.target.value)}><option value="">Alle</option>{["Noch nicht exportiert","PDF exportiert","DATEV-Übernahme bestätigt","Übertragen","Fehler"].map(s=><option key={s}>{s}</option>)}</SearchableSelect></label>
      <label>Rechnungsdatum von<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
      <label>bis<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
      <button type="button" className="secondary-button" onClick={()=>{setSearch("");setPayment("");setTransfer("");setFrom("");setTo("");}}>Zurücksetzen</button>
    </div>
    <p className="invoice-journal-count" aria-live="polite">{rows.length} von {invoices.length} Rechnungen</p>
    <div className="invoice-journal-scroll"><table><thead><tr>{heading("number","Rechnung")}{heading("date","Datum")}{heading("recipient","Empfänger")}{heading("amount","Betrag")}{heading("payment","Zahlungsstatus")}{heading("transfer","DATEV-Übergabe")}</tr></thead><tbody>{rows.map(i=><tr key={i.id}>
      <td><button type="button" className="invoice-journal-open" onClick={()=>onOpen(i)}>{i.invoiceNo}</button></td>
      <td>{new Date(date(i)+"T12:00:00").toLocaleDateString("de-DE")}<small>Fällig: {i.dueDate?new Date(i.dueDate+"T12:00:00").toLocaleDateString("de-DE"):"—"}</small></td>
      <td><strong>{recipient(i)}</strong><small>{person(i)?.studentNo}</small></td>
      <td className="invoice-journal-amount"><strong>{money(i.grossAmountCents)}</strong>{!["entwurf","storniert"].includes(i.status)&&<small>Rest: {money(i.openCents??Math.max(0,i.grossAmountCents-(i.paidCents??(i.status==="bezahlt"?i.grossAmountCents:0))))}</small>}</td>
      <td><span className={`invoice-journal-badge ${paymentLabel(i)==="Bezahlt"?"is-paid":paymentLabel(i)==="Offen"?"is-open":"is-neutral"}`}>{paymentLabel(i)}</span></td>
      <td><span className={`invoice-journal-badge ${transferLabel(i.datevStatus,i.pdfExport?.status)==="Übertragen"?"is-paid":transferLabel(i.datevStatus,i.pdfExport?.status)==="Fehler"?"is-error":"is-neutral"}`}>{transferLabel(i.datevStatus,i.pdfExport?.status)}</span>{i.pdfExport&&<small title={i.pdfExport.package_no}>Paket: {i.pdfExport.package_no.slice(0,24)}…<br/>{i.pdfExport.status==='confirmed'?'Bestätigt: ':'Exportiert: '}{new Date(i.pdfExport.status==='confirmed'?i.pdfExport.confirmed_at:i.pdfExport.created_at).toLocaleString('de-DE')}</small>}{i.datevStatus==="vorbereitet"&&<small>Paket vorbereitet</small>}</td>
    </tr>)}</tbody></table></div>
    {!rows.length&&<p className="invoice-journal-count">Keine Rechnungen für diese Auswahl.</p>}

  </section>;
}
