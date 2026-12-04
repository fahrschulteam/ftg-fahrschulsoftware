import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { acceptanceTests } from "../../../db/schema";

const allowedStatuses = new Set(["nicht_gestartet", "in_pruefung", "bestanden", "fehler"]);

export async function GET() {
  try {
    const tests = await getDb().select().from(acceptanceTests).orderBy(desc(acceptanceTests.updatedAt));
    return Response.json({ tests });
  } catch {
    return Response.json({ tests: [], unavailable: true });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as { testId?: string; status?: string; owner?: string; note?: string };
    const testId = payload.testId?.trim() ?? "";
    const status = payload.status?.trim() ?? "";
    if (!testId || !allowedStatuses.has(status)) return Response.json({ error: "Ungültige Angaben" }, { status: 400 });
    const values = {
      status, owner: payload.owner?.trim().slice(0, 120) ?? "",
      note: payload.note?.trim().slice(0, 5000) ?? "", updatedAt: new Date().toISOString(),
    };
    const db = getDb();
    const existing = await db.select({ id: acceptanceTests.id }).from(acceptanceTests).where(eq(acceptanceTests.testId, testId)).limit(1);
    if (existing.length) await db.update(acceptanceTests).set(values).where(eq(acceptanceTests.testId, testId));
    else await db.insert(acceptanceTests).values({ testId, ...values });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Speichern derzeit nicht möglich" }, { status: 500 });
  }
}
