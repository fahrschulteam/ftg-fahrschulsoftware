import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { communicationMessages, studentContracts, students } from "../../../db/schema";

const clean = (value: unknown, length = 2000) => String(value ?? "").trim().slice(0, length);

export async function GET() {
  try {
    const rows = await getDb()
      .select({ contract: studentContracts, firstName: students.firstName, lastName: students.lastName })
      .from(studentContracts)
      .leftJoin(students, eq(studentContracts.studentId, students.id))
      .orderBy(desc(studentContracts.createdAt));
    return Response.json({ contracts: rows.map(({ contract, firstName, lastName }) => ({ ...contract, studentName: [firstName, lastName].filter(Boolean).join(" ") })) });
  } catch (error) {
    console.error("contracts:get", error);
    return Response.json({ error: "Verträge konnten nicht geladen werden." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const studentId = clean(body.studentId, 80);
    const contractType = clean(body.contractType, 120) || "Ausbildungsvertrag";
    if (!studentId) return Response.json({ error: "Bitte einen Fahrschüler auswählen." }, { status: 400 });
    const db = getDb();
    const [student] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
    if (!student) return Response.json({ error: "Fahrschüler wurde nicht gefunden." }, { status: 404 });
    const now = new Date().toISOString();
    const suffix = crypto.randomUUID().slice(0, 4).toUpperCase();
    const row = {
      id: crypto.randomUUID(), contractNo: `V-${now.slice(0, 4)}-${Date.now().toString().slice(-6)}-${suffix}`,
      studentId, contractType, status: "entwurf", licenseClass: clean(body.licenseClass, 20) || student.licenseClass,
      validFrom: clean(body.validFrom, 10), validUntil: clean(body.validUntil, 10),
      amountCents: Math.max(0, Math.round(Number(body.amountCents) || 0)), note: clean(body.note),
      sentAt: "", signedAt: "", createdAt: now, updatedAt: now,
    };
    await db.insert(studentContracts).values(row);
    return Response.json({ contract: { ...row, studentName: `${student.firstName} ${student.lastName}` } }, { status: 201 });
  } catch (error) {
    console.error("contracts:post", error);
    return Response.json({ error: "Vertrag konnte nicht angelegt werden." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const id = clean(body.id, 80); const action = clean(body.action, 40);
    const db = getDb();
    const [current] = await db.select().from(studentContracts).where(eq(studentContracts.id, id)).limit(1);
    if (!current) return Response.json({ error: "Vertrag wurde nicht gefunden." }, { status: 404 });
    const now = new Date().toISOString();
    if (action === "send") {
      await db.batch([
        db.update(studentContracts).set({ status: "zur_unterschrift", sentAt: now, updatedAt: now }).where(eq(studentContracts.id, id)),
        db.insert(communicationMessages).values({
          id: crypto.randomUUID(), studentId: current.studentId, channel: "portal", direction: "ausgehend", recipient: "Fahrschüler-App",
          subject: `${current.contractType} ${current.contractNo}`, body: "Vertrag zur Prüfung und Unterschrift bereitgestellt.", status: "versendet",
          relatedContractId: current.id, sentAt: now, createdAt: now, updatedAt: now,
        }),
      ]);
    } else if (action === "sign") {
      await db.update(studentContracts).set({ status: "unterzeichnet", signedAt: now, updatedAt: now }).where(eq(studentContracts.id, id));
    } else if (action === "cancel") {
      await db.update(studentContracts).set({ status: "storniert", updatedAt: now }).where(eq(studentContracts.id, id));
    } else return Response.json({ error: "Unbekannte Vertragsaktion." }, { status: 400 });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("contracts:patch", error);
    return Response.json({ error: "Vertragsstatus konnte nicht aktualisiert werden." }, { status: 500 });
  }
}
