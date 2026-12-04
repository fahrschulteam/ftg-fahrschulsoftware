'use client';

import {useEffect,useState} from 'react';
import {Download,X} from 'lucide-react';
import {Dialog,DialogClose,DialogContent,DialogDescription,DialogTitle,DialogTrigger} from '@/components/ui/dialog';

export default function StudentInvoicePdf({url,invoiceNo}:{url:string;invoiceNo:string}) {
  const [open,setOpen]=useState(false);
  const [pdf,setPdf]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    let objectUrl='';
    setPdf('');setError('');
    void (async()=>{
      try {
        const response=await fetch(url,{signal:controller.signal,cache:'no-store'});
        if(!response.ok){const result=await response.json().catch(()=>null) as {error?:string}|null;throw Error(result?.error||'Die Rechnung konnte gerade nicht geöffnet werden.');}
        if(!response.headers.get('content-type')?.includes('application/pdf'))throw Error('Die Rechnung konnte gerade nicht geöffnet werden.');
        const blob=await response.blob();
        if(controller.signal.aborted)return;
        objectUrl=URL.createObjectURL(blob);setPdf(objectUrl);
      }catch(reason){if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Die Rechnung konnte gerade nicht geöffnet werden.');}
    })();
    return()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[open,url]);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><button type="button" className="student-invoice-pdf" aria-label={`Rechnung ${invoiceNo} als PDF öffnen`}><Download size={16}/>Rechnung als PDF öffnen</button></DialogTrigger>
    <DialogContent className="student-invoice-viewer" showCloseButton={false}>
      <header className="student-invoice-viewer-header">
        <div><DialogTitle>Rechnung {invoiceNo}</DialogTitle><DialogDescription>PDF-Ansicht</DialogDescription></div>
        <DialogClose asChild><button type="button" className="secondary-button student-invoice-close"><X size={20}/>Schließen</button></DialogClose>
      </header>
      <div className="student-invoice-viewer-body">
        {error?<p className="student-invoice-viewer-error" role="alert">{error}</p>:pdf?<iframe src={pdf+'#view=FitH'} title={`Rechnung ${invoiceNo} als PDF`}/>:<p role="status">Rechnung wird geladen …</p>}
      </div>
      <footer className="student-invoice-viewer-footer">
        {pdf&&<a className="secondary-button" href={pdf} download={`Rechnung-${invoiceNo.replace(/[^A-Za-z0-9_-]/g,'_')}.pdf`}><Download size={18}/>PDF speichern</a>}
        <DialogClose asChild><button type="button" className="primary-button"><X size={18}/>Schließen</button></DialogClose>
      </footer>
    </DialogContent>
  </Dialog>;
}
