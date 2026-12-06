// Belegfoto „wie gescannt“: Papier erkennen, gerade drehen, Hintergrund (Tisch, Hände) weiß machen, aufhellen.
// Läuft komplett im Browser, das Foto verlässt dafür das Gerät nicht.

export type PaperRect = { cx: number; cy: number; w: number; h: number; angle: number };
export type PaperDetection = { rect: PaperRect; mask: Uint8Array; width: number; height: number; paperLum: number; coverage: number };

function otsu(hist: Uint32Array, total: number) {
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let wB = 0, sumB = 0, best = -1, threshold = 150;
  for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = total - wB; if (!wF) break; sumB += i * hist[i]; const between = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2; if (between > best) { best = between; threshold = i; } }
  return threshold;
}

function convexHull(points: number[][]) {
  const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: number[][] = []; for (const p of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  const upper: number[][] = []; for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

function minAreaRect(hull: number[][]): PaperRect {
  let best: PaperRect | null = null, bestArea = Infinity;
  for (let i = 0; i < hull.length; i++) {
    const [x1, y1] = hull[i], [x2, y2] = hull[(i + 1) % hull.length];
    const angle = Math.atan2(y2 - y1, x2 - x1), cos = Math.cos(-angle), sin = Math.sin(-angle);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of hull) { const rx = x * cos - y * sin, ry = x * sin + y * cos; if (rx < minX) minX = rx; if (rx > maxX) maxX = rx; if (ry < minY) minY = ry; if (ry > maxY) maxY = ry; }
    const area = (maxX - minX) * (maxY - minY);
    if (area < bestArea) { bestArea = area; const mx = (minX + maxX) / 2, my = (minY + maxY) / 2, c = Math.cos(angle), s = Math.sin(angle); best = { cx: mx * c - my * s, cy: mx * s + my * c, w: maxX - minX, h: maxY - minY, angle }; }
  }
  // Hochformat bevorzugen und Drehung auf ±45° begrenzen
  let r = best!; while (r.angle > Math.PI / 4) r = { ...r, angle: r.angle - Math.PI / 2, w: r.h, h: r.w }; while (r.angle < -Math.PI / 4) r = { ...r, angle: r.angle + Math.PI / 2, w: r.h, h: r.w };
  return r;
}

/** Erkennt das Belegpapier in einem (verkleinerten) Bild. Gibt null zurück, wenn kein Beleg sicher erkennbar ist. */
export function detectPaper(rgba: Uint8ClampedArray, width: number, height: number): PaperDetection | null {
  const n = width * height, lum = new Uint8Array(n), sat = new Float32Array(n), hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) { const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2], v = Math.round(r * .299 + g * .587 + b * .114), max = Math.max(r, g, b), min = Math.min(r, g, b); lum[i] = v; sat[i] = max ? (max - min) / max : 0; hist[v]++; }
  const threshold = Math.max(110, otsu(hist, n));
  const candidate = new Uint8Array(n); for (let i = 0; i < n; i++) candidate[i] = lum[i] > threshold && sat[i] < .32 ? 1 : 0;
  // Größte zusammenhängende helle Fläche = Beleg
  const label = new Int32Array(n), queue = new Int32Array(n); let bestLabel = 0, bestSize = 0, next = 1;
  for (let start = 0; start < n; start++) {
    if (!candidate[start] || label[start]) continue; let head = 0, tail = 0, size = 0; queue[tail++] = start; label[start] = next;
    while (head < tail) { const p = queue[head++]; size++; const x = p % width, y = (p - x) / width; const nb = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, y > 0 ? p - width : -1, y < height - 1 ? p + width : -1]; for (const q of nb) if (q >= 0 && candidate[q] && !label[q]) { label[q] = next; queue[tail++] = q; } }
    if (size > bestSize) { bestSize = size; bestLabel = next; } next++;
  }
  if (bestSize < n * .03) return null;
  // Löcher (Schrift, Schatten im Papier) füllen: alles, was vom Rand aus nicht erreichbar ist, gehört zum Beleg
  const outside = new Uint8Array(n); let head = 0, tail = 0;
  const push = (p: number) => { if (!outside[p] && label[p] !== bestLabel) { outside[p] = 1; queue[tail++] = p; } };
  for (let x = 0; x < width; x++) { push(x); push((height - 1) * width + x); } for (let y = 0; y < height; y++) { push(y * width); push(y * width + width - 1); }
  while (head < tail) { const p = queue[head++]; const x = p % width, y = (p - x) / width; if (x > 0) push(p - 1); if (x < width - 1) push(p + 1); if (y > 0) push(p - width); if (y < height - 1) push(p + width); }
  const mask = new Uint8Array(n), points: number[][] = []; let paperSum = 0, paperCount = 0, area = 0;
  for (let i = 0; i < n; i++) if (!outside[i]) { mask[i] = 255; area++; const x = i % width, y = (i - x) / width; if (x === 0 || y === 0 || x === width - 1 || y === height - 1 || outside[i - 1] || outside[i + 1] || outside[i - width] || outside[i + width]) points.push([x + .5, y + .5]); if (label[i] === bestLabel) { paperSum += lum[i]; paperCount++; } }
  const coverage = area / n;
  if (coverage > .93 || points.length < 8) return null;
  const rect = minAreaRect(convexHull(points));
  if (rect.w < width * .08 || rect.h < height * .08) return null;
  return { rect, mask, width, height, paperLum: paperCount ? paperSum / paperCount : 230, coverage };
}

