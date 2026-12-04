// Spielt eine FTG-Sicherung (ZIP aus „Sicherung & Wiederherstellung“) in eine LEERE Datenbank ein.
// Ablauf: begin → viele rows-Aufrufe (in Abhängigkeitsreihenfolge) → objects → finish.
// Während des Einspielens sind die Datenbank-Trigger abgeschaltet, damit die Daten exakt so
// ankommen, wie sie gesichert wurden; finish stellt sie wieder her.

type Stmt = { bind(...v: unknown[]): Stmt; first<T = Record<string, unknown>>(): Promise<T | null>; all<T = Record<string, unknown>>(): Promise<{ results: T[] }>; run(): Promise<unknown> };
export type RestoreDb = { prepare(sql: string): Stmt; batch(list: Stmt[]): Promise<unknown[]> };
export type RestoreBucket = { put(key: string, value: ArrayBuffer | Uint8Array, options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> }): Promise<unknown> };

export type SourceTable = { name: string; columns: string[]; rows: number };
export type SchemaItem = { type: string; name: string; tbl_name: string; sql: string | null };
type Trigger = { name: string; sql: string };
type State = { sha: string; status: 'running' | 'done'; startedAt: string; finishedAt?: string; triggers: Trigger[]; extraTriggers: Trigger[] };

