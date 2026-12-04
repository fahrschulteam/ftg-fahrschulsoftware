"use client";
import {useRef,useState} from 'react';
import {Mail,Send,Paperclip,X} from 'lucide-react';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {prepareStudentEmail,submitStudentEmail} from '@/lib/student-email';
import {attachmentLimit,validateEmailAttachments,type EmailAttachment} from '@/lib/email-attachments';
type Recipient={id:string;firstName:string;lastName:string;email?:string};
export default function StudentEmailDialog({student,onClose}:{student:Recipient;onClose:()=>void}){
 const [recipient,setRecipient]=useState(student.email||''),[subject,setSubject]=useState(''),[body,setBody]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[attempted,setAttempted]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<{kind:string;text:string}|null>(null);
 const [attachments,setAttachments]=useState<EmailAttachment[]>([]),[reading,setReading]=useState(false);
 const sending=useRef(false);
 async function addFiles(files:File[]){
  setReading(true);setError('');setConfirmed(false);
  try{
   if(files.length+attachments.length>5||files.reduce((n,f)=>n+f.size,0)+attachments.reduce((n,f)=>n+atob(f.content).length,0)>attachmentLimit)throw Error('Maximal 5 Anhänge mit zusammen 5 MB auswählen.');
   const added=await Promise.all(files.map(file=>new Promise<EmailAttachment>((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('Datei konnte nicht gelesen werden.'));reader.onload=()=>resolve({name:file.name,content:String(reader.result).split(',')[1]||''});reader.readAsDataURL(file);})));setAttachments(validateEmailAttachments([...attachments,...added]));
  }catch(error){setError((error as Error).message);}finally{setReading(false);}
 }

 async function send(){
  if(sending.current||attempted||reading)return;
  let payload;try{payload=prepareStudentEmail({studentId:student.id,recipient,subject,body,confirmed,attachments});}catch(e){setError((e as Error).message);return;}
  sending.current=true;setBusy(true);setAttempted(true);setError('');setResult(null);
  try{const next=await submitStudentEmail(payload);setResult(next);if(next.kind==='rejected')setAttempted(false);}finally{sending.current=false;setBusy(false);}
 }
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}><DialogContent className="student-email-dialog" showCloseButton={!busy}>
  <DialogHeader><DialogTitle><Mail size={19}/>E-Mail an {student.firstName} {student.lastName}</DialogTitle><DialogDescription className="sr-only">Nachricht vorbereiten. Ein Versand erfolgt erst nach Prüfung und Klick auf E-Mail senden.</DialogDescription></DialogHeader>
  <form onSubmit={e=>{e.preventDefault();void send();}}>
   <div className="student-email-fields"><label className="field-label">E-Mail-Adresse<input className="form-control" type="email" autoComplete="off" maxLength={240} required disabled={busy||attempted} value={recipient} onChange={e=>{setRecipient(e.target.value);setConfirmed(false)}}/></label>
   <label className="field-label">Betreff<input className="form-control" required maxLength={240} disabled={busy||attempted} value={subject} onChange={e=>{setSubject(e.target.value);setConfirmed(false)}}/></label>
   <label className="field-label">Nachricht<textarea className="form-control" required rows={6} maxLength={8000} disabled={busy||attempted} value={body} onChange={e=>{setBody(e.target.value);setConfirmed(false)}}/></label></div>
   <div className="student-email-attachments"><label className="secondary-button"><Paperclip size={16}/>Dokumente anhängen<input className="sr-only" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.txt,.docx,.xlsx" disabled={busy||attempted||reading} onChange={e=>{void addFiles(Array.from(e.target.files||[]));e.target.value='';}}/></label><small>Bis zu 5 Dateien · zusammen 5 MB</small>{reading&&<span role="status">Dateien werden geprüft …</span>}{attachments.length>0&&<ul>{attachments.map((file,index)=><li key={index}><Paperclip size={14}/><span>{file.name}</span><small>{Math.ceil(atob(file.content).length/1024)} KB</small><button type="button" className="secondary-button" aria-label={file.name+' entfernen'} disabled={busy||attempted||reading} onClick={()=>{setAttachments(a=>a.filter((_,i)=>i!==index));setConfirmed(false);}}><X size={14}/></button></li>)}</ul>}</div>
   {!attempted&&<label className="check-label"><input type="checkbox" required checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>Empfänger, Inhalt und Anhänge geprüft</label>}
   {error&&<p className="core-message core-message-error" role="alert">{error}</p>}
   {result&&<p className={'student-email-status '+(result.kind==='sent'?'is-sent':'is-warning')} role="status">{result.text}</p>}
   <div className="student-email-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>{attempted&&!busy?'Schließen':'Abbrechen'}</button>{!attempted&&<button type="submit" className="primary-button" disabled={busy||reading||!confirmed||!recipient.trim()||!subject.trim()||!body.trim()}><Send size={16}/>E-Mail senden</button>}{busy&&<span role="status">Wird übergeben …</span>}</div>
  </form>
 </DialogContent></Dialog>;
}
