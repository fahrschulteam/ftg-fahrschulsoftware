import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "../../../../db";
import { requirementDocuments } from "../../../../db/schema";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const [document] = await getDb().select().from(requirementDocuments).where(eq(requirementDocuments.id, id)).limit(1);
    if (!document) return new Response("Dokument nicht gefunden", { status: 404 });
    const object = await env.DOCUMENTS.get(document.objectKey);
    if (!object) return new Response("Dokument nicht gefunden", { status: 404 });
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(document.fileName)}`);
    headers.set("content-length", String(document.size));
    return new Response(object.body, { headers });
  } catch {
    return new Response("Download derzeit nicht möglich", { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const [document] = await db.select().from(requirementDocuments).where(eq(requirementDocuments.id, id)).limit(1);
    if (!document) return Response.json({ ok: true });
    await env.DOCUMENTS.delete(document.objectKey);
    await db.delete(requirementDocuments).where(eq(requirementDocuments.id, id));
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Löschen derzeit nicht möglich" }, { status: 500 });
  }
}
