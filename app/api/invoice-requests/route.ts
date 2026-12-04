import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "../../../db";
import { cashEntries, invoiceRequests, invoices, paymentAllocations, serviceEntries, staffMembers, studentInstructors, students } from "../../../db/schema";
import { requestBalance } from "../../../lib/invoice-request-balance";

import { cashRemainders } from "@/lib/customer-credit";

async function balances(ids: string[]) {
  const db = getDb();
  if (!ids.length) return new Map<string, ReturnType<typeof requestBalance>>();
  const [cash,allocations]=await Promise.all([db.select().from(cashEntries),db.select().from(paymentAllocations)]);
  const result = new Map<string, ReturnType<typeof requestBalance>>();
  // Small batches stay below the binding limit of the production database.
  for (let offset = 0; offset < ids.length; offset += 50) {
    const batch = ids.slice(offset, offset + 50);
    const [bills, entries, paid] = await Promise.all([
      db.select().from(invoices).where(inArray(invoices.studentId, batch)),
      db.select().from(serviceEntries).where(inArray(serviceEntries.studentId, batch)),
      db.select({ invoiceId: paymentAllocations.invoiceId, amountCents: paymentAllocations.amountCents }).from(paymentAllocations).innerJoin(invoices, eq(paymentAllocations.invoiceId, invoices.id)).where(inArray(invoices.studentId, batch)),
    ]);
    for (const id of batch) result.set(id, requestBalance(bills.filter((bill) => bill.studentId === id), paid, entries.filter((entry) => entry.studentId === id), cashRemainders(id,cash,allocations).reduce((n,p)=>n+p.amountCents,0)));
  }
  return result;
}

export async function GET(request: Request) {
  try {
    const db = getDb(), staffId = new URL(request.url).searchParams.get("staffId");
    const pending = await db.select().from(invoiceRequests).where(eq(invoiceRequests.status, "offen"));
    const people = staffId
      ? await db.select({ student: students }).from(studentInstructors).innerJoin(students, eq(studentInstructors.studentId, students.id)).where(eq(studentInstructors.staffId, staffId)).then((rows) => rows.map((row) => row.student).filter((student) => student.status !== "archiviert"))
      : pending.length ? await db.select().from(students).where(inArray(students.id, pending.map((row) => row.studentId))) : [];
    const totals = await balances(people.map((student) => student.id));
    const staff = await db.select().from(staffMembers);
    return Response.json({ alerts: people.flatMap((student) => {
      const balance = totals.get(student.id)!; const row = pending.find((entry) => entry.studentId === student.id);
      if (staffId && balance.balanceCents <= 50000 && !row) return [];
      const teacher = staff.find((person) => person.id === row?.staffId);
      return [{ studentId: student.id, name: `${student.firstName} ${student.lastName}`, studentNo: student.studentNo, ...balance, requestedAt: row?.requestedAt || "", requestedBalanceCents: row?.balanceCents, requestedBy: teacher ? `${teacher.firstName} ${teacher.lastName}` : "" }];
    }).sort((a, b) => b.balanceCents - a.balanceCents) });
  } catch { return Response.json({ error: "Rechnungsanforderungen konnten nicht geladen werden." }, { status: 500 }); }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { studentId?: string; staffId?: string };
    if (!body.studentId || !body.staffId) return Response.json({ error: "Fahrschüler und Fahrlehrer fehlen." }, { status: 400 });
    const db = getDb();
    const [assignment] = await db.select().from(studentInstructors).innerJoin(students, eq(students.id, studentInstructors.studentId)).innerJoin(staffMembers, eq(staffMembers.id, studentInstructors.staffId)).where(and(eq(studentInstructors.studentId, body.studentId), eq(studentInstructors.staffId, body.staffId)));
    if (!assignment || assignment.students.status === "archiviert" || assignment.staff_members.status !== "aktiv") return Response.json({ error: "Keine aktive Zuordnung zu diesem Fahrschüler." }, { status: 403 });
    const [existing] = await db.select().from(invoiceRequests).where(eq(invoiceRequests.studentId, body.studentId));
    if (existing?.status === "offen") return Response.json({ ok: true, requestedAt: existing.requestedAt });
    const balance = (await balances([body.studentId])).get(body.studentId)!;
    if (balance.balanceCents <= 50000) return Response.json({ error: "Der aktuelle Saldo liegt nicht über 500 €." }, { status: 409 });
    const values = { studentId: body.studentId, staffId: body.staffId, status: "offen", balanceCents: balance.balanceCents, requestedAt: new Date().toISOString(), resolvedAt: "" };
    await db.insert(invoiceRequests).values(values).onConflictDoUpdate({ target: invoiceRequests.studentId, set: values, setWhere: eq(invoiceRequests.status, "erledigt") });
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Rechnung konnte nicht angefordert werden." }, { status: 500 }); }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json() as { studentId?: string; requestedAt?: string };
    if (!body.studentId || !body.requestedAt) return Response.json({ error: "Anforderung fehlt." }, { status: 400 });
    const updated = await getDb().update(invoiceRequests).set({ status: "erledigt", resolvedAt: new Date().toISOString() }).where(and(eq(invoiceRequests.studentId, body.studentId), eq(invoiceRequests.requestedAt, body.requestedAt), eq(invoiceRequests.status, "offen"))).returning();
    if (!updated.length) return Response.json({ error: "Die Anforderung wurde bereits geändert. Bitte aktualisieren." }, { status: 409 });
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Anforderung konnte nicht abgeschlossen werden." }, { status: 500 }); }
}
