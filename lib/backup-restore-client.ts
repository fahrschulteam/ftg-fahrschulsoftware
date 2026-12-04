// Browser-Seite des Einspielens: liest die Sicherungs-ZIP, prüft jede Datei und schickt sie in kleinen Paketen.
import { readZipEntry, readZipIndex, sha256Hex, type ZipEntry } from './zip-read';

type ManifestEntry = { path: string; size: number; sha256: string; key?: string; metadata?: { table?: string; offset?: number; count?: number; httpMetadata?: { contentType?: string } } };
type Manifest = { format: string; manifestSha256: string; complete: boolean; entries: ManifestEntry[] };
type DatabaseFile = { tables: { name: string; rowid?: string | null; columns: { name: string; hidden?: number }[]; rowCount: number }[]; schema: { type: string; name: string; tbl_name: string; sql: string | null }[] };
export type Progress = { phase: string; done: number; total: number; detail: string };
export type RestoreResult = { ok: boolean; missing: { name: string; expected: number; found: number }[]; foreignKeyIssues: number; skipped: { name: string; rows: number; reason: string }[]; droppedColumns: Record<string, string[]>; files: number };
type Send = (body: unknown) => Promise<{ status: number; data: Record<string, unknown> }>;
type SendObject = (headers: Record<string, string>, bytes: Uint8Array) => Promise<{ status: number; data: Record<string, unknown> }>;

const text = new TextDecoder();
async function verified(file: Blob, index: Map<string, ZipEntry>, entry: ManifestEntry) {
  const z = index.get(entry.path);
  if (!z) throw new Error(`In der ZIP fehlt ${entry.path}. Die Sicherung ist unvollständig.`);
  const bytes = await readZipEntry(file, z);
  if (await sha256Hex(bytes) !== entry.sha256) throw new Error(`${entry.path} ist beschädigt (Prüfsumme stimmt nicht).`);
  return bytes;
}

