// Mitarbeiter-Abgleich: Die Fahrschulverwaltung (Supabase) ist führend für Neuanlage, Name, E-Mail, Telefon, Rolle,
// Standort, Ausbildungsklassen, Monatsstunden und Austritt (archiviert → inaktiv). Leere Werte überschreiben nichts.
// Nur Geräte, Qualifikationen und Notizen bleiben in der Schülerverwaltung.
// Aufruf über /api/automation/staff-sync – bei jeder Änderung in der Fahrschulverwaltung und täglich komplett.
import { rawDb } from "@/db";

type D1 = ReturnType<typeof rawDb>;
export type VerwaltungStaff = { id: string; vorname?: string | null; nachname?: string | null; rolle?: string | null; status?: string | null; email?: string | null; telefon?: string | null; klassen?: unknown; ausbildungsklassen?: unknown; monatsstunden?: number | string | null; standort?: string | null };
export const MONTH_WORKDAYS = 25;
export type StaffSyncReport = { at: string; received: number; created: string[]; updated: string[]; skipped: number; enabled: boolean };

export const STAFF_SYNC_KEY = "staff_sync_enabled";
export const STAFF_SYNC_LAST = "staff_sync_last";
const clean = (v: unknown, max = 180) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const norm = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export const mapRole = (role: string) => (/^fahrlehrer/i.test(role) ? "Fahrlehrer" : role || "Fahrlehrer");
const BRANCHES: Record<string, string> = { darme: "Darme · Hauptstelle", bramsche: "Bramsche (Lingen)", emsbueren: "Emsbüren", emsbüren: "Emsbüren", "lingen-city": "Lingen-City", city: "Lingen-City", sandberge: "Lingen-City", dalum: "Dalum" };

