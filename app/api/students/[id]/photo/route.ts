import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { students } from "../../../../../db/schema";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try { const { id } = await params; const [student] = await getDb().select().from(students).where(eq(students.id, id)); const key = student && JSON.parse(student.data || "{}").photoObjectKey; if (!key) return new Response(null, { status: 404 }); const photo = await env.DOCUMENTS.get(key); if (!photo) return new Response(null, { status: 404 }); return new Response(photo.body, { headers: { "content-type": photo.httpMetadata?.contentType || "image/jpeg", "cache-control": "private, no-cache", "x-content-type-options": "nosniff" } }); }
  catch { return new Response(null, { status: 500 }); }
}
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { const { id } = await params; const db = getDb(); const [student] = await db.select().from(students).where(eq(students.id, id)); if (!student) return Response.json({ error: "Fahrschüler fehlt." }, { status: 404 }); const form = await request.formData(); const file = form.get("photo"); if (!(file instanceof File) || file.size > 5_000_000) return Response.json({ error: "Bitte ein JPEG- oder PNG-Foto bis 5 MB auswählen." }, { status: 400 }); const bytes = new Uint8Array(await file.arrayBuffer()); const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255; const png = bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71; if (!jpeg && !png) return Response.json({ error: "Nur JPEG und PNG sind erlaubt." }, { status: 400 }); const key = `students/${id}/photo-${crypto.randomUUID()}`; await env.DOCUMENTS.put(key, bytes, { httpMetadata: { contentType: jpeg ? "image/jpeg" : "image/png" } }); const data = JSON.parse(student.data || "{}"); const previous = data.photoObjectKey; data.photoObjectKey = key; await db.update(students).set({ data: JSON.stringify(data), updatedAt: new Date().toISOString() }).where(eq(students.id, id)); if (previous) await env.DOCUMENTS.delete(previous); return Response.json({ ok: true }); }
  catch { return Response.json({ error: "Foto konnte nicht gespeichert werden." }, { status: 500 }); }
}
