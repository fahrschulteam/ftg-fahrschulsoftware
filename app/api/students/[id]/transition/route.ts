import {ensureTransitionDefaults} from '@/lib/transition-defaults';
import { rawDb } from '@/db';
import { auditActor } from '@/lib/audit-log';
import { transitionOf, validDate, type LegacyTransition } from '@/lib/legacy-transition';
export async function GET(_: Request, {params}: {params:Promise<{id:string}>}) {
 try { const {id}=await params; await ensureTransitionDefaults(id); const row=await rawDb().prepare('SELECT data FROM students WHERE id=?').bind(id).first<{data:string}>();
 if(!row)return Response.json({error:'Schüler nicht gefunden.'},{status:404}); const data=JSON.parse(row.data||'{}');
 return Response.json({transition:transitionOf(data), imported:Boolean(data.legacySourceId)});
 } catch {return Response.json({error:'Umstellung konnte nicht geladen werden.'},{status:500});}
}
export async function PUT(request:Request,{params}:{params:Promise<{id:string}>}) {
 try {const {id}=await params, body=await request.json() as Record<string,unknown>, db=rawDb();
 const row=await db.prepare('SELECT data FROM students WHERE id=?').bind(id).first<{data:string}>();if(!row)return Response.json({error:'Schüler nicht gefunden.'},{status:404});
 const previous=transitionOf(JSON.parse(row.data||'{}'));
 if(String(body.revision||'')!==(previous?.updatedAt||''))return Response.json({error:'Der Abgleich wurde zwischenzeitlich geändert. Bitte neu laden.'},{status:409});
 if(body.simple===true){
 if(!previous?.balanceImportId)return Response.json({error:'Für diesen Schüler liegt noch kein zugeordneter Saldo aus der Saldenliste vor.'},{status:409});
 if(typeof body.closed!=='boolean')return Response.json({error:'Bitte den Status auswählen.'},{status:400});
 const cutoff=String(body.cutoff??previous.cutoff);
 if(cutoff&&!validDate(cutoff))return Response.json({error:'Bitte einen gültigen Stichtag eintragen.'},{status:400});
 const now=new Date().toISOString(),transition:LegacyTransition={...previous,cutoff,closed:body.closed,checkedAt:new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),updatedAt:now,actor:auditActor(request),note:body.closed?'Altbestand als abgegolten bestätigt.':previous.closed?'Altbestand wieder geöffnet.':'Stichtag aktualisiert.',history:[...(previous.history||[]),Object.fromEntries(Object.entries(previous).filter(([k])=>k!=='history')) as Omit<LegacyTransition,'history'>]};
 const changed=await db.prepare("UPDATE students SET data=json_set(data,'$.legacyTransition',json(?)),updated_at=? WHERE id=? AND COALESCE(json_extract(data,'$.legacyTransition.updatedAt'),'')=? AND (?=COALESCE(json_extract(data,'$.legacyTransition.cutoff'),'') OR ?='' OR NOT EXISTS(SELECT 1 FROM invoices i WHERE i.student_id=students.id AND i.status<>'storniert' AND (i.service_date='' OR i.service_date<? OR EXISTS(SELECT 1 FROM service_entries se WHERE se.invoice_id=i.id AND se.service_date<?))))").bind(JSON.stringify(transition),now,id,previous.updatedAt,cutoff,cutoff,cutoff,cutoff).run();
 if(!changed.meta.changes)return Response.json({error:'Zwischenzeitliche Änderungen oder Rechnungen stehen diesem Stichtag entgegen. Bitte neu laden.'},{status:409});
 return Response.json({ok:true,transition});
 }
 if(previous?.balanceImportId)return Response.json({error:'Bitte den Altbestand über das Häkchen bestätigen.'},{status:409});
 if(!validDate(body.cutoff)||!validDate(body.checkedAt)||body.checkedAt>new Date().toISOString().slice(0,10))return Response.json({error:'Bitte gültigen Stichtag und Abgleichdatum (nicht in der Zukunft) eintragen.'},{status:400});
 const amount=(v:unknown)=>v===null||v===''?null:typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:undefined;
 const unbilledCents=amount(body.unbilledCents),openInvoiceCents=amount(body.openInvoiceCents), closed=body.closed===true, note=String(body.note||'').trim().slice(0,2000);
 if(unbilledCents===undefined||openInvoiceCents===undefined)return Response.json({error:'Bitte nichtnegative Beträge mit höchstens zwei Nachkommastellen eintragen.'},{status:400});
 if(closed&&(unbilledCents!==0||openInvoiceCents!==0||!note))return Response.json({error:'Für den Abschluss müssen beide Beträge 0,00 EUR sein. Bitte den Abgleich kurz dokumentieren.'},{status:400});
 if(previous?.closed&&!closed&&!note)return Response.json({error:'Bitte den Grund für die Wiederöffnung dokumentieren.'},{status:400});
 if(previous?.cutoff!==body.cutoff){
 const conflict=await db.prepare("SELECT id FROM invoices WHERE student_id=? AND status<>'storniert' AND (service_date='' OR service_date<? OR EXISTS(SELECT 1 FROM service_entries s WHERE s.invoice_id=invoices.id AND s.service_date<?)) LIMIT 1").bind(id,body.cutoff,body.cutoff).first();
 if(conflict)return Response.json({error:'Es gibt bereits Rechnungen oder Entwürfe vor diesem Stichtag bzw. ohne Leistungsdatum. Bitte diese zuerst prüfen; der Stichtag wurde nicht geändert.'},{status:409});
 }
 const now=new Date().toISOString(), state={cutoff:body.cutoff,checkedAt:body.checkedAt,unbilledCents,openInvoiceCents,note,closed,updatedAt:now,actor:auditActor(request)};
 const history=previous?[...(previous.history||[]),Object.fromEntries(Object.entries(previous).filter(([key])=>key!=='history'))]:[];
 const transition={...state,history} as LegacyTransition;
 const changed=await db.prepare("UPDATE students SET data=json_set(data,'$.legacyTransition',json(?)),updated_at=? WHERE id=? AND COALESCE(json_extract(data,'$.legacyTransition.updatedAt'),'')=? AND NOT EXISTS(SELECT 1 FROM invoices i WHERE i.student_id=students.id AND i.status<>'storniert' AND (i.service_date='' OR i.service_date<? OR EXISTS(SELECT 1 FROM service_entries se WHERE se.invoice_id=i.id AND se.service_date<?)))").bind(JSON.stringify(transition),now,id,previous?.updatedAt||'',body.cutoff,body.cutoff).run();
 if(!changed.meta.changes)return Response.json({error:'Der Abgleich wurde zwischenzeitlich geändert. Bitte neu laden.'},{status:409});
 return Response.json({ok:true,transition});
 }catch{return Response.json({error:'Abgleich konnte nicht gespeichert werden.'},{status:500});}
}
