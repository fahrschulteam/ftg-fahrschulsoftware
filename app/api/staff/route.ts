import { asc, desc } from "drizzle-orm";
import { getDb } from "../../../db";
import { staffMembers, appSettings } from "../../../db/schema";
import { approvedMasterRead } from "../../../lib/approved-master-read";
import { rawDb } from "@/db";
import { staffSyncEnabled } from "@/lib/staff-sync";

function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function list(value: unknown) { return Array.isArray(value) ? value.map((item) => clean(item, 120)).filter(Boolean) : clean(value, 1000).split(",").map((item) => item.trim()).filter(Boolean); }
function parseList(value: string) { try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch { return []; } }

// Mitarbeiter, deren Stammdaten aus der Fahrschulverwaltung kommen (nur solange der Abgleich eingeschaltet ist).
async function staffLinkedIds(){try{if(!(await staffSyncEnabled()))return new Set<string>();const r=await rawDb().prepare("SELECT staff_id FROM staff_links").all<{staff_id:string}>();return new Set((r.results||[]).map(x=>x.staff_id));}catch{return new Set<string>();}}
export async function GET(request?: Request) {
  if (request && new URL(request.url).searchParams.has("scope")) return approvedMasterRead(request, "staff");
  try {
    const rows = await getDb().select().from(staffMembers).orderBy(asc(staffMembers.lastName), asc(staffMembers.firstName));
    const preferences=await getDb().select().from(appSettings);
    const enabled=new Set(preferences.filter(p=>{try{return p.key.startsWith("mobile:")&&JSON.parse(p.value).logbookEnabled===true;}catch{return false;}}).map(p=>p.key.slice(7)));
    const linked=await staffLinkedIds(); return Response.json({ staff: rows.map((row) => ({ ...row, synced: linked.has(row.id), logbookEnabled: enabled.has(row.id), branches: parseList(row.branches), licenseClasses: parseList(row.licenseClasses), qualifications: parseList(row.qualifications) })) });
  } catch { return Response.json({ staff: [], unavailable: true }); }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>; const firstName = clean(payload.firstName, 100); const lastName = clean(payload.lastName, 100);
    if (!firstName || !lastName) return Response.json({ error: "Vor- und Nachname sind erforderlich." }, { status: 400 });
    const db = getDb(); const id = crypto.randomUUID(); const now = new Date().toISOString();
    const latest = await db.select({ employeeNo: staffMembers.employeeNo }).from(staffMembers).orderBy(desc(staffMembers.employeeNo)).limit(1);
    const previous = Number(latest[0]?.employeeNo?.replace(/\D/g, "") || "0"); const employeeNo = clean(payload.employeeNo, 30) || `MA-${String(previous + 1).padStart(4, "0")}`;
    await db.insert(staffMembers).values({ id, employeeNo, firstName, lastName, role: clean(payload.role, 80) || "Fahrlehrer", email: clean(payload.email, 180), phone: clean(payload.phone, 80), branches: JSON.stringify(list(payload.branches)), licenseClasses: JSON.stringify(list(payload.licenseClasses)), qualifications: JSON.stringify(list(payload.qualifications)), status: clean(payload.status, 30) || "aktiv", dailyTargetMinutes: Math.max(0, Math.min(1440, Number(payload.dailyTargetMinutes) || 450)), note: clean(payload.note, 2000), createdAt: now, updatedAt: now });
    return Response.json({ ok: true, id, employeeNo }, { status: 201 });
  } catch (error) { const message = String(error); return Response.json({ error: message.includes("UNIQUE") ? "Personalnummer oder Mitarbeiter ist bereits vorhanden." : "Mitarbeiter konnte nicht gespeichert werden." }, { status: 500 }); }
}
