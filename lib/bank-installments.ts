import {eq} from 'drizzle-orm';
import {getDb,rawDb} from '@/db';
import {bankEntries,installmentAgreements,installmentReceipts,installmentAgreementInvoices,invoices,paymentAllocations} from '@/db/schema';
import {installmentPaidTotal} from '@/lib/installment-control';
import {refreshInstallmentAgreementState,refreshInvoicePaymentState} from '@/lib/payments';
import {installmentPaymentReference} from '@/lib/installment-reference';
export async function bankUsedCents(id:string){const db=getDb();const [a,r]=await Promise.all([db.select().from(paymentAllocations).where(eq(paymentAllocations.bankEntryId,id)),db.select().from(installmentReceipts).where(eq(installmentReceipts.bankEntryId,id))]);return a.reduce((n,a)=>n+a.amountCents,0)+r.filter(r=>!r.reversedAt).reduce((n,r)=>n+r.amountCents,0);}
export async function refreshBankUsage(id:string){const db=getDb(),[b]=await db.select().from(bankEntries).where(eq(bankEntries.id,id));if(!b)return;const used=await bankUsedCents(id);await db.update(bankEntries).set({invoiceId:null,status:used>=b.amountCents?'zugeordnet':used>0?'teilzugeordnet':'offen',updatedAt:new Date().toISOString()}).where(eq(bankEntries.id,id));}
/** The batch and DB guards share the bank balance with invoice allocations. No invoice is created. */
export async function assignBankInstallment(entryId:string,agreementId:string){
 const db=getDb(),[b]=await db.select().from(bankEntries).where(eq(bankEntries.id,entryId)),[p]=await db.select().from(installmentAgreements).where(eq(installmentAgreements.id,agreementId));
 if(!b||!p||b.amountCents<=0||!['aktiv','pausiert'].includes(p.status)||['vorbereitet','übertragen'].includes(b.datevStatus))throw Error('Zahlung oder Ratenvereinbarung ist nicht zuordnungsfähig.');
 const available=Math.max(0,b.amountCents-await bankUsedCents(b.id)),remaining=Math.max(0,p.totalCents-await installmentPaidTotal(p)),amount=Math.min(available,remaining),now=new Date().toISOString();
 if(!amount)throw Error('Kein verfügbarer Zahlungseingang oder offener Ratenbetrag.');
 const raw=rawDb(),statements=[];let allocated=0;const affected:string[]=[];
 if(p.basis==='vorauszahlung'){
  statements.push(raw.prepare("INSERT INTO installment_receipts(id,bank_entry_id,agreement_id,payment_date,amount_cents,reference,reversed_at,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),b.id,p.id,b.bookingDate,amount,'Kontoauszug · '+installmentPaymentReference(p),'',now));allocated=amount;
 }else{
  const links=await db.select().from(installmentAgreementInvoices).where(eq(installmentAgreementInvoices.agreementId,p.id)).orderBy(installmentAgreementInvoices.sortOrder);
  const ids=links.length?links.map(l=>l.invoiceId):[p.invoiceId];let left=amount;
  for(const id of ids){if(!left)break;const [i]=await db.select().from(invoices).where(eq(invoices.id,id));if(!i||!['offen','teilbezahlt'].includes(i.status))continue;const payments=await db.select().from(paymentAllocations).where(eq(paymentAllocations.invoiceId,id));const due=Math.max(0,i.grossAmountCents-payments.reduce((n,a)=>n+a.amountCents,0)),part=Math.min(left,due);if(!part)continue;
   statements.push(raw.prepare('INSERT INTO payment_allocations(id,bank_entry_id,invoice_id,amount_cents,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),b.id,i.id,part,now));left-=part;allocated+=part;affected.push(i.id);
  }
 }
 if(!allocated)throw Error('Keine offenen Rechnungsbeträge im Ratenplan.');
 statements.push(raw.prepare("UPDATE installment_agreements SET payment_checked_through='',updated_at=? WHERE id=?").bind(now,p.id));
 await raw.batch(statements);await refreshBankUsage(b.id);
 await db.update(bankEntries).set({matchNote:'Ratenvereinbarung · '+installmentPaymentReference(p)}).where(eq(bankEntries.id,b.id));
 for(const id of affected)await refreshInvoicePaymentState(id);await refreshInstallmentAgreementState(p.id);
 return {ok:true,allocationCents:allocated,remainderCents:available-allocated};
}
export async function reverseBankInstallmentReceipt(receiptId:string){
 const db=getDb(),[r]=await db.select().from(installmentReceipts).where(eq(installmentReceipts.id,receiptId));if(!r||!r.bankEntryId||r.reversedAt)return;
 await db.update(installmentReceipts).set({reversedAt:new Date().toISOString()}).where(eq(installmentReceipts.id,r.id));
 await refreshBankUsage(r.bankEntryId);await db.update(bankEntries).set({matchNote:'Ratenzuordnung korrigiert – Zahlung erneut prüfen'}).where(eq(bankEntries.id,r.bankEntryId));
}
