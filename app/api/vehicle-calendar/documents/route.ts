import { env } from "cloudflare:workers";
import { rawDb } from "@/db";

// Fahrzeug-Dokumente (Fahrzeugschein, Datenblatt, TÜV-Bericht …). Dateien liegen im R2-Speicher DOCUMENTS.
const MAX = 15 * 1024 * 1024;
const KINDS = new Set(["zulassung", "datenblatt", "tuev", "versicherung", "sonstiges"]);
const actor = (r: Request) => r.headers.get("oai-authenticated-user-email")?.trim().toLowerCase() || r.headers.get("x-ftg-actor") || "Verwaltung";

export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id") || "";
    const row = await rawDb().prepare("SELECT object_key, file_name, content_type FROM vehicle_documents WHERE id = ?").bind(id).first<{ object_key: string; file_name: string; content_type: string }>();
    if (!row) return Response.json({ error: "Dokument nicht gefunden." }, { status: 404 });
    const object = await env.DOCUMENTS.get(row.object_key);
    if (!object) return Response.json({ error: "Datei nicht gefunden." }, { status: 404 });
    return new Response(object.body, { headers: { "content-type": row.content_type, "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.file_name)}`, "cache-control": "private, no-store" } });
  } catch { return Response.json({ error: "Dokument konnte nicht geladen werden." }, { status: 500 }); }
}

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const vehicleId = String(form.get("vehicleId") ?? "").trim(), kindRaw = String(form.get("kind") ?? "sonstiges"), file = form.get("file");
    const kind = KINDS.has(kindRaw) ? kindRaw : "sonstiges";
    if (!vehicleId || !(file instanceof File) || file.size === 0) return Response.json({ error: "Bitte Fahrzeug und Datei auswählen." }, { status: 400 });
    if (file.size > MAX) return Response.json({ error: "Die Datei darf höchstens 15 MB groß sein." }, { status: 400 });
    const exists = await rawDb().prepare("SELECT id FROM vehicles WHERE id = ?").bind(vehicleId).first();
    if (!exists) return Response.json({ error: "Fahrzeug nicht gefunden." }, { status: 404 });
    const id = crypto.randomUUID(), name = file.name.replace(/[^a-zA-Z0-9äöüÄÖÜß._ -]/g, "_").slice(0, 180) || "Dokument";
    const key = `vehicles/${vehicleId}/${id}-${name}`, type = file.type || "application/octet-stream";
    await env.DOCUMENTS.put(key, file.stream(), { httpMetadata: { contentType: type } });
    try {
      await rawDb().prepare("INSERT INTO vehicle_documents (id, vehicle_id, kind, file_name, object_key, content_type, size, uploaded_by) VALUES (?,?,?,?,?,?,?,?)").bind(id, vehicleId, kind, name, key, type, file.size, actor(request)).run();
    } catch (error) { await env.DOCUMENTS.delete(key); throw error; }
    return Response.json({ ok: true, id });
  } catch { return Response.json({ error: "Hochladen derzeit nicht möglich." }, { status: 500 }); }
}

export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id") || "";
    const row = await rawDb().prepare("SELECT object_key FROM vehicle_documents WHERE id = ?").bind(id).first<{ object_key: string }>();
    if (!row) return Response.json({ error: "Dokument nicht gefunden." }, { status: 404 });
    await rawDb().prepare("DELETE FROM vehicle_documents WHERE id = ?").bind(id).run();
    await env.DOCUMENTS.delete(row.object_key);
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Dokument konnte nicht gelöscht werden." }, { status: 500 }); }
}
