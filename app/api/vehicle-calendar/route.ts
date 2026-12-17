import { rawDb } from "@/db";
import { addFuel, deleteBlock, deleteBooking, fuelEntries, saveBlock, saveBooking, vehicleCalendar, vehicleDocuments } from "@/lib/vehicle-calendar";

// Fahrzeugkalender (Verwaltung). Die Fahrlehrer-App greift über /api/mobile/driver mit Eigentumsprüfung zu.
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const actor = (r: Request) => r.headers.get("oai-authenticated-user-email")?.trim().toLowerCase() || r.headers.get("x-ftg-actor") || "Verwaltung";
async function staffById(id: string) {
  if (!id) return null;
  const row = await rawDb().prepare("SELECT id, first_name, last_name FROM staff_members WHERE id = ?").bind(id).first<{ id: string; first_name: string; last_name: string }>();
  return row ? { id: row.id, name: `${row.first_name} ${row.last_name}`.trim() } : null;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const fuel = url.searchParams.get("fuel"), documents = url.searchParams.get("documents");
    if (fuel) return json({ entries: await fuelEntries(fuel) });
    if (documents) return json({ documents: await vehicleDocuments(documents) });
    const from = url.searchParams.get("from") || "", to = url.searchParams.get("to") || "";
    return json(await vehicleCalendar(from, to));
  } catch (error) { return json({ error: error instanceof Error && error.message.includes("Zeitraum") ? error.message : "Fahrzeugkalender konnte nicht geladen werden." }, 500); }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    if (body.kind === "block") { const r = await saveBlock(body, actor(request)); return r.ok ? json(r) : json({ error: r.error }, r.status); }
    if (body.kind === "fuel") { const staff = await staffById(String(body.staffId || "")); const r = await addFuel(body, staff?.name || "Büro", actor(request)); return r.ok ? json(r) : json({ error: r.error }, r.status); }
    const staff = await staffById(String(body.staffId || ""));
    if (!staff) return json({ error: "Bitte den Fahrlehrer auswählen." }, 400);
    const r = await saveBooking(body, staff, actor(request));
    return r.ok ? json(r) : json({ error: r.error }, r.status);
  } catch { return json({ error: "Eintrag konnte nicht gespeichert werden." }, 500); }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const staff = await staffById(String(body.staffId || ""));
    if (!staff) return json({ error: "Bitte den Fahrlehrer auswählen." }, 400);
    const r = await saveBooking(body, staff, actor(request), String(body.id || ""));
    return r.ok ? json(r) : json({ error: r.error }, r.status);
  } catch { return json({ error: "Buchung konnte nicht geändert werden." }, 500); }
}

export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url), id = url.searchParams.get("id") || "";
    if (!id) return json({ error: "Eintrag fehlt." }, 400);
    if (url.searchParams.get("kind") === "block") await deleteBlock(id); else await deleteBooking(id);
    return json({ ok: true });
  } catch { return json({ error: "Eintrag konnte nicht gelöscht werden." }, 500); }
}
