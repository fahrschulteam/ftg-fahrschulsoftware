import { asc } from "drizzle-orm";
import { getDb } from "../../../db";
import { activityTemplates } from "../../../db/schema";

const defaults = [
  ["urlaub", "Urlaub", "urlaub", "", "", true], ["krankheit", "Krankheit", "krankheit", "", "", true], ["fortbildung", "Fortbildung", "fortbildung", "08:00", "16:00", false],
  ["bkf_modul", "BKF-Modul", "bkf_modul", "08:00", "16:00", false], ["bgq", "Beschleunigte Grundqualifikation", "bgq", "08:00", "15:30", false], ["gabelstapler", "Gabelstaplerkurs", "gabelstapler", "08:00", "16:00", false],
  ["ladungskran", "Ladekrankurs", "ladungskran", "08:00", "16:00", false], ["adr_basis", "ADR Basiskurs", "adr_basis", "08:00", "16:00", false], ["adr_tank", "ADR Aufbaukurs Tank", "adr_tank", "08:00", "16:00", false],
  ["adr_fortbildung", "ADR-Fortbildung", "adr_fortbildung", "08:00", "16:00", false], ["theorieunterricht", "Theorieunterricht", "theorieunterricht", "19:00", "20:30", false], ["pruefung", "Prüfungsbegleitung", "pruefung", "08:00", "12:00", false],
  ["buero", "Büro- und Verwaltungstätigkeit", "buero", "08:30", "12:30", false], ["fahrzeugpflege", "Fahrzeugpflege", "fahrzeugpflege", "08:00", "09:00", false], ["vor_nachbereitung", "Vor- und Nachbereitung", "vor_nachbereitung", "07:30", "08:00", false], ["sonstiges", "Sonstige Tätigkeit", "sonstiges", "08:00", "09:00", false],
] as const;

function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

async function ensureDefaults() {
  const db = getDb();
  const rows = defaults.map((item, index) => ({ id: item[0], name: item[1], type: item[2], defaultStartTime: item[3], defaultEndTime: item[4], allDay: item[5], active: true, sortOrder: index + 1 }));
  // D1 limits the number of bound values per statement. Keep the seed inserts bounded.
  for (let index = 0; index < rows.length; index += 8) {
    await db.insert(activityTemplates).values(rows.slice(index, index + 8)).onConflictDoNothing();
  }
}

export async function GET() {
  try { await ensureDefaults(); const rows = await getDb().select().from(activityTemplates).orderBy(asc(activityTemplates.sortOrder), asc(activityTemplates.name)); return Response.json({ templates: rows }); }
  catch (error) { console.error("activity template loading failed", error); return Response.json({ templates: [], error: "Tätigkeitsvorlagen konnten nicht geladen werden." }, { status: 500 }); }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>;
    const name = clean(payload.name, 120); const allDay = Boolean(payload.allDay); const isPrivate = Boolean(payload.isPrivate); const isPaid = isPrivate ? false : payload.isPaid !== false; const requiresProof = Boolean(payload.requiresProof);
    const start = allDay ? "" : clean(payload.defaultStartTime, 5); const end = allDay ? "" : clean(payload.defaultEndTime, 5);
    if (!name || (!allDay && (!start || !end || end <= start))) return Response.json({ error: "Bezeichnung und gültige Standardzeiten sind erforderlich." }, { status: 400 });
    const db = getDb(); const existing = await db.select({ sortOrder: activityTemplates.sortOrder }).from(activityTemplates).orderBy(asc(activityTemplates.sortOrder));
    const sortOrder = existing.reduce((highest, item) => Math.max(highest, item.sortOrder), 0) + 1;
    const id = `custom-${crypto.randomUUID()}`;
    await db.insert(activityTemplates).values({ id, name, type: "sonstiges", defaultStartTime: start, defaultEndTime: end, allDay, active: true, isPaid, requiresProof, isPrivate, sortOrder, updatedAt: new Date().toISOString() });
    return Response.json({ ok: true, id }, { status: 201 });
  } catch (error) { console.error("activity template creation failed", error); return Response.json({ error: "Vorlage konnte nicht gespeichert werden." }, { status: 500 }); }
}
