import QRCode from "qrcode";

// Druckblatt „Zugangsdaten Fahrlehrer-App“ – ein DIN-A4-Blatt je Fahrlehrer
// mit QR-Code und bebilderter Anleitung für iPhone und Android.

export type AccessSheet = { instructorName: string; connectUrl: string; expiresAt: string };

const school = { name: "Fahrschulteam Thorsten Gels", street: "Rheiner Straße 158", city: "49809 Lingen (Ems)", phone: "0591 51403", email: "lingen@fahrschulteam.info", web: "www.fahrschulteam.info" };

const esc = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const validityText = (expiresAt: string) => expiresAt.startsWith("9999-") ? "ohne Ablaufdatum" : `bis ${new Date(expiresAt).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" })} Uhr`;

// Kleine Bedien-Symbole, wie sie auf dem Handy aussehen
const iconShareIos = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#0a84ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;
const iconPlusSquare = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#20242a" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>`;
const iconDots = `<svg viewBox="0 0 24 24" width="20" height="20" fill="#20242a"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>`;
const iconInstall = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#20242a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12 7v7M9 11l3 3 3-3"/><path d="M10.5 18.5h3"/></svg>`;
const iconCamera = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#20242a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>`;

const styles = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #e9ebee; font-family: "Segoe UI", Arial, Helvetica, sans-serif; color: #20242a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.sheet { width: 210mm; height: 297mm; margin: 8mm auto; padding: 12mm 15mm 10mm; background: #fff; position: relative; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 2px 10px rgba(0,0,0,.12); }
.sheet + .sheet { page-break-before: always; break-before: page; }
@media print { html, body { background: #fff; } .sheet { margin: 0; box-shadow: none; } }
.head { display: flex; justify-content: space-between; align-items: center; padding-bottom: 5mm; border-bottom: 2.5px solid #c7192b; }
.head img { height: 15mm; }
.head .kind { text-align: right; }
.head .kind span { display: block; font-size: 9pt; letter-spacing: .12em; text-transform: uppercase; color: #6d747d; font-weight: 700; }
.head .kind strong { font-size: 15pt; }
h1 { margin: 5mm 0 1mm; font-size: 21pt; line-height: 1.15; }
h1 small { display: block; font-size: 11pt; font-weight: 600; color: #6d747d; margin-bottom: 1.5mm; letter-spacing: .02em; }
.lead { margin: 0 0 4mm; font-size: 10.5pt; color: #4a5059; line-height: 1.45; }
.access { display: flex; gap: 8mm; align-items: center; padding: 4.5mm 6mm; border: 1px solid #e2e5e9; border-radius: 4mm; background: #f7f8f9; }
.qr { flex: 0 0 52mm; height: 52mm; padding: 3mm; background: #fff; border-radius: 3mm; border: 1px solid #e2e5e9; }
.qr svg { width: 100%; height: 100%; display: block; }
.access-info { display: grid; gap: 3mm; font-size: 10.5pt; }
.access-info .row { display: flex; gap: 3mm; align-items: flex-start; }
.access-info .row b { display: block; font-size: 9pt; text-transform: uppercase; letter-spacing: .06em; color: #6d747d; }
.app-icon { display: flex; align-items: center; gap: 3mm; padding: 2.5mm 3mm; background: #fff; border: 1px solid #e2e5e9; border-radius: 3mm; }
.app-icon img { width: 12mm; height: 12mm; border-radius: 2.6mm; }
.app-icon span { font-size: 9.5pt; color: #4a5059; }
.app-icon strong { display: block; font-size: 10.5pt; color: #20242a; }
h2 { margin: 5mm 0 2.5mm; font-size: 13pt; display: flex; align-items: center; gap: 2.5mm; }
h2::before { content: ""; width: 1.2mm; height: 5mm; background: #c7192b; border-radius: 1mm; }
.steps { display: grid; gap: 2.4mm; margin: 0; padding: 0; list-style: none; counter-reset: step; }
.steps > li { counter-increment: step; display: grid; grid-template-columns: 9mm 1fr; gap: 3mm; font-size: 10pt; line-height: 1.4; }
.steps > li::before { content: counter(step); width: 8mm; height: 8mm; border-radius: 50%; background: #c7192b; color: #fff; font-weight: 700; display: grid; place-items: center; font-size: 11pt; }
.steps strong { display: block; font-size: 11pt; }
.platforms { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; margin-top: 2mm; }
.platform { border: 1px solid #e2e5e9; border-radius: 3mm; padding: 3.5mm; }
.platform h3 { margin: 0 0 2mm; font-size: 10.5pt; display: flex; align-items: center; gap: 2mm; }
.platform h3 em { font-style: normal; font-size: 8.5pt; font-weight: 600; color: #6d747d; }
.platform ol { margin: 0; padding-left: 4.5mm; display: grid; gap: 1.6mm; font-size: 9.5pt; line-height: 1.4; }
.ui { display: inline-flex; align-items: center; gap: 1mm; padding: .3mm 1.6mm; border: 1px solid #d5d9de; border-radius: 1.6mm; background: #f7f8f9; font-weight: 600; white-space: nowrap; vertical-align: middle; }
.ui svg { width: 4mm; height: 4mm; }
.note { margin-top: 4mm; display: flex; gap: 3mm; padding: 3.5mm 4mm; border-radius: 3mm; background: #fdf1f2; border: 1px solid #f3c7cc; font-size: 9.5pt; line-height: 1.45; }
.note strong { color: #a3141f; }
.foot { margin-top: auto; padding-top: 3mm; border-top: 1px solid #e2e5e9; display: grid; justify-items: center; gap: .6mm; font-size: 8pt; color: #6d747d; }
.toolbar { position: sticky; top: 0; z-index: 5; display: flex; justify-content: center; gap: 10px; padding: 10px; background: #20242a; }
.toolbar button { font: 600 14px "Segoe UI", Arial, sans-serif; padding: 9px 18px; border-radius: 8px; border: 0; cursor: pointer; }
.toolbar .print { background: #c7192b; color: #fff; }
.toolbar .close { background: #fff; color: #20242a; }
@media print { .toolbar { display: none; } }
`;

async function sheetHtml(entry: AccessSheet, origin: string) {
  const qr = await QRCode.toString(entry.connectUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#20242a", light: "#ffffff" } });
  const today = new Date().toLocaleDateString("de-DE");
  return `<section class="sheet">
  <header class="head"><img src="${origin}/ftg-logo.jpg" alt="Fahrschulteam" /><div class="kind"><span>Persönliche Zugangsdaten</span><strong>FTG Fahrlehrer-App</strong></div></header>
  <h1><small>Zugang für</small>${esc(entry.instructorName)}</h1>
  <p class="lead">Mit diesem QR-Code richtest du die Fahrlehrer-App einmalig auf deinem Diensthandy ein. Danach startest du die App einfach über das Symbol auf deinem Home-Bildschirm – ohne Passwort, du bleibst dauerhaft angemeldet.</p>
  <div class="access">
    <div class="qr">${qr}</div>
    <div class="access-info">
      <div class="row"><div><b>Gültigkeit</b>${validityText(entry.expiresAt)} · nur <u>einmal</u> verwendbar</div></div>
      <div class="row"><div><b>Erstellt am</b>${today}</div></div>
      <div class="app-icon"><img src="${origin}/assets/app-icons/v5/fahrlehrer-192.png" alt="" /><div><strong>FTG Fahrlehrer</strong><span>So sieht das App-Symbol nach der Einrichtung aus.</span></div></div>
    </div>
  </div>
  <h2>So richtest du die App ein</h2>
  <ol class="steps">
    <li><div><strong>QR-Code scannen</strong>Öffne die <span class="ui">${iconCamera} Kamera</span> deines Handys und halte sie auf den QR-Code. Tippe auf den Link, der eingeblendet wird. Beim iPhone bitte in <b>Safari</b> öffnen.</div></li>
    <li><div><strong>Kurz warten</strong>Die Seite meldet „Gerät verbunden“ bzw. „Fahrlehrer-App zum Homescreen hinzufügen“. Dein Handy ist jetzt dir zugeordnet.</div></li>
    <li><div><strong>App auf dem Home-Bildschirm ablegen</strong>
      <div class="platforms">
        <div class="platform"><h3>iPhone / iPad <em>(Safari)</em></h3><ol>
          <li>Unten in der Leiste auf <span class="ui">${iconShareIos} Teilen</span> tippen.</li>
          <li>Nach unten wischen und <span class="ui">${iconPlusSquare} Zum Home-Bildschirm</span> wählen.</li>
          <li>Oben rechts auf <b>„Hinzufügen“</b> tippen.</li>
        </ol></div>
        <div class="platform"><h3>Android <em>(Chrome)</em></h3><ol>
          <li>Oben rechts auf das Menü <span class="ui">${iconDots}</span> tippen.</li>
          <li><span class="ui">${iconInstall} App installieren</span> oder <b>„Zum Startbildschirm hinzufügen“</b> wählen.</li>
          <li>Mit <b>„Installieren“</b> bzw. <b>„Hinzufügen“</b> bestätigen.</li>
        </ol></div>
      </div></div></li>
    <li><div><strong>App öffnen – fertig</strong>Starte die App ab jetzt immer über das Symbol <b>„FTG Fahrlehrer“</b> auf deinem Home-Bildschirm. Sie meldet sich automatisch mit deinem Namen an.</div></li>
  </ol>
  <div class="note"><div><strong>Wichtig:</strong> Dieser QR-Code ist persönlich und funktioniert nur ein einziges Mal. Bitte nicht weitergeben oder fotografieren lassen. Bei Verlust des Blattes oder des Handys sofort im Büro melden – der Zugang wird dann gesperrt. Probleme bei der Einrichtung? Büro anrufen: ${school.phone}.</div></div>
  <footer class="foot"><span>${school.name} · ${school.street} · ${school.city}</span><span>${school.phone} · ${school.email} · ${school.web}</span></footer>
</section>`;
}

/** Öffnet ein Druckfenster mit einem A4-Blatt je Fahrlehrer. Muss direkt nach einem Klick aufgerufen werden. */
export function openAccessPrintWindow() {
  const win = window.open("", "_blank", "width=900,height=1000");
  if (win) win.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Zugangsdaten werden vorbereitet …</title></head><body style="font-family:Segoe UI,Arial,sans-serif;padding:40px;color:#20242a">Zugangsdaten werden vorbereitet …</body></html>`);
  return win;
}

export async function printAccessSheets(win: Window, entries: AccessSheet[]) {
  const origin = window.location.origin;
  const sheets = (await Promise.all(entries.map((entry) => sheetHtml(entry, origin)))).join("\n");
  const title = entries.length === 1 ? `Zugangsdaten Fahrlehrer-App – ${entries[0].instructorName}` : `Zugangsdaten Fahrlehrer-App – ${entries.length} Fahrlehrer`;
  win.document.open();
  win.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${styles}</style></head><body><div class="toolbar"><button class="print" onclick="window.print()">Drucken / als PDF speichern</button><button class="close" onclick="window.close()">Schließen</button></div>${sheets}</body></html>`);
  win.document.close();
  // Erst drucken, wenn Logo und App-Symbol geladen sind
  const images = Array.from(win.document.images);
  await Promise.all(images.map((img) => img.complete ? Promise.resolve() : new Promise((resolve) => { img.onload = img.onerror = resolve; })));
  win.focus();
  window.setTimeout(() => win.print(), 250);
}
