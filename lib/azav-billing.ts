import { and, eq } from "drizzle-orm";
import { getDb } from "../db";
import { serviceEntries } from "../db/schema";
import { azavMeasureById } from "./azav-measures";

export async function bookAzavMeasure(
  studentId: string,
  measureId: unknown,
  serviceDate: string,
  createdAt = new Date().toISOString(),
) {
  const measure = azavMeasureById(measureId);
  if (!measure) throw new Error("Invalid AZAV measure");
  const kind = `azav_${measure.id.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`;
  const db = getDb();
  const existing = await db.select({ id: serviceEntries.id }).from(serviceEntries)
    .where(and(eq(serviceEntries.studentId, studentId), eq(serviceEntries.kind, kind))).limit(1);
  if (existing.length) return 0;
  await db.insert(serviceEntries).values({
    id: crypto.randomUUID(),
    studentId,
    appointmentId: null,
    kind,
    description: `AZAV-Gesamtmaßnahme · ${measure.title}`,
    serviceDate,
    quantity: 1,
    unitPriceCents: measure.totalCostCents,
    taxRate: 0,
    status: "offen",
    invoiceId: null,
    source: "AZAV / Agentur für Arbeit",
    note: `${measure.classification} · ${measure.id} · ${measure.instructionHours} Unterrichtsstunden${measure.practicalHours ? ` · ${measure.practicalHours} Stunden betriebliche Lernphase` : ""} · genehmigter Gesamtbetrag ${(measure.totalCostCents / 100).toFixed(2)} EUR`,
    createdAt,
    updatedAt: createdAt,
  });
  return 1;
}
