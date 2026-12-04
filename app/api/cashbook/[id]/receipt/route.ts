import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "../../../../../db";
import { cashEntries } from "../../../../../db/schema";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const entry = (await getDb().select({ note: cashEntries.note }).from(cashEntries).where(eq(cashEntries.id, id)).limit(1))[0];
    if (!entry) return Response.json({ error: "Kassenbuchung nicht gefunden." }, { status: 404 });
    let meta: { receiptObjectKey?: string; receiptFileName?: string; receiptContentType?: string } = {};
    try { meta = JSON.parse(entry.note || "{}"); } catch { return Response.json({ error: "Zu dieser Buchung ist kein digitaler Beleg hinterlegt." }, { status: 404 }); }
    if (!meta.receiptObjectKey) return Response.json({ error: "Zu dieser Buchung ist kein digitaler Beleg hinterlegt." }, { status: 404 });
    const object = await env.DOCUMENTS.get(meta.receiptObjectKey);
    if (!object) return Response.json({ error: "Der Beleg ist nicht mehr verfügbar." }, { status: 404 });
    return new Response(object.body, { headers: { "content-type": meta.receiptContentType || object.httpMetadata?.contentType || "application/octet-stream", "content-disposition": `inline; filename="${(meta.receiptFileName || "Beleg").replace(/["\\]/g, "_")}"`, "cache-control": "private, no-store" } });
  } catch { return Response.json({ error: "Der Beleg konnte nicht geladen werden." }, { status: 500 }); }
}
