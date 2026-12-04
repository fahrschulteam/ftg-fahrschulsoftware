import {studentClasses} from "@/lib/class-training";
import {resolvePrice} from "@/lib/pricing";
import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { bankEntries, cashEntries, invoices, paymentAllocations, students, serviceEntries } from "../../../../../db/schema";
import {currentBillingServices} from '@/lib/legacy-transition';
import { accountTotals } from "../../../../../lib/student-record";

import { cashPaymentPurpose, cashRemainders } from "@/lib/customer-credit";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const db = getDb();
    const [student]=await db.select().from(students).where(eq(students.id,id)).limit(1);
    const baseFees:Record<string,number>={};
    if(student){const profile={licenseClass:student.licenseClass,data:JSON.parse(student.data||"{}")};for(const c of studentClasses(profile)){const price=await resolvePrice(c,"grundbetrag",id);baseFees[c]=Math.round(price.unitPriceCents*(1+price.taxRate/100));}}
    const bills = await db.select().from(invoices).where(eq(invoices.studentId, id)).orderBy(desc(invoices.issueDate));
    const payments = await db.select({ id: paymentAllocations.id, bankEntryId:paymentAllocations.bankEntryId, invoiceId: invoices.id, invoiceNo: invoices.invoiceNo, amountCents: paymentAllocations.amountCents, bookingDate: bankEntries.bookingDate, counterparty: bankEntries.counterparty, purpose: bankEntries.purpose }).from(paymentAllocations).innerJoin(invoices, eq(paymentAllocations.invoiceId, invoices.id)).leftJoin(bankEntries, eq(paymentAllocations.bankEntryId, bankEntries.id)).where(eq(invoices.studentId, id)).orderBy(desc(bankEntries.bookingDate));
    const rows = bills.map((bill) => {
      const allocated = payments.filter((p) => p.invoiceId === bill.id).reduce((sum, p) => sum + p.amountCents, 0);
      const manualPaid = bill.status === "bezahlt" && allocated === 0;
      return { ...bill, items: JSON.parse(bill.items || "[]"), paidCents: manualPaid ? bill.grossAmountCents : allocated, manualPaid };
    });
    const [cash, allocations] = await Promise.all([db.select().from(cashEntries), db.select().from(paymentAllocations)]);
    const datedPayments=payments.map(payment=>{const source=payment.bankEntryId?.startsWith("cash:")?cash.find(entry=>entry.id===payment.bankEntryId.slice(5)):undefined;return {...payment,bookingDate:payment.bookingDate||source?.entryDate||null,purpose:source?cashPaymentPurpose(source,payment.invoiceId):payment.purpose||""};});
    const remaining = cashRemainders(id, cash, allocations);
    const unallocatedCreditCents = remaining.reduce((n,p)=>n+p.amountCents,0);
    const services=await db.select().from(serviceEntries).where(eq(serviceEntries.studentId,id));
    const currentServices=currentBillingServices(student?JSON.parse(student.data||'{}'):{},services);
    return Response.json({ baseFees, invoices: rows, payments: [...datedPayments,...remaining].sort((a,b)=>(b.bookingDate||'').localeCompare(a.bookingDate||'')), unallocatedCreditCents, ...accountTotals(rows, unallocatedCreditCents,currentServices) });
  } catch { return Response.json({ error: "Zahlungskonto konnte nicht geladen werden." }, { status: 500 }); }
}
