import { eq, and } from 'drizzle-orm';
import { getDb } from '@/db';
import { legacySnapshots, legacyTrainings, legacyInvoices, legacyPayments } from '@/db/schema';
import { list, obj } from '@/lib/full-export';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params, db = getDb();
    const [snapshots, trainings, invoices, payments] = await Promise.all([
      db.select({ payload: legacySnapshots.payload, sourceKey: legacySnapshots.sourceKey }).from(legacySnapshots).where(and(eq(legacySnapshots.kind, 'student'), eq(legacySnapshots.linkedId, id))).limit(1),
      db.select().from(legacyTrainings).where(eq(legacyTrainings.studentId, id)),
      db.select().from(legacyInvoices).where(eq(legacyInvoices.studentId, id)),
      db.select().from(legacyPayments).where(eq(legacyPayments.studentId, id)),
    ]);
    if (!snapshots.length) return Response.json({ available: false });
    const raw = obj(JSON.parse(snapshots[0].payload));
    return Response.json({ available: true, sourceKey: snapshots[0].sourceKey, trainings, invoices, payments,
      notes: list(raw.Notizen), priorLicenses: list(raw.Vorbesitz),
      raw: raw, // Complete source record is available for checking undocumented source fields.
    });
  } catch (error) { console.error('legacy history', error); return Response.json({ error: 'Altbestand nicht verfügbar' }, { status: 500 }); }
}
