import { and, asc, desc, eq, lte } from "drizzle-orm";
import { getDb } from "../db";
import { priceCatalog, serviceEntries } from "../db/schema";
import { ensurePriceCatalog, profileForClass } from "./pricing";

export type EnrollmentChargeSelection = {
  key: string;
  description: string;
  grossAmountCents: number;
  taxRate: number;
  selected?: boolean;
};

export function normalizeEnrollmentCharges(value: unknown): EnrollmentChargeSelection[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 30).flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const description = typeof row.description === "string" ? row.description.trim().slice(0, 250) : "";
    if (!description) return [];
    const keyValue = typeof row.key === "string" ? row.key.trim().slice(0, 80) : "";
    return [{
      key: ["lernmaterial", "theoriepruefung", "antrag", "unfallversicherung"].includes(keyValue.split(":").pop() || "") ? keyValue.split(":").pop()! : keyValue || `aufnahme_individuell_${index + 1}`,
      description,
      grossAmountCents: Math.min(10000000, Math.max(0, Math.round(Number(row.grossAmountCents) || 0))),
      taxRate: [0, 7, 19].includes(Number(row.taxRate)) ? Number(row.taxRate) : 19,
      selected: row.selected !== false,
    }];
  });
}

export async function bookEnrollmentChargeSelection(
  studentId: string,
  charges: EnrollmentChargeSelection[],
  serviceDate: string,
  createdAt = new Date().toISOString(),
) {
  const db = getDb();
  const existing = await db.select({ kind: serviceEntries.kind }).from(serviceEntries)
    .where(and(eq(serviceEntries.studentId, studentId), eq(serviceEntries.source, "Aufnahme")));
  const existingKinds = new Set(existing.map((entry) => entry.kind));
  const selected = charges
    .filter((entry) => entry.selected !== false && entry.description.trim())
    .filter((entry, index, rows) => rows.findIndex((candidate) => candidate.key === entry.key) === index)
    .filter((entry) => !existingKinds.has(entry.key));
  if (!selected.length) return 0;
  await db.insert(serviceEntries).values(selected.map((entry) => {
    const taxRate = [0, 7, 19].includes(entry.taxRate) ? entry.taxRate : 19;
    const grossAmountCents = Math.max(0, Math.round(entry.grossAmountCents));
    const netAmount = taxRate
      ? grossAmountCents / (1 + taxRate / 100)
      : grossAmountCents;
    return {
      id: crypto.randomUUID(),
      studentId,
      appointmentId: null,
      kind: entry.key,
      description: entry.description.trim(),
      serviceDate,
      quantity: 1,
      unitPriceCents: netAmount,
      taxRate,
      status: "offen",
      invoiceId: null,
      source: "Aufnahme",
      note: grossAmountCents > 0
        ? `Bei der Anmeldung bestätigter Bruttopreis: ${(grossAmountCents / 100).toFixed(2)} EUR`
        : "Preis bei der Anmeldung noch offen",
      createdAt,
      updatedAt: createdAt,
    };
  }));
  return selected.length;
}

export async function bookEnrollmentCharges(
  studentId: string,
  licenseClass: string,
  serviceDate: string,
  createdAt = new Date().toISOString(),
) {
  await ensurePriceCatalog();
  const db = getDb();
  const profile = profileForClass(licenseClass);
  const [templates, existing] = await Promise.all([
    db.select().from(priceCatalog)
      .where(and(eq(priceCatalog.profile, profile), lte(priceCatalog.effectiveFrom, serviceDate)))
      .orderBy(desc(priceCatalog.effectiveFrom), asc(priceCatalog.sortOrder), asc(priceCatalog.description)),
    db.select({ kind: serviceEntries.kind }).from(serviceEntries)
      .where(and(eq(serviceEntries.studentId, studentId), eq(serviceEntries.source, "Aufnahme"))),
  ]);
  const existingKinds = new Set(existing.map((entry) => entry.kind));
  const latest = templates.filter((template, index, rows) => rows.findIndex((candidate) => candidate.category === template.category) === index);
  const missing = latest.filter((template) => template.active && template.bookOnEnrollment && !existingKinds.has(template.category));
  return bookEnrollmentChargeSelection(studentId, missing.map((template) => {
    const classSuffix = ["grundbetrag", "lernmaterial"].includes(template.category)
      ? ` Klasse ${licenseClass}`
      : "";
    return {
      key: template.category,
      description: `${template.description}${classSuffix}`,
      grossAmountCents: template.grossAmountCents,
      taxRate: template.taxRate,
      selected: true,
    };
  }), serviceDate, createdAt);
}
