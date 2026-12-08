import { and, eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { priceCatalog, students } from "../../../../../db/schema";
import { anniversary, contractStart } from "../../../../../lib/price-change";

function clean(value: unknown, max = 180) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const payload = await request.json() as Record<string, unknown>;
    const effectiveFrom = clean(payload.effectiveFrom, 10);
    const db = getDb(); const [student] = await db.select().from(students).where(eq(students.id, id)).limit(1);
    if (!student) return Response.json({ error: "Fahrschüler nicht gefunden." }, { status: 404 });
    const data = JSON.parse(student.data || "{}") as Record<string, unknown>; const now = new Date().toISOString();
    if (payload.action === "contractDate") {
      const signedAt = clean(payload.signedAt, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(signedAt) || signedAt > now.slice(0, 10) || Number.isNaN(Date.parse(signedAt))) return Response.json({ error: "Bitte das tatsächliche Unterschriftsdatum eintragen." }, { status: 400 });
      data.contractSignedAt = signedAt;
      await db.update(students).set({ data: JSON.stringify(data), updatedAt: now }).where(eq(students.id, id));
      return Response.json({ ok: true, signedAt });
    }
    if (payload.action === "applicationApproved") {
      const approvedAt = clean(payload.approvedAt, 10);
      if (approvedAt && (!/^\d{4}-\d{2}-\d{2}$/.test(approvedAt) || approvedAt > now.slice(0, 10) || Number.isNaN(Date.parse(approvedAt)))) return Response.json({ error: "Bitte das Datum eintragen, an dem der TÜV-Antrag durch war (nicht in der Zukunft)." }, { status: 400 });
      if (approvedAt) data.applicationApprovedAt = approvedAt; else delete data.applicationApprovedAt;
      await db.update(students).set({ data: JSON.stringify(data), updatedAt: now }).where(eq(students.id, id));
      return Response.json({ ok: true, approvedAt });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom) || Number.isNaN(Date.parse(effectiveFrom))) return Response.json({ error: "Bitte eine gültige Preisliste auswählen." }, { status: 400 });
    const start = contractStart(data), switchDate = clean(payload.switchDate, 10), agreedAt = clean(payload.agreedAt, 10);
    if (!start || !/^\d{4}-\d{2}-\d{2}$/.test(switchDate) || !/^\d{4}-\d{2}-\d{2}$/.test(agreedAt) || Number.isNaN(Date.parse(switchDate)) || Number.isNaN(Date.parse(agreedAt)) || agreedAt < start || agreedAt > now.slice(0, 10) || switchDate < anniversary(start) || switchDate < agreedAt || payload.agreementConfirmed !== true) return Response.json({ error: "Vertragsdatum, unterschriebene Zustimmung und Stichtag nach Ablauf der Preisgarantie prüfen." }, { status: 400 });
    const [price] = await db.select({ source: priceCatalog.source }).from(priceCatalog).where(and(eq(priceCatalog.effectiveFrom, effectiveFrom), eq(priceCatalog.active, true))).limit(1);
    if (!price) return Response.json({ error: "Diese Preisliste ist nicht verfügbar." }, { status: 404 });
    const history = Array.isArray(data.priceListHistory) ? data.priceListHistory.slice(-19) : [];
    history.push({ from: data.priceListEffectiveFrom || "automatisch", to: effectiveFrom, effectiveDate: switchDate, agreedAt, source: price.source, changedAt: now, reason: clean(payload.reason, 300) || "Unterschriebene Preisänderungsvereinbarung" });
    const changes = Array.isArray(data.agreedPriceChanges) ? data.agreedPriceChanges.slice(-19) : [];
    changes.push({ listDate: effectiveFrom, effectiveDate: switchDate, agreedAt, recordedAt: now, source: price.source });
    data.agreedPriceChanges = changes; data.priceListUpdatedAt = now; data.priceListHistory = history;
    await db.update(students).set({ data: JSON.stringify(data), updatedAt: now }).where(eq(students.id, id));
    return Response.json({ ok: true, source: price.source, effectiveFrom: switchDate });
  } catch (error) {
    console.error("student-price-list:patch", error);
    return Response.json({ error: "Die Preisliste konnte nicht zugeordnet werden." }, { status: 500 });
  }
}
