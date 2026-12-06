import { rawDb } from "@/db";
import { auditActor, writeAuditLog } from "@/lib/audit-log";
import { discountLabel, discountScope, normalizeDiscounts, usedDiscounts } from "@/lib/discounts";

async function load(id: string) {
  const db = rawDb();
  const row = await db.prepare("SELECT data FROM students WHERE id=?").bind(id).first<{ data: string }>();
  if (!row) return null;
  const data = JSON.parse(row.data || "{}") as Record<string, unknown>;
  const invoices = (await db.prepare("SELECT items FROM invoices WHERE student_id=? AND status<>'storniert'").bind(id).all<{ items: string }>()).results;
  return { data, used: usedDiscounts(invoices.map((r) => r.items)) };
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const current = await load(id);
  if (!current) return Response.json({ error: "Fahrschüler nicht gefunden." }, { status: 404 });
  return Response.json({ discounts: normalizeDiscounts(current.data.discounts), used: Object.fromEntries(current.used) });
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const payload = await request.json() as { discounts?: unknown };
    let discounts;
    try { discounts = normalizeDiscounts(payload.discounts, true); } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
    const current = await load(id);
    if (!current) return Response.json({ error: "Fahrschüler nicht gefunden." }, { status: 404 });
    const before = normalizeDiscounts(current.data.discounts);
    current.data.discounts = discounts;
    await rawDb().prepare("UPDATE students SET data=?, updated_at=? WHERE id=?").bind(JSON.stringify(current.data), new Date().toISOString(), id).run();
    const text = (list: typeof discounts) => list.map((d) => `${discountLabel(d)} ${discountScope(d)}${d.active ? "" : " (beendet)"}`).join("; ") || "kein Rabatt";
    await writeAuditLog({ entityType: "student", entityId: id, action: "discount-changed", summary: `Rabatt geändert: ${text(discounts)}`, actor: auditActor(request), details: { before: text(before), after: text(discounts) } });
    return Response.json({ ok: true, discounts, used: Object.fromEntries(current.used) });
  } catch { return Response.json({ error: "Rabatt konnte nicht gespeichert werden." }, { status: 500 }); }
}
