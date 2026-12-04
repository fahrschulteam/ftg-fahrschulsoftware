import { normalizeMobilePreferences, type MobilePreferences } from "@/lib/mobile-preferences";
import { smsConfigured } from "@/lib/appointment-sms";
import { and,desc,eq,gte,lt } from "drizzle-orm";
import { getDb } from "../../../../db";
import { appSettings, staffMembers, auditLogs } from "../../../../db/schema";
export async function GET(request: Request) {
  try {
    const staffId = new URL(request.url).searchParams.get("staffId") || "";
    const db = getDb();
    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, `mobile:${staffId}`));
    const prefix = `sms:appointment:${staffId}:`;
    const [notice] = staffId ? await db.select().from(appSettings).where(and(gte(appSettings.key,prefix),lt(appSettings.key,prefix+'\uffff'))).orderBy(desc(appSettings.updatedAt)).limit(1) : [];
    const arrivalPrefix = `sms:arrival:${staffId}:`;
    const [arrivalNotice] = staffId ? await db.select().from(appSettings).where(and(gte(appSettings.key,arrivalPrefix),lt(appSettings.key,arrivalPrefix+'\uffff'))).orderBy(desc(appSettings.updatedAt)).limit(1) : [];
    return Response.json({ smsLastArrivalNotice: arrivalNotice ? {...JSON.parse(arrivalNotice.value),updatedAt:arrivalNotice.updatedAt} : null, preferences: JSON.parse(row?.value || "{}"), smsConfigured: smsConfigured(), smsLastNotice: notice ? {...JSON.parse(notice.value),updatedAt:notice.updatedAt} : null });
  }
  catch { return Response.json({ error: "Voreinstellungen nicht verfügbar." }, { status: 500 }); }
}
export async function PUT(request: Request) {
  try { const body = await request.json() as Partial<MobilePreferences> & {staffId: string}; const db = getDb(); const [staff] = await db.select().from(staffMembers).where(eq(staffMembers.id, body.staffId)); if (!staff) return Response.json({ error: "Fahrlehrer fehlt." }, { status: 404 });
    const ink = body.instructorSignature || ""; if (ink && (ink.length > 200000 || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(ink))) return Response.json({ error: "Ungültige Unterschrift." }, { status: 400 });
    const [previous] = await db.select().from(appSettings).where(eq(appSettings.key, `mobile:${staff.id}`));
    const old = JSON.parse(previous?.value || "{}");
    const enabled = body.logbookEnabled === undefined ? old.logbookEnabled === true : body.logbookEnabled === true;
    const value = JSON.stringify(normalizeMobilePreferences({...old,...body,instructorSignature:ink,logbookEnabled:enabled}));
    await db.batch([db.insert(appSettings).values({ key: `mobile:${staff.id}`, value }).onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: new Date().toISOString() } }),...(enabled!==(old.logbookEnabled===true)?[db.insert(auditLogs).values({id:crypto.randomUUID(),entityType:"Fahrtenbuch",entityId:staff.id,action:enabled?"aktiviert":"deaktiviert",summary:`Fahrtenbuch ${enabled?"aktiviert":"deaktiviert"}`,details:JSON.stringify({before:old.logbookEnabled===true,after:enabled}),actor:`${staff.firstName} ${staff.lastName}`,createdAt:new Date().toISOString()})]:[])]); return Response.json({ ok: true });
  } catch { return Response.json({ error: "Voreinstellungen konnten nicht gespeichert werden." }, { status: 500 }); }
}