/** Ausbildungsklassen (feine Liste aus der Fahrschulverwaltung), Schreibweisen vereinheitlicht. */
export function fineClasses(raw: VerwaltungStaff) {
  const list = Array.isArray(raw.ausbildungsklassen) ? raw.ausbildungsklassen : [];
  const fix: Record<string, string> = { "B 196": "B196", "ADR Basiskurs": "ADR-Basis" };
  return [...new Set(list.map((x) => clean(x, 60)).filter(Boolean).map((x) => fix[x] || x))];
}
/** Monatsstunden à 45 Min. → Minuten pro Arbeitstag (25 Arbeitstage im Monat). */
export function dailyMinutes(raw: VerwaltungStaff) {
  const h = Number(raw.monatsstunden);
  return Number.isFinite(h) && h > 0 && h <= 400 ? Math.round((h * 45) / MONTH_WORKDAYS) : 0;
}
export async function staffSyncEnabled(db: D1 = rawDb()) {
  try { const row = await db.prepare("SELECT value FROM app_settings WHERE key = ?").bind(STAFF_SYNC_KEY).first<{ value: string }>(); return row?.value !== "false"; } catch { return true; }
}
export async function setStaffSyncEnabled(enabled: boolean, db: D1 = rawDb()) {
  await db.prepare("INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(STAFF_SYNC_KEY, enabled ? "true" : "false", new Date().toISOString()).run();
}
export async function lastStaffSync(db: D1 = rawDb()): Promise<StaffSyncReport | null> {
  try { const row = await db.prepare("SELECT value FROM app_settings WHERE key = ?").bind(STAFF_SYNC_LAST).first<{ value: string }>(); return row ? JSON.parse(row.value) : null; } catch { return null; }
}

export async function syncStaff(rows: VerwaltungStaff[], db: D1 = rawDb(), now = new Date()): Promise<StaffSyncReport> {
  const at = now.toISOString();
  const report: StaffSyncReport = { at, received: rows.length, created: [], updated: [], skipped: 0, enabled: await staffSyncEnabled(db) };
  if (!report.enabled) return report;
  const staff = (await db.prepare("SELECT id, employee_no, first_name, last_name, role, email, phone, status, branches, license_classes, daily_target_minutes FROM staff_members").all<Record<string, string>>()).results || [];
  const links = new Map(((await db.prepare("SELECT staff_id, verwaltung_id FROM staff_links").all<{ staff_id: string; verwaltung_id: string }>()).results || []).map((l) => [l.verwaltung_id, l.staff_id]));
  const linkedStaff = new Set(links.values());
  let nextNo = Math.max(0, ...staff.map((s) => Number(/^MA-(\d+)$/.exec(s.employee_no || "")?.[1] || 0))) + 1;
  for (const raw of rows) {
    const vid = clean(raw.id, 80), first = clean(raw.vorname, 80), last = clean(raw.nachname, 80);
    const archived = clean(raw.status, 30) === "archiviert";
    if (!vid || !first || !last) { report.skipped++; continue; }
    const name = `${first} ${last}`, role = mapRole(clean(raw.rolle, 80)), email = clean(raw.email, 180), phone = clean(raw.telefon, 80);
    let target = staff.find((s) => s.id === (links.get(vid) || vid));
    if (!target) target = staff.find((s) => !linkedStaff.has(s.id) && norm(`${s.first_name} ${s.last_name}`) === norm(name));
    // Ausgetretene werden nicht neu angelegt; bestehende werden unten auf „inaktiv“ gesetzt.
    if (!target && archived) { report.skipped++; continue; }
    if (!target) {
      const classes = fineClasses(raw);
      const branch = BRANCHES[norm(clean(raw.standort, 60))] || "";
      const employeeNo = `MA-${String(nextNo++).padStart(4, "0")}`;
      await db.batch([
        db.prepare("INSERT INTO staff_members (id, employee_no, first_name, last_name, role, email, phone, branches, license_classes, qualifications, status, note, daily_target_minutes) VALUES (?,?,?,?,?,?,?,?,?,'[]','aktiv',?,?)")
          .bind(vid, employeeNo, first, last, role, email, phone, JSON.stringify(branch ? [branch] : []), JSON.stringify(classes), `Aus der Fahrschulverwaltung übernommen (${at.slice(0, 10)})`, dailyMinutes(raw) || 450),
        db.prepare("INSERT INTO staff_links (staff_id, verwaltung_id) VALUES (?, ?) ON CONFLICT(verwaltung_id) DO NOTHING").bind(vid, vid),
      ]);
      staff.push({ id: vid, employee_no: employeeNo, first_name: first, last_name: last, role, email, phone }); linkedStaff.add(vid); links.set(vid, vid);
      report.created.push(name);
      continue;
    }
    if (!links.has(vid)) { await db.prepare("INSERT INTO staff_links (staff_id, verwaltung_id) VALUES (?, ?) ON CONFLICT(staff_id) DO NOTHING").bind(target.id, vid).run(); links.set(vid, target.id); linkedStaff.add(target.id); }
    const changes: string[] = [];
    const branch = BRANCHES[norm(clean(raw.standort, 60))] || "", classes = fineClasses(raw), minutes = dailyMinutes(raw);
    const next = { first_name: first, last_name: last, role, email: email || target.email, phone: phone || target.phone,
      status: archived ? "inaktiv" : target.status === "inaktiv" ? "aktiv" : target.status || "aktiv",
      branches: branch ? JSON.stringify([branch]) : target.branches || "[]",
      license_classes: classes.length ? JSON.stringify(classes) : target.license_classes || "[]",
      daily_target_minutes: String(minutes || target.daily_target_minutes || 450) };
    for (const [key, label] of [["first_name", "Vorname"], ["last_name", "Nachname"], ["role", "Rolle"], ["email", "E-Mail"], ["phone", "Telefon"], ["status", "Status"], ["branches", "Standort"], ["license_classes", "Klassen"], ["daily_target_minutes", "Monatsstunden"]] as const) if (String(target[key] ?? "") !== String(next[key])) changes.push(label);
    if (!changes.length) continue;
    const oldName = `${target.first_name} ${target.last_name}`, renamed = oldName !== name;
    const statements = [db.prepare("UPDATE staff_members SET first_name=?, last_name=?, role=?, email=?, phone=?, status=?, branches=?, license_classes=?, daily_target_minutes=?, updated_at=? WHERE id=?").bind(next.first_name, next.last_name, next.role, next.email, next.phone, next.status, next.branches, next.license_classes, Number(next.daily_target_minutes), at, target.id)];
    // Termine und Fahrzeugbuchungen verweisen über den Namen auf den Fahrlehrer: beim Umbenennen mitziehen.
    if (renamed) statements.push(db.prepare("UPDATE appointments SET instructor=? WHERE instructor=?").bind(name, oldName), db.prepare("UPDATE vehicle_bookings SET staff_name=? WHERE staff_id=? OR staff_name=?").bind(name, target.id, oldName));
    await db.batch(statements);
    Object.assign(target, next);
    report.updated.push(`${name} (${changes.join(", ")})`);
  }
  await db.prepare("INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(STAFF_SYNC_LAST, JSON.stringify(report), at).run();
  return report;
}
