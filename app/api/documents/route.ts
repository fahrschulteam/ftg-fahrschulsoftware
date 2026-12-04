import { desc, eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "../../../db";
import { requirementDocuments } from "../../../db/schema";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function GET(request: Request) {
  const requirementId = new URL(request.url).searchParams.get("requirementId")?.trim();
  if (!requirementId) return Response.json({ error: "Prüfpunkt fehlt" }, { status: 400 });
  try {
    const documents = await getDb().select({
      id: requirementDocuments.id,
      fileName: requirementDocuments.fileName,
      contentType: requirementDocuments.contentType,
      size: requirementDocuments.size,
      uploadedAt: requirementDocuments.uploadedAt,
    }).from(requirementDocuments).where(eq(requirementDocuments.requirementId, requirementId)).orderBy(desc(requirementDocuments.uploadedAt));
    return Response.json({ documents });
  } catch {
    return Response.json({ documents: [], error: "Dokumente derzeit nicht verfügbar" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const requirementId = String(formData.get("requirementId") ?? "").trim();
    const file = formData.get("file");
    if (!requirementId || !(file instanceof File) || file.size === 0) {
      return Response.json({ error: "Bitte eine Datei auswählen" }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return Response.json({ error: "Die Datei darf höchstens 10 MB groß sein" }, { status: 400 });
    }
    const id = crypto.randomUUID();
    const safeName = file.name.replace(/[^a-zA-Z0-9äöüÄÖÜß._ -]/g, "_").slice(0, 180) || "Dokument";
    const objectKey = `requirements/${requirementId}/${id}-${safeName}`;
    await env.DOCUMENTS.put(objectKey, file.stream(), { httpMetadata: { contentType: file.type || "application/octet-stream" } });
    try {
      await getDb().insert(requirementDocuments).values({
        id, requirementId, objectKey, fileName: safeName,
        contentType: file.type || "application/octet-stream", size: file.size,
      });
    } catch (error) {
      await env.DOCUMENTS.delete(objectKey);
      throw error;
    }
    return Response.json({ id, fileName: safeName, contentType: file.type || "application/octet-stream", size: file.size, uploadedAt: new Date().toISOString() });
  } catch {
    return Response.json({ error: "Hochladen derzeit nicht möglich" }, { status: 500 });
  }
}
