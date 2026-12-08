import { and, eq, ne } from 'drizzle-orm';
import { getDb } from '@/db';
import { invoices, students } from '@/db/schema';
import { officeRequest, portalStudentId, privateHeaders } from '@/lib/portal-auth';
import { invoiceDocument } from '@/lib/invoice-document';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const previewId = new URL(request.url).searchParams.get('preview');
  const preview = !!previewId && officeRequest(request);
  const studentId = preview ? previewId : await portalStudentId(request);
  if (!studentId) return Response.json({ error: 'Bitte melde dich im Schülerportal an.' }, { status: 401, headers: privateHeaders });
  const { id } = await context.params;
  try {
    const db = getDb();
    const [student] = await db.select({ id: students.id }).from(students).where(preview ? eq(students.id, studentId) : and(eq(students.id, studentId), ne(students.status, 'archiviert'))).limit(1);
    if (!student) return Response.json({ error: 'Dieser Zugang ist nicht mehr aktiv.' }, { status: 403, headers: privateHeaders });
    // Entwürfe sieht nur das Büro (Vorschau), nie der Fahrschüler.
    const office = !!previewId && officeRequest(request);
    const [invoice] = await db.select().from(invoices).where(office ? and(eq(invoices.id, id), eq(invoices.studentId, studentId)) : and(eq(invoices.id, id), eq(invoices.studentId, studentId), ne(invoices.status, 'entwurf'))).limit(1);
    if (!invoice) return Response.json({ error: 'Rechnung nicht gefunden.' }, { status: 404, headers: privateHeaders });
    const bytes = await invoiceDocument(invoice, request.url);
    const safeNo = invoice.invoiceNo.replace(/[^A-Za-z0-9_-]/g, '_');
    return new Response(bytes as BodyInit, { headers: { ...privateHeaders, 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${invoice.status === 'entwurf' ? 'Entwurf' : 'Rechnung'}-${safeNo}.pdf"`, 'X-Content-Type-Options': 'nosniff' } });
  } catch {
    return Response.json({ error: 'Die Rechnung konnte gerade nicht geöffnet werden.' }, { status: 503, headers: privateHeaders });
  }
}
