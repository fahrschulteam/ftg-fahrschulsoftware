import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { requirementChecks } from "../../../db/schema";

const allowedStatuses = new Set(["offen", "in_pruefung", "erledigt"]);

export async function GET() {
  try {
    const rows = await getDb().select().from(requirementChecks).orderBy(desc(requirementChecks.updatedAt));
    return Response.json({ requirements: rows });
  } catch {
    return Response.json({ requirements: [], unavailable: true });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as { requirementId?: string; status?: string; note?: string; owner?: string; dueDate?: string };
    const requirementId = payload.requirementId?.trim() ?? "";
    const status = payload.status?.trim() ?? "";
    if (!requirementId || !allowedStatuses.has(status)) {
      return Response.json({ error: "Ungültige Angaben" }, { status: 400 });
    }
    const db = getDb();
    const values = {
      status,
      note: payload.note?.trim().slice(0, 5000) ?? "",
      owner: payload.owner?.trim().slice(0, 120) ?? "",
      dueDate: payload.dueDate?.trim().slice(0, 10) ?? "",
      updatedAt: new Date().toISOString(),
    };
    const existing = await db.select({ id: requirementChecks.id }).from(requirementChecks).where(eq(requirementChecks.requirementId, requirementId)).limit(1);
    if (existing.length) {
      await db.update(requirementChecks).set(values).where(eq(requirementChecks.requirementId, requirementId));
    } else {
      await db.insert(requirementChecks).values({ requirementId, ...values });
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Speichern derzeit nicht möglich" }, { status: 500 });
  }
}
