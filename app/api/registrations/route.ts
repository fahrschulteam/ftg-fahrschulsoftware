import {registrationErrors,registrationDocumentData} from "../../../lib/registration-fields";
import { readInstallmentTerms } from "../../../lib/installment-terms-server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { registrations, students } from "../../../db/schema";

function clean(value: unknown, max = 250) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET() {
  try {
    const rows = await getDb().select().from(registrations).orderBy(desc(registrations.createdAt));
    return Response.json({ registrations: rows.map((row) => ({ ...row, data: JSON.parse(row.data || "{}") })) });
  } catch { return Response.json({ registrations: [], unavailable: true }); }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>;
    const firstName = clean(payload.firstName, 120); const lastName = clean(payload.lastName, 120);
    const email = clean(payload.email, 180).toLowerCase(); const birthDate = clean(payload.birthDate, 10); const phone = clean(payload.phone, 60);
    if (!firstName || !lastName || (!email && !phone)) return Response.json({ error: "Name und mindestens ein Kontaktweg sind erforderlich." }, { status: 400 });
    const db = getDb();
    const duplicates = firstName && lastName && birthDate
      ? await db.select({ id: students.id }).from(students).where(and(eq(students.firstName, firstName), eq(students.lastName, lastName), eq(students.birthDate, birthDate))).limit(1)
      : [];
    const id = crypto.randomUUID(); const now = new Date().toISOString();
    const referenceNo = `WEB-${now.slice(2, 10).replaceAll("-", "")}-${id.slice(0, 5).toUpperCase()}`;
    const rawData = payload.data && typeof payload.data === "object" ? payload.data as Record<string, unknown> : {};
    if (rawData.bindingConsent !== true || rawData.privacyConsent !== true) return Response.json({ error: "Die verbindliche Anmeldung und die Datenschutzinformation müssen bestätigt werden." }, { status: 400 });
    const licenseClasses = Array.isArray(rawData.licenseClasses)
      ? rawData.licenseClasses
          .filter((value): value is string => typeof value === "string" && Boolean(value.trim()))
          .map((value) => value.trim().slice(0, 20))
          .slice(0, 10)
      : [];
    const licenseClass = licenseClasses[0] || clean(payload.licenseClass, 80) || "B";
    const formErrors=registrationErrors(rawData,licenseClasses.length?licenseClasses:[licenseClass],birthDate,await readInstallmentTerms());
    if(formErrors.length)return Response.json({error:formErrors.join(" ")},{status:400});
    const data = { ...registrationDocumentData(rawData), bindingConfirmedAt: now, bindingVersion: "2026-09-19", licenseClasses: licenseClasses.length ? licenseClasses : [licenseClass] };
    await db.insert(registrations).values({ id, referenceNo, firstName, lastName, birthDate, email, phone,
      branch: clean(payload.branch, 120) || "Darme · Hauptstelle", licenseClass,
      status: duplicates.length ? "dublette" : "neu", source: clean(payload.source, 40) || "Website",
      duplicateStudentId: duplicates[0]?.id ?? null, data: JSON.stringify(data), createdAt: now, updatedAt: now });
    return Response.json({ ok: true, id, referenceNo, duplicate: Boolean(duplicates.length) }, { status: 201 });
  } catch { return Response.json({ error: "Anmeldung konnte nicht übertragen werden." }, { status: 500 }); }
}
