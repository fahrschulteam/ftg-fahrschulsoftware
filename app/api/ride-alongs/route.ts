import { addRideAlong, removeRideAlong, rideAlongCandidates, rideAlongsEnabled, rideAlongsForAppointment, rideAlongsForStudent, signRideAlong, setRideAlongsEnabled } from "@/lib/ride-alongs";

// Beifahrten in Bildungsmaßnahmen (Verwaltung). Die Fahrlehrer-App greift über /api/mobile/driver mit Eigentumsprüfung zu.
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const actor = (r: Request) => r.headers.get("oai-authenticated-user-email")?.trim().toLowerCase() || r.headers.get("x-ftg-actor") || "Verwaltung";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url), enabled = await rideAlongsEnabled();
    if (url.searchParams.has("settings")) return json({ enabled });
    if (!enabled) return json({ enabled: false, rideAlongs: [], candidates: [] });
    const appointmentId = url.searchParams.get("appointmentId"), studentId = url.searchParams.get("studentId"), query = url.searchParams.get("candidates");
    if (query !== null) return json({ enabled, candidates: await rideAlongCandidates(query) });
    if (appointmentId) return json({ enabled, rideAlongs: await rideAlongsForAppointment(appointmentId) });
    if (studentId) return json({ enabled, ...(await rideAlongsForStudent(studentId, url.searchParams.has("signatures"))) });
    return json({ error: "Fahrstunde oder Schüler fehlt." }, 400);
  } catch { return json({ error: "Beifahrten konnten nicht geladen werden." }, 500); }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { appointmentId?: string; studentId?: string; enabled?: boolean };
    if (typeof body.enabled === "boolean") { await setRideAlongsEnabled(body.enabled); return json({ ok: true, enabled: body.enabled }); }
    if (!body.appointmentId || !body.studentId) return json({ error: "Fahrstunde und Beifahrer auswählen." }, 400);
    const result = await addRideAlong(body.appointmentId, body.studentId, actor(request));
    return "error" in result ? json({ error: result.error }, result.status) : json({ ok: true, rideAlongs: await rideAlongsForAppointment(body.appointmentId) });
  } catch { return json({ error: "Beifahrer konnte nicht eingetragen werden." }, 500); }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json() as { id?: string; signature?: string };
    if (!body.id) return json({ error: "Beifahrt fehlt." }, 400);
    const result = await signRideAlong(body.id, String(body.signature || ""));
    return "error" in result ? json({ error: result.error }, result.status) : json({ ok: true });
  } catch { return json({ error: "Unterschrift konnte nicht gespeichert werden." }, 500); }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json() as { id?: string };
    if (!body.id) return json({ error: "Beifahrt fehlt." }, 400);
    const result = await removeRideAlong(body.id);
    return "error" in result ? json({ error: result.error }, result.status) : json({ ok: true });
  } catch { return json({ error: "Beifahrer konnte nicht entfernt werden." }, 500); }
}
