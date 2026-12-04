import { eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { importRunItems, importRuns, students } from "../../../../../db/schema";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const db = getDb();
    const [run] = await db.select().from(importRuns).where(eq(importRuns.id, id)).limit(1);
    if (!run) return Response.json({ error: "Importlauf nicht gefunden." }, { status: 404 });
    if (run.status === "rolled_back") return Response.json({ error: "Dieser Import wurde bereits zurückgenommen." }, { status: 409 });
    if (run.status !== "completed") return Response.json({ error: "Nur abgeschlossene Importläufe können zurückgenommen werden." }, { status: 409 });

    const items = await db.select().from(importRunItems).where(eq(importRunItems.runId, id));
    let removed = 0;
    let skipped = 0;
    for (const item of items.filter((entry) => entry.status === "created" && entry.recordId)) {
      const [student] = await db.select().from(students).where(eq(students.id, item.recordId as string)).limit(1);
      if (!student) continue;
      let data: Record<string, unknown> = {};
      try { data = JSON.parse(student.data || "{}"); } catch { data = {}; }
      const unchanged = data.importRunId === id && student.updatedAt === item.createdAt;
      if (!unchanged) {
        skipped += 1;
        continue;
      }
      await db.delete(students).where(eq(students.id, student.id));
      removed += 1;
    }
    const rolledBackAt = new Date().toISOString();
    await db.update(importRuns).set({ status: "rolled_back", rolledBackCount: removed, rolledBackAt }).where(eq(importRuns.id, id));
    return Response.json({ ok: true, removed, skipped });
  } catch (error) {
    console.error("import rollback failed", error);
    return Response.json({ error: "Der Import konnte nicht zurückgenommen werden." }, { status: 500 });
  }
}
