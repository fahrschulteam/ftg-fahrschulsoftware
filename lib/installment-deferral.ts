import {eq} from 'drizzle-orm';
import {getDb,rawDb} from '@/db';
import {installmentAgreements,installmentSchedule} from '@/db/schema';
import {allocateRates,berlinToday,validDay,installmentPaidTotal} from './installment-control';
import {auditActor} from './audit-log';
// Equivalent to installmentPaidTotal without a date cutoff, evaluated inside the write batch.
const paidSql=`CASE WHEN p.basis='vorauszahlung' THEN COALESCE((SELECT SUM(r.amount_cents) FROM installment_receipts r WHERE r.agreement_id=p.id AND r.reversed_at=''),0)
 WHEN EXISTS(SELECT 1 FROM installment_agreement_invoices l WHERE l.agreement_id=p.id) THEN COALESCE((SELECT SUM(MAX(0,MIN(l.amount_cents,COALESCE((SELECT SUM(a.amount_cents) FROM payment_allocations a WHERE a.invoice_id=i.id),0)-(i.gross_amount_cents-l.amount_cents)))) FROM installment_agreement_invoices l JOIN invoices i ON i.id=l.invoice_id WHERE l.agreement_id=p.id AND i.status<>'storniert'),0)
 ELSE COALESCE((SELECT SUM(a.amount_cents) FROM payment_allocations a WHERE a.invoice_id=p.invoice_id),0) END`;
export async function deferInstallment(request:Request,b:Record<string,unknown>){
 const id=String(b.id||''),rateId=String(b.rateId||''),newDate=String(b.newDueDate||''),reason=String(b.reason||'').trim().slice(0,1000),agreedOn=String(b.agreedOn||''),today=berlinToday();
 if(!validDay(newDate)||!newDate.endsWith('-10')||newDate<today||!validDay(agreedOn)||agreedOn>today||reason.length<3||b.confirm!==true)throw Error('Neuen Termin am 10., Bestätigungsdatum, Begründung und Zustimmung prüfen.');
 const db=getDb(),[plan]=await db.select().from(installmentAgreements).where(eq(installmentAgreements.id,id));
 if(!plan||!['aktiv','pausiert'].includes(plan.status))throw Error('Nur aktive oder pausierte Vereinbarungen können geändert werden.');
 const schedules=await db.select().from(installmentSchedule).where(eq(installmentSchedule.agreementId,id)),paid=await installmentPaidTotal(plan),rate=allocateRates(schedules,paid,today).find(r=>r.id===rateId);
 if(!rate||rate.paidCents>0||newDate<=rate.dueDate||b.revision!==rate.revision)throw Error('Nur eine unbezahlte Rate auf einen späteren Termin verschieben. Bitte Übersicht aktualisieren.');
 const raw=rawDb(),changeId=crypto.randomUUID(),now=new Date().toISOString(),actor=auditActor(request),revision=rate.revision+1;
 const details=JSON.stringify({rateId,sequenceNo:rate.sequenceNo,amountCents:rate.amountCents,oldDueDate:rate.dueDate,newDueDate:newDate,reason,agreedOn,revision});
 const result=await raw.batch([
 raw.prepare(`INSERT INTO installment_deferrals(id,agreement_id,rate_id,revision,old_due_date,new_due_date,reason,agreed_on,actor,created_at)
 SELECT ?,p.id,s.id,?,?,?,?,?,?,? FROM installment_schedule s JOIN installment_agreements p ON p.id=s.agreement_id WHERE s.id=? AND p.id=? AND s.revision=? AND s.due_date=? AND p.status IN ('aktiv','pausiert') AND p.updated_at=? AND (${paidSql})=? AND NOT EXISTS(SELECT 1 FROM app_settings WHERE substr(key,1,?)=? AND json_extract(value,'$.status')='sending')`).bind(changeId,revision,rate.dueDate,newDate,reason,agreedOn,actor,now,rateId,id,rate.revision,rate.dueDate,plan.updatedAt,paid,('rate-reminder:'+rateId+':').length,'rate-reminder:'+rateId+':'),
 raw.prepare("UPDATE installment_schedule SET original_due_date=CASE WHEN original_due_date='' THEN due_date ELSE original_due_date END,due_date=?,revision=?,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM installment_deferrals WHERE id=?)").bind(newDate,revision,now,rateId,changeId),
 raw.prepare("UPDATE installment_agreements SET payment_checked_through='',updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM installment_deferrals WHERE id=?)").bind(now,id,changeId),
 raw.prepare("INSERT INTO audit_logs(id,entity_type,entity_id,action,summary,details,actor,created_at) SELECT ?,'installment',?,'defer-rate','Einzelne Rate mit Zustimmung verschoben',?,?,? WHERE EXISTS(SELECT 1 FROM installment_deferrals WHERE id=?)").bind(crypto.randomUUID(),id,details,actor,now,changeId)
 ]);
 if(!result[0].meta.changes)throw Error('Zahlungsstand oder Ratenplan wurde inzwischen geändert, oder ein Versand läuft. Bitte aktualisieren und erneut prüfen.');
 return {ok:true,changeId};
}
