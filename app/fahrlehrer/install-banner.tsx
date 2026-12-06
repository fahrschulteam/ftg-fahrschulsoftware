"use client";
import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void> };

// Hinweis im Browser: Die laufende App auf dem Home-Bildschirm ablegen – passend zum Betriebssystem.
export default function InstallBanner() {
  const [visible, setVisible] = useState(false), [ios, setIos] = useState(false), [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [prompt, setPrompt] = useState<InstallEvent | null>(null), [error, setError] = useState("");
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone || sessionStorage.getItem("ftg-install-banner-hidden") === "1") return;
    setVisible(true); setIos(/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    setReady(/^[a-f0-9]{64}$/i.test(new URLSearchParams(location.search).get("install") || ""));
    const onPrompt = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); };
    window.addEventListener("beforeinstallprompt", onPrompt); return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  async function prepare() {
    setBusy(true); setError("");
    try {
      const token = localStorage.getItem("ftg-mobile-device-token") || "";
      const response = await fetch("/api/mobile-device-install", { method: "POST", headers: { authorization: `Bearer ${token}` } });
      const result = await response.json() as { code?: string; error?: string };
      if (!response.ok || !result.code) throw new Error(result.error || "Vorbereitung nicht möglich.");
      location.replace(`/fahrlehrer?install=${result.code}`);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  if (!visible) return null;
  return <section className="driver-install-banner" role="region" aria-label="App auf dem Home-Bildschirm ablegen">
    <button className="driver-install-close" aria-label="Hinweis schließen" onClick={() => { sessionStorage.setItem("ftg-install-banner-hidden", "1"); setVisible(false); }}><X size={18} /></button>
    <strong><Download size={18} /> App auf dem {ios ? "Home-Bildschirm" : "Startbildschirm"} ablegen</strong>
    {!ready ? <><p>Die App läuft bereits. Für den schnellen Start vom {ios ? "Home-Bildschirm" : "Startbildschirm"} einmal vorbereiten:</p><button className="primary-button" disabled={busy} onClick={() => void prepare()}>{busy ? "Wird vorbereitet …" : "Jetzt vorbereiten"}</button></>
      : ios ? <ol><li>Auf <b>Teilen</b> <Share size={15} aria-hidden="true" /> tippen – in Safari unten, in Edge/Chrome über <b>„…“</b> bzw. das Menü.</li><li><b>„Zum Home-Bildschirm“</b> wählen und <b>„Hinzufügen“</b> tippen.</li><li>Das Symbol <b>„FTG Fahrlehrer“</b> öffnen – die App ist sofort mit deinem Namen verbunden.</li></ol>
      : prompt ? <><p>Mit einem Tipp installieren – danach startet die App vom Startbildschirm und ist sofort verbunden.</p><button className="primary-button" onClick={() => void prompt.prompt().then(() => setVisible(false))}>App installieren</button></>
      : <ol><li>Im Browsermenü <b>⋮</b> auf <b>„App installieren“</b> oder <b>„Zum Startbildschirm hinzufügen“</b> tippen.</li><li>Das Symbol <b>„FTG Fahrlehrer“</b> öffnen – die App ist sofort verbunden.</li></ol>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
