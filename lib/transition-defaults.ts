import {applyBalanceSource} from './balance-source';
import {rawDb} from '@/db';
import {transitionOf,type LegacyTransition} from './legacy-transition';
export async function ensureTransitionDefaults(id:string){
 await applyBalanceSource(id);
 const db=rawDb(),row=await db.prepare('SELECT data FROM students WHERE id=?').bind(id).first<{data:string}>();
 if(!row)return;const data=JSON.parse(row.data||'{}'),previous=transitionOf(data);
 if(!data.legacySourceId||previous?.balanceImportId||previous?.closed||(previous?.cutoff&&previous?.openInvoiceCents!=null))return;
 const source=await db.prepare("SELECT s.created_at, r.created_at AS import_date FROM legacy_snapshots s LEFT JOIN import_runs r ON r.id=s.run_id WHERE s.kind='student' AND s.linked_id=? LIMIT 1").bind(id).first<{created_at:string;import_date:string|null}>();
 if(!source)return;
 const rawDate=source.import_date||source.created_at;
 const instant=new Date(rawDate.includes('T')?rawDate:rawDate.replace(' ','T')+'Z');
 if(!Number.isFinite(instant.valueOf()))return;
 const cutoff=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(instant);
 const invoiceSum=await db.prepare('SELECT COALESCE(SUM(open_cents),0) AS total FROM legacy_invoices WHERE student_id=? AND cancelled=0 AND open_cents>0').bind(id).first<{total:number}>();
 const now=new Date().toISOString();
 const transition:LegacyTransition={cutoff:previous?.cutoff||cutoff,checkedAt:previous?.checkedAt||'',unbilledCents:previous?.unbilledCents??null,openInvoiceCents:previous?.openInvoiceCents??invoiceSum?.total??0,note:previous?.note||'',closed:false,updatedAt:now,actor:previous?.actor||'Import',history:previous?.history||[]};
 await db.prepare("UPDATE students SET data=json_set(data,'$.legacyTransition',json(?)),updated_at=? WHERE id=? AND COALESCE(json_extract(data,'$.legacyTransition.updatedAt'),'')=?").bind(JSON.stringify(transition),now,id,previous?.updatedAt||'').run();
}
