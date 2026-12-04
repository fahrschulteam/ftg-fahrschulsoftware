import { eq, sql } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { registrations, students, serviceEntries } from "../../../../../db/schema";
import { normalizeEnrollmentCharges } from "../../../../../lib/enrollment-charges";
import { withDatevDebtor } from "../../../../../lib/datev";
import { azavMeasureById } from "../../../../../lib/azav-measures";
import { intakeServiceRows } from "../../../../../lib/intake";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const payload = await request.json().catch(() => ({})) as { charges?: unknown; confirmDuplicate?: boolean };
    const db = getDb();
    const rows = await db.select().from(registrations).where(eq(registrations.id, id)).limit(1);
    if (!rows.length) return Response.json({ error: "Anmeldung nicht gefunden." }, { status: 404 });
    const item = rows[0];
    if (item.status === "übernommen") {
      const saved = JSON.parse(item.data || "{}");
      if (saved.acceptedStudentId) return Response.json({ ok: true, studentId: saved.acceptedStudentId, alreadyAccepted: true });
      return Response.json({ error: "Diese Anmeldung wurde bereits übernommen. Bitte die bestehende Schülerakte öffnen." }, { status: 409 });
    }
    if (item.status === "abgelehnt") return Response.json({ error: "Abgelehnte Anmeldung bitte zuerst wieder zur Prüfung freigeben." }, { status: 409 });
    if (item.duplicateStudentId && payload.confirmDuplicate !== true) return Response.json({ error: "Vor der Übernahme muss die mögliche Dublette geprüft und ausdrücklich freigegeben werden.", duplicateStudentId: item.duplicateStudentId }, { status: 409 });
    const studentId = id; const now = new Date().toISOString();
    const studentNo = `FTG-${now.slice(0, 4)}-${studentId.slice(0, 6).toUpperCase()}`;
    let registrationData: Record<string, unknown> = {}; try { registrationData = JSON.parse(item.data || "{}"); } catch { registrationData = {}; }
    const submittedCharges = normalizeEnrollmentCharges(payload.charges);
    const savedCharges = normalizeEnrollmentCharges(registrationData.startCharges);
    const charges = Array.isArray(payload.charges) ? submittedCharges : savedCharges;
    const licenseClasses = Array.isArray(registrationData.licenseClasses)
      ? registrationData.licenseClasses.filter((value): value is string => typeof value === "string" && Boolean(value.trim())).map((value) => value.trim()).slice(0, 10)
      : [];
    const normalizedLicenseClasses = licenseClasses.length ? licenseClasses : [item.licenseClass];
    const isAgenturForWork = String(registrationData.payerType || "").toLocaleLowerCase("de-DE") === "agentur für arbeit";
    if (isAgenturForWork && !azavMeasureById(registrationData.azavMeasureId)) {
      return Response.json({ error: "Bitte vor der Übernahme eine gültige AZAV-Maßnahme auswählen." }, { status: 400 });
    }
    const studentData = await withDatevDebtor({ ...registrationData, licenseClasses: normalizedLicenseClasses, startCharges: charges });
    const services = intakeServiceRows(studentId, studentData, now);
    const finalData = { ...studentData, acceptedStudentId: studentId, startCharges: charges };
    await db.batch([
      db.insert(students).values({ id: studentId, studentNo, firstName: item.firstName, lastName: item.lastName,
        birthDate: item.birthDate, email: item.email, phone: item.phone, branch: item.branch, licenseClass: normalizedLicenseClasses[0],
        status: "aktiv", source: item.source, data: JSON.stringify(studentData), createdAt: now, updatedAt: now }),
      ...services.map(service => db.insert(serviceEntries).values(service)),
      // A concurrent edit invalidates the entire batch through the NOT NULL constraint.
      db.update(registrations).set({ status: sql`CASE WHEN ${registrations.updatedAt} = ${item.updatedAt} AND ${registrations.data} = ${item.data} AND ${registrations.status} = ${item.status} THEN 'übernommen' ELSE NULL END`, data: JSON.stringify(finalData), updatedAt: now }).where(eq(registrations.id, id)),
    ]);
    const bookedCharges = services.length;
    return Response.json({ ok: true, studentId, studentNo, bookedCharges });
  } catch {
    const [saved] = await getDb().select().from(registrations).where(eq(registrations.id, id)).limit(1).catch(() => []);
    if (saved?.status === "übernommen") {
      const data = JSON.parse(saved.data || "{}");
      if (data.acceptedStudentId) return Response.json({ ok: true, studentId: data.acceptedStudentId, alreadyAccepted: true });
    }
    return Response.json({ error: "Übernahme nicht abgeschlossen. Bitte Anmeldung neu laden und erneut prüfen. Es wurden keine Teilbuchungen gespeichert." }, { status: 409 });
  }
}