export const STATE_KEY = 'restore:state';
const SKIP = /^(sqlite_|_cf_|d1_migrations$|__appgarden_migrations$|ftg_restore_state$)/;
const MAX_PARAMS = 100;
const ROWID = /^(_rowid_|rowid|oid)$/;
export class RestoreError extends Error { constructor(message: string, public status = 400) { super(message); } }
const q = (name: string) => '"' + name.replace(/"/g, '""') + '"';

// Hinweis: Cloudflare sperrt den Zugriff auf interne Tabellen (_cf_…), daher werden sie oben ausgeschlossen.
// Eigene Tabelle, weil app_settings selbst aus der Sicherung überschrieben wird.
const STATE_TABLE = 'CREATE TABLE IF NOT EXISTS ftg_restore_state(key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)';
async function loadState(db: RestoreDb): Promise<State | null> {
  const exists = await db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type='table' AND name='ftg_restore_state'").first();
  if (!exists) return null;
  const row = await db.prepare('SELECT value FROM ftg_restore_state WHERE key=?').bind(STATE_KEY).first<{ value: string }>();
  return row ? JSON.parse(row.value) as State : null;
}
const saveState = (db: RestoreDb, s: State) => db.prepare('INSERT OR REPLACE INTO ftg_restore_state(key,value,updated_at) VALUES (?,?,?)').bind(STATE_KEY, JSON.stringify(s), new Date().toISOString());

async function targetColumns(db: RestoreDb): Promise<Map<string, string[]>> {
  const { results } = await db.prepare("SELECT m.name AS t, p.name AS c FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type='table' AND m.name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND m.name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY m.name, p.cid").all<{ t: string; c: string }>();
  const map = new Map<string, string[]>();
  for (const r of results) { if (!map.has(r.t)) map.set(r.t, []); map.get(r.t)!.push(r.c); }
  return map;
}

export async function restoreStatus(db: RestoreDb) {
  const s = await loadState(db);
  const students = (await db.prepare('SELECT count(*) AS n FROM students').first<{ n: number }>())?.n ?? 0;
  return { students, status: s?.status ?? 'ready', sha: s?.sha ?? '', startedAt: s?.startedAt ?? '', finishedAt: s?.finishedAt ?? '' };
}

// Reihenfolge so, dass Tabellen, auf die verwiesen wird, zuerst kommen.
export function dependencyOrder(names: string[], schemaSql: Map<string, string>): string[] {
  const deps = new Map(names.map(n => [n, new Set<string>()]));
  for (const n of names) for (const m of (schemaSql.get(n) || '').matchAll(/REFERENCES\s+[`"']?([A-Za-z0-9_]+)/gi)) if (m[1] !== n && deps.has(m[1])) deps.get(n)!.add(m[1]);
  const out: string[] = [], seen = new Set<string>(), active = new Set<string>();
  const visit = (n: string) => { if (seen.has(n) || active.has(n)) return; active.add(n); for (const d of deps.get(n)!) visit(d); active.delete(n); seen.add(n); out.push(n); };
  for (const n of [...names].sort()) visit(n);
  return out;
}

export async function restoreBegin(db: RestoreDb, body: { sha: string; tables: SourceTable[]; schema: SchemaItem[] }) {
  if (!/^[0-9a-f]{64}$/.test(body.sha || '')) throw new RestoreError('Sicherungskennung fehlt.');
  const state = await loadState(db);
  const resume = state?.status === 'running' && state.sha === body.sha;
  if (state?.status === 'running' && !resume) throw new RestoreError('Es läuft bereits ein Einspielen mit einer anderen Sicherung. Bitte zuerst diese abschließen.', 409);
  if (!resume) {
    const students = (await db.prepare('SELECT count(*) AS n FROM students').first<{ n: number }>())?.n ?? 0;
    if (students > 0) throw new RestoreError(`Im Programm sind bereits ${students} Fahrschüler gespeichert. Eine Sicherung wird nur in ein leeres Programm eingespielt.`, 409);
  }
  // 1. Vorhandene Trigger merken und abschalten.
  let triggers = resume ? state!.triggers : [];
  if (!resume) {
    const { results } = await db.prepare("SELECT name, sql FROM sqlite_master WHERE type='trigger' AND sql IS NOT NULL ORDER BY name").all<Trigger>();
    triggers = results;
  }
  // 2. Tabellen, die nur in der Sicherung existieren (z. B. gemeinsame Stammdaten), anlegen – ohne Trigger.
  let cols = await targetColumns(db);
  const schemaSql = new Map<string, string>();
  for (const s of body.schema || []) if (s.type === 'table' && s.sql) schemaSql.set(s.name, s.sql);
  const create: string[] = [];
  for (const t of body.tables) if (!SKIP.test(t.name) && !cols.has(t.name) && schemaSql.has(t.name)) {
    create.push(schemaSql.get(t.name)!.replace(/^CREATE TABLE\s+(IF NOT EXISTS\s+)?/i, 'CREATE TABLE IF NOT EXISTS '));
    for (const s of body.schema) if (s.type === 'index' && s.tbl_name === t.name && s.sql) create.push(s.sql.replace(/^CREATE (UNIQUE )?INDEX\s+(IF NOT EXISTS\s+)?/i, (_m, u) => `CREATE ${u || ''}INDEX IF NOT EXISTS `));
  }
  const fresh = new Set(create.length ? body.tables.filter(t => !cols.has(t.name)).map(t => t.name) : []);
  const extraTriggers = resume ? state!.extraTriggers : (body.schema || []).filter(s => s.type === 'trigger' && s.sql && fresh.has(s.tbl_name)).map(s => ({ name: s.name, sql: s.sql! }));
  const now = new Date().toISOString();
  const next: State = { sha: body.sha, status: 'running', startedAt: resume ? state!.startedAt : now, triggers, extraTriggers };
  await db.prepare(STATE_TABLE).run();
  await db.batch([
    saveState(db, next),
    ...triggers.map(t => db.prepare(`DROP TRIGGER IF EXISTS ${q(t.name)}`)),
    ...create.map(sql => db.prepare(sql)),
  ]);
  if (create.length) cols = await targetColumns(db);
  // 3. Reihenfolge und Spaltenabgleich.
  const importable = body.tables.filter(t => !SKIP.test(t.name) && cols.has(t.name)).map(t => t.name);
  const { results: targetSql } = await db.prepare("SELECT name, sql FROM sqlite_master WHERE type='table'").all<{ name: string; sql: string }>();
  const order = dependencyOrder(importable, new Map(targetSql.map(r => [r.name, r.sql || ''])));
  const skipped = body.tables.filter(t => !importable.includes(t.name)).map(t => ({ name: t.name, rows: t.rows, reason: SKIP.test(t.name) ? 'Verwaltungstabelle' : 'Tabelle fehlt im neuen Programm' }));
  const droppedColumns: Record<string, string[]> = {};
  for (const t of body.tables) if (cols.has(t.name)) { const miss = t.columns.filter(c => !cols.get(t.name)!.includes(c)); if (miss.length) droppedColumns[t.name] = miss; }
  return { order, skipped, droppedColumns, resumed: resume };
}

export function cellValue(cell: unknown): unknown {
  if (!Array.isArray(cell) || cell.length !== 2) throw new RestoreError('Ungültiger Wert in der Sicherung.');
  const [kind, raw] = cell;
  if (kind === 'null') return null;
  if (typeof raw !== 'string') throw new RestoreError('Ungültiger Wert in der Sicherung.');
  if (kind === 'text') return raw;
  if (kind === 'integer') { const n = Number(raw); if (!/^-?\d+$/.test(raw) || !Number.isSafeInteger(n)) throw new RestoreError('Zu große Zahl in der Sicherung.'); return n; }
  if (kind === 'real') { const n = Number(raw); if (!Number.isFinite(n)) throw new RestoreError('Ungültige Kommazahl in der Sicherung.'); return n; }
  if (kind === 'blob') { if (!/^(?:[0-9a-fA-F]{2})*$/.test(raw)) throw new RestoreError('Ungültige Binärdaten in der Sicherung.'); const b = new Uint8Array(raw.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(raw.slice(i * 2, i * 2 + 2), 16); return b.buffer; }
  throw new RestoreError('Unbekannter Datentyp in der Sicherung.');
}

async function requireRunning(db: RestoreDb, sha: string) {
  const s = await loadState(db);
  if (!s || s.status !== 'running' || s.sha !== sha) throw new RestoreError('Das Einspielen wurde nicht gestartet oder ist bereits abgeschlossen.', 409);
  return s;
}

export async function restoreRows(db: RestoreDb, body: { sha: string; table: string; columns: string[]; rows: string[] }) {
  await requireRunning(db, body.sha);
  if (SKIP.test(body.table)) throw new RestoreError('Diese Tabelle wird nicht eingespielt.');
  const target = (await targetColumns(db)).get(body.table);
  if (!target) throw new RestoreError(`Tabelle ${body.table} fehlt.`);
  const use = body.columns.map((c, i) => [c, i] as const).filter(([c], i) => target.includes(c) || (i === 0 && ROWID.test(c)));
  if (!use.length) throw new RestoreError(`Keine passenden Spalten für ${body.table}.`);
  const values = body.rows.map(r => { const cells = JSON.parse(r) as unknown[]; if (!Array.isArray(cells) || cells.length !== body.columns.length) throw new RestoreError(`Zeile passt nicht zu ${body.table}.`); return use.map(([, i]) => cellValue(cells[i])); });
  const per = Math.max(1, Math.floor(MAX_PARAMS / use.length));
  const head = `INSERT OR REPLACE INTO ${q(body.table)} (${use.map(([c]) => q(c)).join(',')}) VALUES `;
  const one = '(' + use.map(() => '?').join(',') + ')';
  const stmts: Stmt[] = [db.prepare('PRAGMA defer_foreign_keys = on')];
  for (let i = 0; i < values.length; i += per) { const part = values.slice(i, i + per); stmts.push(db.prepare(head + part.map(() => one).join(',')).bind(...part.flat())); }
  await db.batch(stmts);
  return { inserted: values.length, statements: stmts.length - 1 };
}

export async function restoreObject(db: RestoreDb, bucket: RestoreBucket, sha: string, key: string, hash: string, contentType: string, bytes: ArrayBuffer) {
  await requireRunning(db, sha);
  if (!key || key.length > 1024 || key.startsWith('/') || key.includes('..')) throw new RestoreError('Ungültiger Dateiname.');
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
  if (digest !== hash) throw new RestoreError('Datei ist bei der Übertragung beschädigt worden. Bitte erneut versuchen.');
  await bucket.put(key, bytes, { httpMetadata: { contentType: contentType || 'application/octet-stream' } });
  return { stored: key };
}

export async function restoreFinish(db: RestoreDb, body: { sha: string; expected: Record<string, number> }) {
  const s = await requireRunning(db, body.sha);
  const names = Object.keys(body.expected).filter(n => /^[A-Za-z0-9_]+$/.test(n));
  const cols = await targetColumns(db);
  const present = names.filter(n => cols.has(n));
  const counts: Record<string, number> = {};
  // Cloudflare erlaubt nur wenige UNION-Teile, daher Unterabfragen in einer Zeile.
  for (let i = 0; i < present.length; i += 20) {
    const part = present.slice(i, i + 20);
    const row = await db.prepare('SELECT ' + part.map((n, k) => `(SELECT count(*) FROM ${q(n)}) AS c${k}`).join(',')).first<Record<string, number>>();
    part.forEach((n, k) => { counts[n] = Number(row?.[`c${k}`] ?? 0); });
  }
  // Mehr Zeilen als erwartet ist bei mitgelieferten Grunddaten möglich (z. B. Vorlagen); weniger ist ein Fehler.
  const missing = present.filter(n => (counts[n] ?? 0) < body.expected[n]).map(n => ({ name: n, expected: body.expected[n], found: counts[n] ?? 0 }));
  let fk: unknown[] = [];
  try { fk = (await db.prepare('PRAGMA foreign_key_check').all()).results; } catch { fk = []; }
  await db.batch([
    ...s.triggers.map(t => db.prepare(t.sql)),
    ...s.extraTriggers.map(t => db.prepare(t.sql.replace(/^CREATE TRIGGER\s+(IF NOT EXISTS\s+)?/i, 'CREATE TRIGGER IF NOT EXISTS '))),
    saveState(db, { ...s, status: 'done', finishedAt: new Date().toISOString() }),
  ]);
  return { ok: missing.length === 0 && fk.length === 0, missing, foreignKeyIssues: fk.length, counts };
}
