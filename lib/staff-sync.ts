// Mitarbeiter-Abgleich: Die Fahrschulverwaltung (Supabase) ist führend für Neuanlage, Name, E-Mail, Telefon
// und Rolle. Klassen, Monatsstunden, Standorte, Geräte und Status (Austritte) pflegt die Schülerverwaltung.
// Aufruf über /api/automation/staff-sync – bei jeder Änderung in der Fahrschulverwaltung und täglich komplett.
import { rawDb } from "@/db";

type D1 = ReturnType<typeof rawDb>;
export type VerwaltungStaff = { id: string; vorname?: string | null; nachname?: string | null; rolle?: string | null; status?: string | null; email?: string | null; telefon?: string | null; klassen?: unknown; standort?: string | null };
export type StaffSyncReport = { at: string; received: number; created: string[]; updated: string[]; skipped: number; enabled: boolean };

export const STAFF_SYNC_KEY = "staff_sync_enabled";
export const STAFF_SYNC_LAST = "staff_sync_last";
const clean = (v: unknown, max = 180) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const norm = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export const mapRole = (role: string) => (/^fahrlehrer/i.test(role) ? "Fahrlehrer" : role || "Fahrlehrer");
const BRANCHES: Record<string, string> = { darme: "Darme · Hauptstelle", bramsche: "Bramsche (Lingen)", emsbueren: "Emsbüren", emsbüren: "Emsbüren", "lingen-city": "Lingen-City", city: "Lingen-City", sandberge: "Lingen-City", dalum: "Dalum" };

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
  const staff = (await db.prepare("SELECT id, employee_no, first_name, last_name, role, email, phone FROM staff_members").all<Record<string, string>>()).results || [];
  const links = new Map(((await db.prepare("SELECT staff_id, verwaltung_id FROM staff_links").all<{ staff_id: string; verwaltung_id: string }>()).results || []).map((l) => [l.verwaltung_id, l.staff_id]));
  const linkedStaff = new Set(links.values());
  let nextNo = Math.max(0, ...staff.map((s) => Number(/^MA-(\d+)$/.exec(s.employee_no || "")?.[1] || 0))) + 1;
  for (const raw of rows) {
    const vid = clean(raw.id, 80), first = clean(raw.vorname, 80), last = clean(raw.nachname, 80);
    // Ausgetretene/archivierte Einträge werden nicht übernommen (Austritte pflegt die Schülerverwaltung selbst).
    if (!vid || !first || !last || clean(raw.status, 30) === "archiviert") { report.skipped++; continue; }
    const name = `${first} ${last}`, role = mapRole(clean(raw.rolle, 80)), email = clean(raw.email, 180), phone = clean(raw.telefon, 80);
    let target = staff.find((s) => s.id === (links.get(vid) || vid));
    if (!target) target = staff.find((s) => !linkedStaff.has(s.id) && norm(`${s.first_name} ${s.last_name}`) === norm(name));
    if (!target) {
      const classes = Array.isArray(raw.klassen) ? raw.klassen.map(String).filter(Boolean) : [];
      const branch = BRANCHES[norm(clean(raw.standort, 60))] || "";
      const employeeNo = `MA-${String(nextNo++).padStart(4, "0")}`;
      await db.batch([
        db.prepare("INSERT INTO staff_members (id, employee_no, first_name, last_name, role, email, phone, branches, license_classes, qualifications, status, note, daily_target_minutes) VALUES (?,?,?,?,?,?,?,?,?,'[]','aktiv',?,450)")
          .bind(vid, employeeNo, first, last, role, email, phone, JSON.stringify(branch ? [branch] : []), JSON.stringify(classes), `Aus der Fahrschulverwaltung übernommen (${at.slice(0, 10)})`),
        db.prepare("INSERT INTO staff_links (staff_id, verwaltung_id) VALUES (?, ?) ON CONFLICT(verwaltung_id) DO NOTHING").bind(vid, vid),
      ]);
      staff.push({ id: vid, employee_no: employeeNo, first_name: first, last_name: last, role, email, phone }); linkedStaff.add(vid); links.set(vid, vid);
      report.created.push(name);
      continue;
    }
    if (!links.has(vid)) { await db.prepare("INSERT INTO staff_links (staff_id, verwaltung_id) VALUES (?, ?) ON CONFLICT(staff_id) DO NOTHING").bind(target.id, vid).run(); links.set(vid, target.id); linkedStaff.add(target.id); }
    const changes: string[] = [];
    const next = { first_name: first, last_name: last, role, email: email || target.email, phone: phone || target.phone };
    for (const [key, label] of [["first_name", "Vorname"], ["last_name", "Nachname"], ["role", "Rolle"], ["email", "E-Mail"], ["phone", "Telefon"]] as const) if ((target[key] || "") !== next[key]) changes.push(label);
    if (!changes.length) continue;
    const oldName = `${target.first_name} ${target.last_name}`, renamed = oldName !== name;
    const statements = [db.prepare("UPDATE staff_members SET first_name=?, last_name=?, role=?, email=?, phone=?, updated_at=? WHERE id=?").bind(next.first_name, next.last_name, next.role, next.email, next.phone, at, target.id)];
    // Termine und Fahrzeugbuchungen verweisen über den Namen auf den Fahrlehrer: beim Umbenennen mitziehen.
    if (renamed) statements.push(db.prepare("UPDATE appointments SET instructor=? WHERE instructor=?").bind(name, oldName), db.prepare("UPDATE vehicle_bookings SET staff_name=? WHERE staff_id=? OR staff_name=?").bind(name, target.id, oldName));
    await db.batch(statements);
    Object.assign(target, next);
    report.updated.push(`${name} (${changes.join(", ")})`);
  }
  await db.prepare("INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(STAFF_SYNC_LAST, JSON.stringify(report), at).run();
  return report;
}
