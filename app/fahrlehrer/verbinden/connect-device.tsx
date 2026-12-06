"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, Smartphone, TriangleAlert } from "lucide-react";

function deviceInfo() {
  const ua = navigator.userAgent;
  const tablet = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua);
  const ios = /iPhone|iPad/i.test(ua);
  return {
    deviceType: tablet ? "Tablet" : "Smartphone",
    name: `${tablet ? "Tablet" : "Smartphone"} · ${ios ? "Apple" : /Android/i.test(ua) ? "Android" : "Browser"}`,
  };
}

export default function ConnectDevicePage() {
  const [state, setState] = useState<"connecting" | "transfer" | "done" | "error">("connecting");
  const [message, setMessage] = useState("Gerät wird verbunden …");
  const [copyValue, setCopyValue] = useState("");

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    // Installierte App mit bereits gespeichertem Zugang: direkt öffnen (Startadresse enthält den alten Code)
    if (standalone && window.localStorage.getItem("ftg-mobile-device-token")) { window.location.replace("/fahrlehrer"); return; }
    if (!standalone) {
      if (code && /^[a-f0-9]{64}$/i.test(code)) {
        // Diese Seite selbst wird zum Home-Bildschirm hinzugefügt: persönliches Manifest mit dem Code als Startadresse
        const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]') ?? Object.assign(document.createElement("link"), { rel: "manifest" });
        link.href = `/fahrlehrer/manifest?code=${code.toLowerCase()}`; if (!link.isConnected) document.head.appendChild(link);
        setCopyValue(window.location.href); setState("transfer"); setMessage("Füge genau diese Seite jetzt zum Home-Bildschirm hinzu. Beim ersten Öffnen verbindet sich die App dann automatisch – ohne Kopieren und Einfügen. Der QR-Code wird erst in der App eingelöst."); return;
      }
      const existing = window.localStorage.getItem("ftg-mobile-device-token");
      if (existing) { setCopyValue(`ftg-token:${existing}`); setState("transfer"); setMessage("Der Zugang liegt in Safari. Kopiere ihn und füge ihn in der Homescreen-App unter „App verbinden“ ein."); return; }
    }
    if (!code) { setState("error"); setMessage("Kein Zugang in diesem Browser gefunden. Bitte in der Verwaltung einen neuen QR-Code erzeugen."); return; }
    const info = deviceInfo();
    void fetch("/api/mobile-device-connect", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, ...info }) })
      .then(async (response) => {
        const payload = await response.json() as { token?: string; instructor?: { firstName: string; lastName: string }; error?: string };
        if (!response.ok || !payload.token) throw new Error(payload.error || "Verbindung fehlgeschlagen.");
        window.localStorage.setItem("ftg-mobile-device-token", payload.token);
        setState("done");
        if (standalone) window.setTimeout(() => window.location.replace("/fahrlehrer"), 1500);
        setMessage(`Dieses Gerät ist jetzt ${payload.instructor?.firstName || "dem Fahrlehrer"} ${payload.instructor?.lastName || ""} zugeordnet.`.trim());
      })
      .catch((error: Error) => { setState("error"); setMessage(error.message); });
  }, []);

  return <main className="device-connect-page"><section className="device-connect-card">{state === "connecting" ? <LoaderCircle className="device-connect-spinner" size={52} /> : state === "done" ? <CheckCircle2 className="device-connect-success" size={52} /> : state === "transfer" ? <Smartphone size={52} /> : <TriangleAlert className="device-connect-error" size={52} />}<h1>{state === "done" ? "Gerät verbunden" : state === "transfer" ? "Fahrlehrer-App einrichten" : state === "error" ? "Verbindung nicht möglich" : "Fahrlehrer-App einrichten"}</h1><p>{message}</p>{state === "transfer" && <div className="device-install-guide"><ol className="device-install-steps"><li><strong>iPhone/iPad:</strong> Auf dieser Seite unten (Safari) bzw. oben rechts (Edge/Chrome) auf <b>„Teilen“</b> tippen → <b>„Zum Home-Bildschirm“</b>.<br/><strong>Android:</strong> Im Browsermenü <b>„App installieren“</b> oder <b>„Zum Startbildschirm hinzufügen“</b>.</li><li>Das neue Symbol <b>„FTG Fahrlehrer“</b> auf dem Home-Bildschirm öffnen.</li><li>Die App verbindet sich automatisch mit deinem Namen. Fertig.</li></ol><p className="record-note">Falls die App trotzdem „Gerät nicht zugeordnet“ zeigt: hier den Verbindungslink kopieren und in der App einfügen.</p><button className="primary-button" onClick={() => void navigator.clipboard.writeText(copyValue).then(() => setMessage("Verbindungslink kopiert. Öffne die installierte Fahrlehrer-App und füge ihn unter „App verbinden“ ein.")).catch(() => setMessage("Kopieren nicht möglich. Bitte den Verbindungslink aus der Verwaltung erneut öffnen."))}>Verbindungslink kopieren</button></div>}{state === "done" && <a className="primary-button" href="/fahrlehrer">Fahrlehrer-App öffnen</a>}{state === "error" && <p className="record-note">Bitte in der Verwaltung einen neuen QR-Code erzeugen und erneut scannen.</p>}</section></main>;
}
