import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { activityTemplates } from "../../../../db/schema";

function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try { const { id } = await context.params; const payload = await request.json() as Record<string, unknown>; const name = clean(payload.name, 120); const allDay = Boolean(payload.allDay); const isPrivate = Boolean(payload.isPrivate); const isPaid = isPrivate ? false : payload.isPaid !== false; const requiresProof = Boolean(payload.requiresProof); const start = allDay ? "" : clean(payload.defaultStartTime, 5); const end = allDay ? "" : clean(payload.defaultEndTime, 5); if (!name || (!allDay && (!start || !end || end <= start))) return Response.json({ error: "Bezeichnung und gültige Standardzeiten sind erforderlich." }, { status: 400 }); await getDb().update(activityTemplates).set({ name, defaultStartTime: start, defaultEndTime: end, allDay, active: payload.active !== false, isPaid, requiresProof, isPrivate, updatedAt: new Date().toISOString() }).where(eq(activityTemplates.id, id)); return Response.json({ ok: true }); }
  catch (error) { console.error("activity template update failed", error); return Response.json({ error: "Vorlage konnte nicht aktualisiert werden." }, { status: 500 }); }
}
