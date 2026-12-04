// Liest eine ZIP-Datei direkt im Browser, Eintrag für Eintrag (ohne alles in den Speicher zu laden).
export type ZipEntry = { name: string; method: number; localOffset: number; compressedSize: number; size: number };

export async function readZipIndex(file: Blob): Promise<Map<string, ZipEntry>> {
  const tailLength = Math.min(file.size, 65557);
  const tail = new DataView(await file.slice(file.size - tailLength).arrayBuffer());
  let end = -1;
  for (let i = tailLength - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('Das ist keine gültige ZIP-Datei.');
  const count = tail.getUint16(end + 10, true), dirSize = tail.getUint32(end + 12, true), dirOffset = tail.getUint32(end + 16, true);
  if (count === 0xffff || dirOffset === 0xffffffff) throw new Error('Diese ZIP-Datei ist zu groß für das Einspielen im Browser.');
  const dir = new DataView(await file.slice(dirOffset, dirOffset + dirSize).arrayBuffer());
  const decoder = new TextDecoder(), entries = new Map<string, ZipEntry>();
  let p = 0;
  for (let n = 0; n < count; n++) {
    if (dir.getUint32(p, true) !== 0x02014b50) throw new Error('Das Inhaltsverzeichnis der ZIP-Datei ist beschädigt.');
    const nameLength = dir.getUint16(p + 28, true), extraLength = dir.getUint16(p + 30, true), commentLength = dir.getUint16(p + 32, true);
    const name = decoder.decode(new Uint8Array(dir.buffer, dir.byteOffset + p + 46, nameLength));
    entries.set(name, { name, method: dir.getUint16(p + 10, true), compressedSize: dir.getUint32(p + 20, true), size: dir.getUint32(p + 24, true), localOffset: dir.getUint32(p + 42, true) });
    p += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

export async function readZipEntry(file: Blob, entry: ZipEntry): Promise<Uint8Array> {
  const head = new DataView(await file.slice(entry.localOffset, entry.localOffset + 30).arrayBuffer());
  if (head.getUint32(0, true) !== 0x04034b50) throw new Error(`ZIP-Eintrag ${entry.name} ist beschädigt.`);
  const start = entry.localOffset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  const raw = file.slice(start, start + entry.compressedSize);
  if (entry.method === 0) return new Uint8Array(await raw.arrayBuffer());
  if (entry.method === 8) return new Uint8Array(await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  throw new Error(`ZIP-Eintrag ${entry.name} nutzt ein unbekanntes Packverfahren.`);
}

export async function sha256Hex(bytes: Uint8Array | ArrayBuffer): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource))].map(b => b.toString(16).padStart(2, '0')).join('');
}
