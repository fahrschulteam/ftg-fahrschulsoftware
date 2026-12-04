import { eq } from 'drizzle-orm';
import { getDb } from '../../../../db';
import { invoices } from '../../../../db/schema';
import { changeInvoiceStatus, InvoiceConflict } from '@/lib/invoice-write';
import { auditActor, writeAuditLog } from '@/lib/audit-log';

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const payload = await request.json() as Record<string, unknown>;
    const status = typeof payload.status === 'string' ? payload.status : '';
    if (!['entwurf','offen','storniert'].includes(status)) return Response.json({error:'Ungültiger Rechnungsstatus.'},{status:400});
    const invoice = (await getDb().select().from(invoices).where(eq(invoices.id,id)).limit(1))[0];
    if (!invoice) return Response.json({error:'Rechnung wurde nicht gefunden.'},{status:404});
    if (invoice.status === 'storniert' && status !== 'storniert') return Response.json({error:'Eine stornierte Rechnung kann nicht wieder aktiviert werden. Bitte bei Bedarf eine neue Rechnung erstellen.'},{status:409});
    if (invoice.datevStatus === 'vorbereitet') return Response.json({error:'Diese Rechnung ist in einem vorbereiteten DATEV-Paket gesperrt. Verwirf zuerst das Paket; danach kann sie bei Bedarf storniert werden.'},{status:409});
    if (invoice.datevStatus === 'übertragen' && status !== 'storniert') return Response.json({error:'Diese Rechnung wurde bereits an DATEV übergeben. Änderungen sind nur über eine Stornorechnung möglich.'},{status:409});
    if (status === 'entwurf' && invoice.status !== 'entwurf') return Response.json({error:'Freigegebene Rechnungen bitte stornieren; eine Ruecksetzung zum Entwurf ist nicht moeglich.'},{status:409});
    const reason = typeof payload.reason === 'string' ? payload.reason.trim().slice(0,500) : '';
    if (status === 'storniert' && reason.length < 3) return Response.json({error:'Bitte einen nachvollziehbaren Stornogrund angeben.'},{status:400});
    if (status === 'storniert') await getDb().update(invoices).set({ notes: [invoice.notes, `Stornogrund: ${reason}`].filter(Boolean).join('\n'), updatedAt: invoice.updatedAt }).where(eq(invoices.id,id));
    const result = await changeInvoiceStatus(invoice,status);
    const [updated] = await getDb().select().from(invoices).where(eq(invoices.id,id)).limit(1);
    await writeAuditLog({entityType:'invoice',entityId:id,action:status==='storniert'?'storniert':'Status geändert',summary:`Rechnung ${invoice.invoiceNo}: ${invoice.status} → ${updated?.status || status}.`,actor:auditActor(request),details:{studentId:invoice.studentId,reason:reason||'Statusänderung',before:{status:invoice.status,notes:invoice.notes,grossAmountCents:invoice.grossAmountCents,datevStatus:invoice.datevStatus},after:{status:updated?.status||status,notes:updated?.notes||'',grossAmountCents:updated?.grossAmountCents||invoice.grossAmountCents,datevStatus:updated?.datevStatus||invoice.datevStatus}}});
    return Response.json({ok:true,status,...result});
  } catch(error) {
    if (error instanceof InvoiceConflict) return Response.json({error:'Die Rechnung wurde zwischenzeitlich geändert. Bitte die Übersicht aktualisieren.'},{status:409});
    return Response.json({error:'Rechnungsstatus konnte nicht geändert werden.'},{status:500});
  }
}
