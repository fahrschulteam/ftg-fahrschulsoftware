import { and, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { registrations, serviceEntries } from "../../../../db/schema";
import { bookEnrollmentChargeSelection, normalizeEnrollmentCharges } from "../../../../lib/enrollment-charges";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const payload = await request.json() as { status?: string; charges?: unknown };
    const allowed = new Set(["neu", "in_pruefung", "dublette", "übernommen", "abgelehnt"]);
    if (payload.status && !allowed.has(payload.status)) return Response.json({ error: "Ungültiger Status" }, { status: 400 });
    if (!payload.status && !Array.isArray(payload.charges)) return Response.json({ error: "Keine Änderung übermittelt." }, { status: 400 });
    const db = getDb(); const rows = await db.select().from(registrations).where(eq(registrations.id, id)).limit(1);
    if (!rows[0]) return Response.json({ error: "Anmeldung nicht gefunden." }, { status: 404 });
    let data: Record<string, unknown> = {}; try { data = JSON.parse(rows[0].data || "{}"); } catch { data = {}; }
    if (payload.status === "übernommen" || (rows[0].status === "übernommen" && payload.status && payload.status !== "übernommen")) return Response.json({error:"Übernahme erfolgt ausschließlich über Als Fahrschüler übernehmen. Eine übernommene Anmeldung bleibt mit ihrer Schülerakte verknüpft."},{status:409});
    const now = new Date().toISOString(); let locked = 0;
    if (Array.isArray(payload.charges)) {
      const charges = normalizeEnrollmentCharges(payload.charges); data.startCharges = charges;
      const studentId = typeof data.acceptedStudentId === "string" ? data.acceptedStudentId : "";
      if (studentId) {
        const existing = await db.select().from(serviceEntries).where(and(eq(serviceEntries.studentId, studentId), eq(serviceEntries.source, "Aufnahme")));
        const desired = new Map(charges.filter((entry) => entry.selected !== false).map((entry) => [entry.key, entry]));
        for (const entry of existing) {
          const charge = desired.get(entry.kind);
          if (entry.status !== "offen") { locked += 1; continue; }
          if (!charge) await db.delete(serviceEntries).where(eq(serviceEntries.id, entry.id));
          else {
            const netAmount = charge.taxRate ? charge.grossAmountCents / (1 + charge.taxRate / 100) : charge.grossAmountCents;
            await db.update(serviceEntries).set({ description: charge.description, unitPriceCents: netAmount, taxRate: charge.taxRate, note: `Bei der Anmeldung bestätigter Bruttopreis: ${(charge.grossAmountCents / 100).toFixed(2)} EUR`, updatedAt: now }).where(eq(serviceEntries.id, entry.id));
            desired.delete(entry.kind);
          }
        }
        await bookEnrollmentChargeSelection(studentId, [...desired.values()], now.slice(0, 10), now);
      }
    }
    const changed = await db.update(registrations).set({ status: payload.status ?? rows[0].status, data: JSON.stringify(data), updatedAt: now }).where(and(eq(registrations.id, id),eq(registrations.status,rows[0].status),eq(registrations.updatedAt,rows[0].updatedAt),eq(registrations.data,rows[0].data))).returning({id:registrations.id});
    if (!changed.length) return Response.json({error:"Die Anmeldung wurde zwischenzeitlich geändert oder übernommen. Bitte neu laden."},{status:409});
    return Response.json({ ok: true, locked });
  } catch { return Response.json({ error: "Anmeldung konnte nicht geändert werden." }, { status: 500 }); }
}
