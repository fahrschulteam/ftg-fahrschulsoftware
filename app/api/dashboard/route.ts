import {rateOfficeWorkflow} from '@/lib/rate-office';
import {dunningOverview} from '@/lib/dunning';
import {dunningStages,dunningDate} from '@/lib/dunning-labels';
import { count, eq, ne, like } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "../../../db";
import { appSettings, appointments, bankEntries, cashEntries, installmentAgreements, installmentAgreementInvoices, installmentSchedule, invoices, paymentAllocations, registrations, reminderEvents, serviceEntries, studentEvents, students, vehicles } from "../../../db/schema";
import { isOfficeIdentity } from "../../../lib/access-policy";
import { activeUnbilledServices } from "../../../lib/dashboard-finance";
import { buildFollowUps } from "../../../lib/follow-ups";

export async function GET(request: Request) {
  if (!isOfficeIdentity(request.headers, env.FTG_ADMIN_EMAILS || "")) {
    return Response.json({ error: "Die Inhaberübersicht ist nur für die Verwaltung freigegeben." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  }
  try {
    const db = getDb(); const now = new Date(); const today = now.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }); const monday = new Date(`${today}T12:00:00Z`); monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7)); const weekStart = monday.toISOString().slice(0, 10);
    const [studentCount, newCount, openRegistrations, draftInvoices, unmatchedPayments, openInstallments, reminderDrafts, studentRows, eventRows, invoiceRows, serviceRows, appointmentRows, bankRows, cashRows, vehicleRows, agreementRows, planLinks, allocationRows, officeRecords] = await Promise.all([
      db.select({ value: count() }).from(students).where(ne(students.status, "archiviert")),
      db.select({ value: count() }).from(registrations).where(eq(registrations.status, "neu")),
      db.select({ value: count() }).from(registrations).where(ne(registrations.status, "übernommen")),
      db.select({ value: count() }).from(invoices).where(eq(invoices.status, "entwurf")),
      db.select({ value: count() }).from(bankEntries).where(eq(bankEntries.status, "offen")),
      db.select().from(installmentSchedule).where(ne(installmentSchedule.status, "bezahlt")),
      db.select({ value: count() }).from(reminderEvents).where(eq(reminderEvents.status, "entwurf")),
      db.select().from(students), db.select().from(studentEvents), db.select().from(invoices), db.select().from(serviceEntries), db.select().from(appointments), db.select().from(bankEntries), db.select().from(cashEntries), db.select().from(vehicles), db.select().from(installmentAgreements), db.select().from(installmentAgreementInvoices), db.select().from(paymentAllocations), db.select().from(appSettings).where(like(appSettings.key,'rate-%')),
    ]);
    const active = studentRows.filter(s => s.status !== "archiviert");
    const activePlanIds = new Set(agreementRows.filter(a => a.status === "aktiv" && (!a.pausedUntil || a.pausedUntil < today)).map(a => a.id));
    let attention = buildFollowUps({ today, students: studentRows, events: eventRows, invoices: invoiceRows, allocations: allocationRows, rates: openInstallments, agreements: agreementRows, planInvoiceIds: planLinks.filter(link => activePlanIds.has(link.agreementId)).map(link => link.invoiceId), vehicles: vehicleRows });
    const officeMap=new Map(officeRecords.map(r=>[r.key,r]));
    attention=attention.map(item=>{
      if(item.type!=='rate')return item;
      const rate=openInstallments.find(r=>'rate-'+r.id===item.id),plan=rate&&agreementRows.find(p=>p.id===rate.agreementId);
      if(!rate||!plan)return item;
      const flow=rateOfficeWorkflow(rate,plan,today,officeMap);
      return {...item,title:flow.needsOffice?`${flow.label} · Rate ${rate.sequenceNo}`:item.title,detail:item.detail+' · '+flow.next,href:item.href+'&office=1',severity:flow.needsOffice?'red' as const:'amber' as const};
    });
    const dun=await dunningOverview({bills:invoiceRows,allocations:allocationRows,pupils:studentRows,plans:agreementRows,links:planLinks});
    attention=attention.filter(x=>x.type!=='invoice');
    for(const r of dun.rows.filter(r=>r.attention))attention.push({id:'dunning-'+r.id,type:'invoice',title:r.blocked||`${dunningStages[r.nextStage]||'Mahnvorgang'} prüfen`,detail:`${r.invoiceNo} · ${r.recipient} · Rest ${(r.openCents/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'})} · fällig ${dunningDate(r.dueDate)}`,href:'/?bereich=finanzen&ansicht=dunning&invoice='+encodeURIComponent(r.id),severity:r.planId||r.state?.disputed||r.state?.holdUntil&&r.state.holdUntil>=today?'blue':r.daysOverdue>=30?'red':'amber',dueDate:r.dueDate,daysOverdue:r.daysOverdue,amountCents:r.openCents});
    const weekAppointments=appointmentRows.filter(a=>a.appointmentDate>=weekStart&&a.appointmentDate<=today&&a.status!=="abgesagt"); const weekExams=weekAppointments.filter(a=>a.type.toLocaleLowerCase("de-DE").includes("prüfung")||a.examResult!=="ausstehend");
    const unbilled = activeUnbilledServices(studentRows, serviceRows);
    const owner={weekStart,newStudents:active.filter(s=>s.createdAt.slice(0,10)>=weekStart&&!s.id.startsWith("degener:student:")&&!s.source.startsWith("DEGENER")).length,completedAppointments:weekAppointments.filter(a=>["abgeschlossen","durchgeführt","erledigt"].includes(a.status)).length,exams:weekExams.length,passedExams:weekExams.filter(a=>a.examResult==="bestanden").length,invoicedCents:invoiceRows.filter(i=>i.issueDate>=weekStart&&i.issueDate<=today&&i.status!=="storniert").reduce((sum,i)=>sum+i.grossAmountCents,0),receivedCents:bankRows.filter(b=>b.bookingDate>=weekStart&&b.bookingDate<=today&&b.amountCents>0).reduce((sum,b)=>sum+b.amountCents,0)+cashRows.filter(c=>c.entryDate>=weekStart&&c.entryDate<=today&&c.kind==="einnahme").reduce((sum,c)=>sum+c.amountCents,0),unbilledCents:unbilled.grossCents,followUps:attention.length,attention};
    return Response.json({ students:studentCount[0]?.value??0,newRegistrations:newCount[0]?.value??0,openRegistrations:openRegistrations[0]?.value??0,draftInvoices:draftInvoices[0]?.value??0,unmatchedPayments:unmatchedPayments[0]?.value??0,overdueRates:attention.filter(item=>item.type==="rate").length,reminderDrafts:dun.rows.reduce((n,r)=>n+r.history.filter(l=>["prepared","sending","unclear"].includes(l.status)).length,0),owner });
  } catch { return Response.json({ students:0,newRegistrations:0,openRegistrations:0,draftInvoices:0,unmatchedPayments:0,overdueRates:0,reminderDrafts:0,owner:{weekStart:"",newStudents:0,completedAppointments:0,exams:0,passedExams:0,invoicedCents:0,receivedCents:0,unbilledCents:0,followUps:0,attention:[]},unavailable:true }); }
}
