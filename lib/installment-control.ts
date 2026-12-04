import {eq, inArray} from 'drizzle-orm';
import {getDb} from '@/db';
import {bankEntries, cashEntries, installmentAgreementInvoices, installmentAgreements, installmentReceipts, invoices, paymentAllocations} from '@/db/schema';

export {installmentPhases,berlinToday,validDay,nextTenth,rateSchedule,allocateRates} from './installment-dates';
export async function installmentPaidTotal(agreement: typeof installmentAgreements.$inferSelect, asOf?: string) {
  const db=getDb();
  if(agreement.basis==='vorauszahlung') {
    const receipts=await db.select().from(installmentReceipts).where(eq(installmentReceipts.agreementId,agreement.id));
    return receipts.filter(r=>!r.reversedAt&&(!asOf||r.paymentDate<=asOf)).reduce((n,r)=>n+r.amountCents,0);
  }
  const links=await db.select().from(installmentAgreementInvoices).where(eq(installmentAgreementInvoices.agreementId,agreement.id));
  const ids=links.length?links.map(l=>l.invoiceId):[agreement.invoiceId];
  const [bills,allocations,banks,cash]=await Promise.all([db.select().from(invoices).where(inArray(invoices.id,ids)),db.select().from(paymentAllocations).where(inArray(paymentAllocations.invoiceId,ids)),asOf?db.select().from(bankEntries):Promise.resolve([]),asOf?db.select().from(cashEntries):Promise.resolve([])]);
  const included=allocations.filter(a=>{if(!asOf)return true;const date=a.bankEntryId.startsWith('cash:')?cash.find(c=>'cash:'+c.id===a.bankEntryId)?.entryDate:banks.find(b=>b.id===a.bankEntryId)?.bookingDate;return (date||a.createdAt.slice(0,10))<=asOf;});
  if(!links.length)return included.reduce((n,a)=>n+a.amountCents,0);
  return links.reduce((total,link)=>{const bill=bills.find(b=>b.id===link.invoiceId);if(!bill||bill.status==='storniert')return total;const paid=included.filter(a=>a.invoiceId===link.invoiceId).reduce((n,a)=>n+a.amountCents,0);return total+Math.max(0,Math.min(link.amountCents,paid-(bill.grossAmountCents-link.amountCents)));},0);
}
