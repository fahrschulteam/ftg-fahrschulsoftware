import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url); const entityId = url.searchParams.get("entityId"); const offset = Math.max(0, Math.min(100000, Number(url.searchParams.get("offset")) || 0));
    const base = getDb().select().from(auditLogs);
    const rows = entityId ? await base.where(eq(auditLogs.entityId, entityId)).orderBy(desc(auditLogs.createdAt)).limit(101).offset(offset) : await base.orderBy(desc(auditLogs.createdAt)).limit(101).offset(offset);
    return Response.json({ logs: rows.slice(0,100).map(row => ({ ...row, details: JSON.parse(row.details || "{}") })), hasMore: rows.length > 100 });
  } catch { return Response.json({ error: "Änderungsprotokoll konnte nicht geladen werden." }, { status: 500 }); }
}