export async function restoreFromZip(file: Blob, send: Send, sendObject: SendObject, onProgress: (p: Progress) => void, budgetStart = 400_000): Promise<RestoreResult> {
  onProgress({ phase: 'Sicherung wird geprüft', done: 0, total: 1, detail: '' });
  const index = await readZipIndex(file);
  const mEntry = index.get('manifest.json');
  if (!mEntry) throw new Error('Das ist keine FTG-Sicherung (manifest.json fehlt).');
  const manifest = JSON.parse(text.decode(await readZipEntry(file, mEntry))) as Manifest;
  if (manifest.format !== 'ftg-backup-archive' || !manifest.complete || !/^[0-9a-f]{64}$/.test(manifest.manifestSha256 || '')) throw new Error('Die Sicherung ist nicht vollständig oder hat ein unbekanntes Format.');
  const dbEntry = manifest.entries.find(e => e.path === 'database.json');
  if (!dbEntry) throw new Error('database.json fehlt in der Sicherung.');
  const database = JSON.parse(text.decode(await verified(file, index, dbEntry))) as DatabaseFile;
  const sha = manifest.manifestSha256;
  // Jede gesicherte Zeile beginnt mit der internen Zeilennummer (rowid), danach folgen die Spalten.
  const columns = new Map(database.tables.map(t => [t.name, [...(t.rowid ? [t.rowid] : []), ...t.columns.map(c => (c.hidden ? '#' : '') + c.name)]]));

  const begin = await send({ action: 'begin', sha, tables: database.tables.map(t => ({ name: t.name, columns: t.columns.filter(c => !c.hidden).map(c => c.name), rows: t.rowCount })), schema: database.schema });
  if (begin.status !== 200) throw new Error(String(begin.data.error || 'Start fehlgeschlagen.'));
  const order = begin.data.order as string[], skipped = begin.data.skipped as RestoreResult['skipped'], droppedColumns = begin.data.droppedColumns as RestoreResult['droppedColumns'];

  const dataEntries = manifest.entries.filter(e => e.path.startsWith('data/') && e.metadata?.table);
  const byTable = new Map<string, ManifestEntry[]>();
  for (const e of dataEntries) { const t = e.metadata!.table!; if (!byTable.has(t)) byTable.set(t, []); byTable.get(t)!.push(e); }
  for (const list of byTable.values()) list.sort((a, b) => (a.metadata!.offset ?? 0) - (b.metadata!.offset ?? 0));
  const totalBytes = order.reduce((s, t) => s + (byTable.get(t) || []).reduce((x, e) => x + e.size, 0), 0);
  let doneBytes = 0, budget = budgetStart;
  const deferred: { table: string; rows: string[] }[] = [];

  async function push(table: string, rows: string[], allowDefer: boolean): Promise<void> {
    const cols = columns.get(table)!;
    const maxRows = 40 * Math.max(1, Math.floor(100 / Math.max(1, cols.length)));
    let i = 0;
    while (i < rows.length) {
      let n = 0, bytes = 0;
      while (i + n < rows.length && n < maxRows && (n === 0 || bytes + rows[i + n].length <= budget)) { bytes += rows[i + n].length; n++; }
      const part = rows.slice(i, i + n);
      let attempt = 0;
      for (;;) {
        let r: { status: number; data: Record<string, unknown> };
        try { r = await send({ action: 'rows', sha, table, columns: cols, rows: part }); } catch { r = { status: 0, data: { error: 'Verbindung unterbrochen' } }; }
        if (r.status === 200) break;
        if (r.status === 409 && r.data.error === 'FOREIGN KEY') { if (!allowDefer) throw new Error(`Verknüpfungsfehler in Tabelle ${table}.`); deferred.push({ table, rows: part }); break; }
        if ((r.status === 0 || r.status >= 500) && attempt < 6) {
          attempt++;
          if (part.length > 1) { budget = Math.max(20_000, Math.floor(budget / 2)); return push(table, rows.slice(i), allowDefer); }
          await new Promise(res => setTimeout(res, 1000 * attempt));
          continue;
        }
        throw new Error(String(r.data.error || `Fehler beim Einspielen von ${table}.`));
      }
      i += n;
    }
  }

  for (const table of order) {
    for (const entry of byTable.get(table) || []) {
      onProgress({ phase: 'Daten werden eingespielt', done: doneBytes, total: totalBytes, detail: table });
      const chunk = JSON.parse(text.decode(await verified(file, index, entry))) as { table: string; rows: string[] };
      if (chunk.table !== table) throw new Error(`${entry.path} gehört nicht zu ${table}.`);
      await push(table, chunk.rows, true);
      doneBytes += entry.size;
    }
  }
  for (let round = 0; round < 3 && deferred.length; round++) {
    const again = deferred.splice(0);
    for (const d of again) await push(d.table, d.rows, round < 2);
  }

  const objects = manifest.entries.filter(e => e.path.startsWith('objects/') && e.key);
  let files = 0;
  for (const o of objects) {
    onProgress({ phase: 'Dateien werden übertragen', done: files, total: objects.length, detail: o.key! });
    const bytes = await verified(file, index, o);
    const r = await sendObject({ 'x-ftg-sha': sha, 'x-ftg-key': encodeURIComponent(o.key!), 'x-ftg-hash': o.sha256, 'x-ftg-type': o.metadata?.httpMetadata?.contentType || '' }, bytes);
    if (r.status !== 200) throw new Error(String(r.data.error || `Datei ${o.key} konnte nicht übertragen werden.`));
    files++;
  }

  onProgress({ phase: 'Ergebnis wird geprüft', done: 1, total: 1, detail: '' });
  const expected: Record<string, number> = {};
  for (const t of database.tables) if (order.includes(t.name)) expected[t.name] = t.rowCount;
  const fin = await send({ action: 'finish', sha, expected });
  if (fin.status !== 200) throw new Error(String(fin.data.error || 'Abschlussprüfung fehlgeschlagen.'));
  return { ...(fin.data as { ok: boolean; missing: RestoreResult['missing']; foreignKeyIssues: number }), skipped, droppedColumns, files };
}
