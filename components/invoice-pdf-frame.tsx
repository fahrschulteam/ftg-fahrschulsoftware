'use client';
// Zeigt die Rechnung genau so, wie sie als PDF beim Schüler ankommt (Original statt Nachbau).
import {useEffect,useState} from 'react';
import {Download,Mail,Printer} from 'lucide-react';

export default function InvoicePdfFrame({invoiceId,studentId,invoiceNo,draft,version}:{invoiceId:string;studentId:string;invoiceNo:string;draft:boolean;version:string}){
  const url=`/api/portal/invoices/${encodeURIComponent(invoiceId)}/pdf?preview=${encodeURIComponent(studentId)}&v=${encodeURIComponent(version)}`;
  const [pdf,setPdf]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[sending,setSending]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();let objectUrl='';setPdf('');setError('');
    void (async()=>{try{
      const r=await fetch(url,{signal:controller.signal,cache:'no-store'});
      if(!r.ok){const j=await r.json().catch(()=>null) as {error?:string}|null;throw Error(j?.error||'Die Rechnung konnte gerade nicht geöffnet werden.');}
      objectUrl=URL.createObjectURL(await r.blob());if(!controller.signal.aborted)setPdf(objectUrl);
    }catch(e){if(!controller.signal.aborted)setError((e as Error).message)}})();
    return()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl)};
  },[url]);
  function print(){const frame=document.querySelector<HTMLIFrameElement>('.invoice-pdf-frame iframe');try{frame?.contentWindow?.focus();frame?.contentWindow?.print();}catch{window.open(pdf||url,'_blank','noopener');}}
  async function send(){
    setNotice('');setSending(true);
    try{const api=`/api/invoices/${encodeURIComponent(invoiceId)}/send`;const p=await fetch(api);const d=await p.json() as {recipient?:string;error?:string};
      if(!p.ok)throw Error(d.error||'Empfänger konnte nicht ermittelt werden.');
      if(!window.confirm(`Rechnung ${invoiceNo} als PDF per E-Mail an ${d.recipient} senden?`))return;
      const r=await fetch(api,{method:'POST'});const j=await r.json() as {recipient?:string;error?:string};if(!r.ok)throw Error(j.error||'Versand fehlgeschlagen.');
      setNotice(`Rechnung ${invoiceNo} wurde an ${j.recipient||d.recipient} gesendet.`);
    }catch(e){setNotice((e as Error).message)}finally{setSending(false)}
  }
  return <div className="invoice-pdf-frame">
    <div className="invoice-pdf-actions">
      <button type="button" className="secondary-button" disabled={!pdf} onClick={print}><Printer size={16}/> Drucken</button>
      <a className="secondary-button" href={pdf||url} download={`${draft?'Entwurf':'Rechnung'}-${invoiceNo}.pdf`}><Download size={16}/> Herunterladen</a>
      {!draft&&<button type="button" className="secondary-button" disabled={sending} onClick={()=>void send()}><Mail size={16}/> {sending?'Sende …':'Per E-Mail senden'}</button>}
    </div>
    {notice&&<p className="core-message" role="status">{notice}</p>}
    {error?<p className="core-message core-message-error" role="alert">{error}</p>:pdf?<iframe src={pdf+'#view=FitH'} title={`Rechnung ${invoiceNo}`}/>:<p className="invoice-pdf-loading">Rechnung wird geladen …</p>}
  </div>;
}