/** Bereitet ein Belegfoto auf. cleaned=false: Beleg nicht sicher erkannt, Original bleibt unverändert. */
export async function cleanReceiptPhoto(file: File): Promise<{ file: File; cleaned: boolean }> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return { file, cleaned: false };
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height)), sw = Math.max(1, Math.round(bitmap.width * scale)), sh = Math.max(1, Math.round(bitmap.height * scale));
    const small = document.createElement("canvas"); small.width = sw; small.height = sh; const sc = small.getContext("2d", { willReadFrequently: true }); if (!sc) return { file, cleaned: false };
    sc.filter = "blur(1.5px)"; sc.drawImage(bitmap, 0, 0, sw, sh); sc.filter = "none";
    const found = detectPaper(sc.getImageData(0, 0, sw, sh).data, sw, sh); if (!found) return { file, cleaned: false };
    const f = 1 / scale, { rect } = found, margin = 1.02;
    const outW = Math.round(rect.w * f * margin), outH = Math.round(rect.h * f * margin);
    if (outW < 50 || outH < 50) return { file, cleaned: false };
    const place = (ctx: CanvasRenderingContext2D) => { ctx.translate(outW / 2, outH / 2); ctx.rotate(-rect.angle); ctx.translate(-rect.cx * f, -rect.cy * f); };
    // Foto gedreht und zugeschnitten, aufgehellt wie ein Scan
    const photo = document.createElement("canvas"); photo.width = outW; photo.height = outH; const pc = photo.getContext("2d")!;
    place(pc); pc.drawImage(bitmap, 0, 0); pc.setTransform(1, 0, 0, 1, 0, 0);
    // Licht ausgleichen wie ein Scanner: örtliche Papierhelligkeit je Farbkanal schätzen (hellster Wert in der Umgebung),
    // jedes Pixel dadurch teilen. Schatten, Knicke und Spiegelungen werden gleichmäßig weiß, die Schrift bleibt erhalten.
    const ds = Math.max(1, Math.round(Math.max(outW, outH) / 600)), bw = Math.ceil(outW / ds), bh = Math.ceil(outH / ds);
    const low = document.createElement("canvas"); low.width = bw; low.height = bh; const lc = low.getContext("2d", { willReadFrequently: true })!; lc.drawImage(photo, 0, 0, bw, bh);
    const lowData = lc.getImageData(0, 0, bw, bh).data, rad = Math.max(3, Math.round(Math.min(bw, bh) * .03));
    const maxFilter = (src: Float32Array, horizontal: boolean) => { const out = new Float32Array(src.length); const len = horizontal ? bw : bh, lines = horizontal ? bh : bw; for (let l = 0; l < lines; l++) for (let i = 0; i < len; i++) { let m = 0; for (let k = Math.max(0, i - rad); k <= Math.min(len - 1, i + rad); k++) { const idx = horizontal ? l * bw + k : k * bw + l; if (src[idx] > m) m = src[idx]; } out[horizontal ? l * bw + i : i * bw + l] = m; } return out; };
    const bgCanvas = document.createElement("canvas"); bgCanvas.width = bw; bgCanvas.height = bh; const bgc = bgCanvas.getContext("2d", { willReadFrequently: true })!; const bgImg = bgc.createImageData(bw, bh);
    for (let c = 0; c < 3; c++) { const ch = new Float32Array(bw * bh); for (let i = 0; i < ch.length; i++) ch[i] = lowData[i * 4 + c]; const m = maxFilter(maxFilter(ch, true), false); for (let i = 0; i < ch.length; i++) bgImg.data[i * 4 + c] = m[i]; }
    for (let i = 0; i < bw * bh; i++) bgImg.data[i * 4 + 3] = 255; bgc.putImageData(bgImg, 0, 0);
    const bg = document.createElement("canvas"); bg.width = outW; bg.height = outH; const bc = bg.getContext("2d", { willReadFrequently: true })!;
    bc.imageSmoothingEnabled = true; bc.filter = `blur(${Math.max(2, rad * ds * .6).toFixed(1)}px)`; bc.drawImage(bgCanvas, 0, 0, outW, outH); bc.filter = "none";
    const img = pc.getImageData(0, 0, outW, outH), back = bc.getImageData(0, 0, outW, outH).data, px = img.data;
    for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) { const v = Math.min(1, px[i + c] / Math.max(40, back[i + c])); px[i + c] = Math.round(255 * Math.min(1, Math.max(0, (Math.pow(v, 2.2) - .08) / .86))); }
    pc.putImageData(img, 0, 0);
    // Papiermaske in gleicher Lage, weiche Kante
    const maskSmall = document.createElement("canvas"); maskSmall.width = sw; maskSmall.height = sh; const mc = maskSmall.getContext("2d")!; const md = mc.createImageData(sw, sh);
    // Maske um 2 Pixel verkleinern, damit kein dunkler Rand vom Tisch stehen bleibt
    let eroded = found.mask;
    for (let pass = 0; pass < 2; pass++) { const e = new Uint8Array(eroded.length); for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) { const i = y * sw + x; e[i] = eroded[i] && eroded[i - 1] && eroded[i + 1] && eroded[i - sw] && eroded[i + sw] ? 255 : 0; } eroded = e; }
    for (let i = 0; i < eroded.length; i++) { md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = 255; md.data[i * 4 + 3] = eroded[i]; } mc.putImageData(md, 0, 0);
    const mask = document.createElement("canvas"); mask.width = outW; mask.height = outH; const mk = mask.getContext("2d")!;
    mk.filter = `blur(${Math.max(1, f * .8).toFixed(1)}px)`; mk.imageSmoothingEnabled = true; place(mk); mk.drawImage(maskSmall, 0, 0, sw * f, sh * f);
    pc.globalCompositeOperation = "destination-in"; pc.drawImage(mask, 0, 0); pc.globalCompositeOperation = "source-over";
    // Auf weißes Blatt setzen
    const out = document.createElement("canvas"); out.width = outW; out.height = outH; const oc = out.getContext("2d")!; oc.fillStyle = "#fff"; oc.fillRect(0, 0, outW, outH); oc.drawImage(photo, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/jpeg", .9)); if (!blob) return { file, cleaned: false };
    const name = file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg";
    return { file: new File([blob], name, { type: "image/jpeg", lastModified: Date.now() }), cleaned: true };
  } finally { bitmap.close(); }
}
