'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Switch } from '@/components/ui/switch';
import type { InvoiceIssuer } from '@/lib/invoice-issuer';

const fields: Array<[keyof InvoiceIssuer, string]> = [
  ['name','Rechnungsaussteller'], ['street','Straße und Hausnummer'], ['city','Postleitzahl und Ort'],
  ['phone','Telefon'], ['email','E-Mail'], ['taxId','Steuernummer oder USt-IdNr.'],
  ['bankName','Kreditinstitut'], ['iban','IBAN'], ['bic','BIC'], ['accountHolder','Kontoinhaber']
];
export default function InvoiceIssuerSettings() {
  const [issuer,setIssuer]=useState<InvoiceIssuer|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{fetch('/api/invoice-issuer',{cache:'no-store'}).then(async r=>{const data=await r.json() as {error?:string;issuer:InvoiceIssuer};if(!r.ok)throw Error(data.error);setIssuer(data.issuer)}).catch(e=>setError(e.message||'Daten konnten nicht geladen werden.'))},[]);
  async function save(event:React.FormEvent){event.preventDefault();if(!issuer)return;setBusy(true);setError('');setNotice('');try{const r=await fetch('/api/invoice-issuer',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(issuer)});const data=await r.json() as {error?:string;issuer:InvoiceIssuer};if(!r.ok)throw Error(data.error);setIssuer(data.issuer);setNotice('Rechnungsangaben gespeichert. Bitte eine PDF-Rechnung kontrollieren.')}catch(e){setError(e instanceof Error?e.message:'Speichern fehlgeschlagen.')}finally{setBusy(false)}}
  return <main className="issuer-settings-page"><div className="issuer-settings-top"><Link href="/?bereich=einstellungen">Zurück zu Einstellungen</Link><div><p className="core-eyebrow">FTG · Rechnungen</p><h1>Rechnungsangaben</h1></div></div><form className="core-card issuer-settings-form" onSubmit={save}>
    <section className="issuer-settings-section is-first">
      <h2>Fahrschule und Zahlung</h2>
      <p>Steuernummer oder USt-IdNr. für Rechnungen über 250 € ergänzen. Die Bankdaten bitte vor dem Speichern mit deinen Unterlagen abgleichen.</p>
      {issuer&&<div className="issuer-settings-grid">{fields.map(([key,label])=><label className="field-label" key={key}>{label}<input className="form-control" value={issuer[key]} onChange={e=>setIssuer({...issuer,[key]:e.target.value})} autoComplete="off" /></label>)}</div>}
    </section>
    {issuer?<>
      <section className="issuer-settings-section">
        <h2>E-Rechnung</h2>
        <p>Gilt für alle neu erstellten Rechnungen.</p>
        <div className="issuer-switch-row">
          <span><strong>E-Rechnung (ZUGFeRD) in jede Rechnungs-PDF einbetten</strong><small>Die PDF sieht für Fahrschüler aus wie bisher. Firmen, Ämter und DATEV können die Rechnungsdaten zusätzlich automatisch einlesen.</small></span>
          <span className="issuer-switch-control"><b className={issuer.eInvoice!=='aus'?'is-on':''}>{issuer.eInvoice!=='aus'?'Ein':'Aus'}</b><Switch checked={issuer.eInvoice!=='aus'} onCheckedChange={value=>setIssuer({...issuer,eInvoice:value?'an':'aus'})} aria-label="E-Rechnung ein- oder ausschalten" /></span>
        </div>
      </section>
      <section className="issuer-settings-section">
        <h2>Hinweise bei Positionen ohne Umsatzsteuer (0 %)</h2>
        <p>Die App wählt je Position automatisch den passenden Hinweis und druckt ihn auf die Rechnung.</p>
        <div className="issuer-settings-grid is-single">{([['passThroughNote','Gebühren und Auslagen (z. B. BF 17, Zusendung Führerschein)'],['taxExemptNote','Ausbildung Klassen C, CE, C1, C1E, T und alle D-Klassen'],['azavNote','AZAV-Maßnahmen (Bildungsgutschein)']] as Array<[keyof InvoiceIssuer,string]>).map(([key,label])=><label className="field-label" key={key}>{label}<input className="form-control" value={issuer[key]} onChange={e=>setIssuer({...issuer,[key]:e.target.value})} autoComplete="off" /></label>)}</div>
      </section>
      <div className="issuer-settings-actions"><button className="primary-button" disabled={busy}>{busy?'Wird gespeichert …':'Angaben speichern'}</button></div>
    </>:<p>Angaben werden geladen …</p>}
    {error&&<p role="alert" className="core-message core-message-error">{error}</p>}
    {notice&&<p role="status" className="core-message">{notice}</p>}
  </form></main>;
}
