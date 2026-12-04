import {rawDb} from '@/db';
import {transitionOf,type LegacyTransition} from './legacy-transition';
export type BalanceSource={studentNo:string;sourceId:string;balanceCents:number;asOf:string;importId:string;label:string};
export async function applyBalanceSource(id:string){
 const db=rawDb(),row=await db.prepare('SELECT data FROM students WHERE id=?').bind(id).first<{data:string}>();if(!row)return;
 const data=JSON.parse(row.data||'{}');const pupilNo=String(data.legacyStudentNo||'').padStart(7,'0');if(!data.legacyStudentNo&&!data.legacySourceId)return;
 const source=await db.prepare("SELECT value FROM app_settings WHERE key=? OR (key LIKE 'legacy-balance:2026-10-02:%' AND json_extract(value,'$.sourceId')=? AND json_extract(value,'$.sourceId')<>'') LIMIT 1").bind('legacy-balance:2026-10-02:'+pupilNo,String(data.legacySourceId||'')).first<{value:string}>();if(!source)return;
 const b=JSON.parse(source.value) as BalanceSource,previous=transitionOf(data);
 if(previous?.balanceImportId===b.importId)return;
 if(b.sourceId&&String(data.legacySourceId||'')!==b.sourceId)return;
 const now=new Date().toISOString(),state:LegacyTransition={...previous,cutoff:previous?.cutoff||b.asOf,checkedAt:'',unbilledCents:null,openInvoiceCents:null,balanceCents:b.balanceCents,balanceAsOf:b.asOf,balanceImportId:b.importId,balanceSource:'Saldenliste.pdf',closed:false,note:'Saldo aus Saldenliste übernommen.',updatedAt:now,actor:'Import',history:previous?[...(previous.history||[]),Object.fromEntries(Object.entries(previous).filter(([k])=>k!=='history')) as Omit<LegacyTransition,'history'>]:[]};
 await db.prepare("UPDATE students SET data=json_set(data,'$.legacyTransition',json(?)),updated_at=? WHERE id=? AND COALESCE(json_extract(data,'$.legacyTransition.updatedAt'),'')=?").bind(JSON.stringify(state),now,id,previous?.updatedAt||'').run();
}
