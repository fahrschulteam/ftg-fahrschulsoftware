import { and, eq, ne, inArray, sum } from 'drizzle-orm';
import { discountLabel, discountScope, normalizeDiscounts, usedDiscounts } from '@/lib/discounts';
import { getDb } from '@/db';
import { students, studentEvents, serviceEntries, appointments, invoices, paymentAllocations, communicationMessages } from '@/db/schema';
import { portalStudentId, officeRequest, privateHeaders } from '@/lib/portal-auth';
import { readInvoiceIssuer } from '@/lib/invoice-issuer';
import { loadLegacyEvents } from '@/lib/legacy-events-load';

export async function GET(request: Request) {
  try {
    const previewId = new URL(request.url).searchParams.get('preview');
    const preview = !!previewId && officeRequest(request);
    if (previewId && !preview) return Response.json({error:'Vorschau nur für angemeldete Büro-Mitarbeiter (Büro-Anmeldung nicht erkannt).'},{status:401,headers:privateHeaders});
    const id = preview ? previewId : await portalStudentId(request);
    if (!id) return Response.json({error:'Bitte öffne deinen persönlichen Einladungslink.'},{status:401,headers:privateHeaders});
    const db=getDb();
    // Das Büro darf in der Vorschau auch archivierte Schüler ansehen; der Schüler selbst nicht.
    const [student]=await db.select().from(students).where(preview?eq(students.id,id):and(eq(students.id,id),ne(students.status,'archiviert'))).limit(1);
    if (!student) return Response.json({error:preview?'Vorschau: Schüler wurde nicht gefunden.':'Dieser Zugang ist nicht mehr aktiv.'},{status:403,headers:privateHeaders});
    const [currentEvents,services,dates,bills,issuer,oldEvents]=await Promise.all([
      db.select({id:studentEvents.id,kind:studentEvents.kind,eventDate:studentEvents.eventDate,quantity:studentEvents.quantity,durationMinutes:studentEvents.durationMinutes,topic:studentEvents.topic,instructor:studentEvents.instructor,vehicle:studentEvents.vehicle,result:studentEvents.result}).from(studentEvents).where(eq(studentEvents.studentId,id)),
      db.select({id:serviceEntries.id,description:serviceEntries.description,serviceDate:serviceEntries.serviceDate,quantity:serviceEntries.quantity,unitPriceCents:serviceEntries.unitPriceCents,taxRate:serviceEntries.taxRate,status:serviceEntries.status}).from(serviceEntries).where(eq(serviceEntries.studentId,id)),
      db.select({id:appointments.id,type:appointments.type,title:appointments.title,appointmentDate:appointments.appointmentDate,startTime:appointments.startTime,endTime:appointments.endTime,instructor:appointments.instructor,vehicle:appointments.vehicle,branch:appointments.branch,status:appointments.status,lessonKind:appointments.lessonKind,examKind:appointments.examKind}).from(appointments).where(eq(appointments.studentId,id)),
      db.select({id:invoices.id,invoiceNo:invoices.invoiceNo,issueDate:invoices.issueDate,dueDate:invoices.dueDate,grossAmountCents:invoices.grossAmountCents,status:invoices.status,items:invoices.items}).from(invoices).where(and(eq(invoices.studentId,id),ne(invoices.status,'entwurf'))),
      readInvoiceIssuer(),
      loadLegacyEvents(id)
    ]);
    // Alte Fahrstunden/Theorie aus der Übernahme mitzählen (wie in der Schülerakte).
    const events=[...currentEvents,...oldEvents.map(e=>({id:e.id,kind:e.kind,eventDate:e.eventDate,quantity:e.quantity,durationMinutes:e.durationMinutes,topic:e.topic,instructor:e.instructor,vehicle:e.vehicle,result:e.result}))];
    const paid=bills.length ? await db.select({invoiceId:paymentAllocations.invoiceId,amount:sum(paymentAllocations.amountCents)}).from(paymentAllocations).innerJoin(invoices,eq(paymentAllocations.invoiceId,invoices.id)).where(and(eq(invoices.studentId,id),ne(invoices.status,'entwurf'))).groupBy(paymentAllocations.invoiceId) : [];
    const mailNotices=bills.length?await db.select({invoiceId:communicationMessages.relatedInvoiceId,sentAt:communicationMessages.sentAt,deliveredAt:communicationMessages.deliveredAt}).from(communicationMessages).where(and(eq(communicationMessages.studentId,id),eq(communicationMessages.channel,'email'),eq(communicationMessages.status,'versendet'),eq(communicationMessages.direction,'ausgehend'),ne(communicationMessages.sentAt,''),ne(communicationMessages.relatedInvoiceId,''))):[];
    const appNotices=bills.length?await db.select({invoiceId:communicationMessages.relatedInvoiceId,sentAt:communicationMessages.sentAt}).from(communicationMessages).where(and(eq(communicationMessages.studentId,id),eq(communicationMessages.channel,'portal'),eq(communicationMessages.status,'versendet'),ne(communicationMessages.relatedInvoiceId,''))):[];
    const appNoticeByInvoice=new Map<string,string>();for(const notice of appNotices){if(notice.sentAt>(appNoticeByInvoice.get(notice.invoiceId)||''))appNoticeByInvoice.set(notice.invoiceId,notice.sentAt);}
    const paidByInvoice=new Map(paid.map(p=>[p.invoiceId,Number(p.amount||0)]));
    const noticeByInvoice=new Map<string,(typeof mailNotices)[number]>();for(const notice of mailNotices){const previous=noticeByInvoice.get(notice.invoiceId);if(!previous||notice.sentAt>previous.sentAt)noticeByInvoice.set(notice.invoiceId,notice);}
    const data=JSON.parse(student.data||'{}');
    const visibleData=Object.fromEntries(['existingLicense','licenseClasses','priorLicenseDuration','jointTraining','trainingException','examLanguage'].map(key=>[key,data[key]]));
    const used=usedDiscounts(bills.filter(b=>b.status!=='storniert').map(b=>b.items));
    const discounts=normalizeDiscounts(data.discounts).map(d=>({id:d.id,label:discountLabel(d),scope:discountScope(d),active:d.active,savedCents:used.get(d.id)||0}));
    const savedCents=[...used.values()].reduce((a,b)=>a+b,0);
    return Response.json({discounts,discountSavedCents:savedCents,student:{id:student.id,studentNo:student.studentNo,firstName:student.firstName,lastName:student.lastName,email:student.email,branch:student.branch,licenseClass:student.licenseClass,status:student.status,data:visibleData},events,services,appointments:dates,invoicePdfReady:!!(issuer.taxId&&issuer.iban),invoices:bills.map(({items:_items,...b})=>{void _items;const mail=noticeByInvoice.get(b.id);const paidCents=paidByInvoice.get(b.id)||0;return {...b,emailDeliveredAt:mail?.deliveredAt||null,emailSentAt:mail?.sentAt||null,appNoticeAt:appNoticeByInvoice.get(b.id)||null,paidCents,openCents:Math.max(0,b.grossAmountCents-paidCents)};})},{headers:privateHeaders});
  } catch { return Response.json({error:'Deine Daten sind gerade nicht verfügbar. Bitte versuche es später erneut.'},{status:503,headers:privateHeaders}); }
}
