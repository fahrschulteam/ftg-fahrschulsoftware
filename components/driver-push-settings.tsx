"use client";
import { useEffect, useState } from "react";

// Fahrlehrer-App → Voreinstellungen: Push-Benachrichtigungen auf diesem Handy ein-/ausschalten.
const call = async (method: "GET" | "POST", body?: unknown) => {
  const token = window.localStorage.getItem("ftg-mobile-device-token") || "";
  const r = await fetch(`/api/mobile/driver?path=${encodeURIComponent("/api/mobile/push")}`, { method, headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const j = await r.json() as { error?: string; publicKey?: string; subscribed?: boolean; sent?: number; devices?: number };
  if (!r.ok && !("sent" in j)) throw new Error(j.error || "Aktion fehlgeschlagen.");
  return j;
};
const keyBytes = (b64: string) => { const s = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64.length + 3) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)); };
const supported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIos = () => typeof navigator !== "undefined" && /iphone|ipad/i.test(navigator.userAgent);
const standalone = () => typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

export default function DriverPushSettings() {
  const [state, setState] = useState<"loading" | "on" | "off" | "unsupported" | "blocked">("loading"), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => {
    let active = true;
    (async () => {
      if (!supported()) { if (active) setState("unsupported"); return; }
      if (Notification.permission === "denied") { if (active) setState("blocked"); return; }
      try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(), j = await call("GET"); if (active) setState(sub && j.subscribed ? "on" : "off"); } catch { if (active) setState("off"); }
    })();
    return () => { active = false; };
  }, []);
  async function enable() {
    setBusy(true); setMsg("");
    try {
      if (await Notification.requestPermission() !== "granted") { setState("blocked"); throw new Error("Benachrichtigungen wurden nicht erlaubt."); }
      const { publicKey } = await call("GET"); if (!publicKey) throw new Error("Schlüssel fehlt.");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      await call("POST", { action: "subscribe", subscription: sub.toJSON() });
      setState("on"); setMsg("Benachrichtigungen sind auf diesem Handy eingeschaltet.");
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  async function disable() {
    setBusy(true); setMsg("");
    try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); await call("POST", { action: "unsubscribe" }); await sub?.unsubscribe(); setState("off"); setMsg("Benachrichtigungen ausgeschaltet."); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  async function test() {
    setBusy(true); setMsg("");
    try { const j = await call("POST", { action: "test" }); setMsg(j.sent ? "Testnachricht verschickt – sie erscheint gleich oben auf dem Handy." : "Die Testnachricht konnte nicht zugestellt werden. Bitte ausschalten und wieder einschalten."); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }
  return <div className="mobile-settings-group">
    <h3>Push-Benachrichtigungen</h3>
    <p className="record-note">Montags um 9 Uhr erinnert dich die App an deine Prüfungsanforderung für die Woche in zwei Wochen.</p>
    {state === "loading" && <p className="record-note">Wird geprüft …</p>}
    {state === "unsupported" && <p className="record-note" role="status">{isIos() && !standalone() ? "Auf dem iPhone funktionieren Benachrichtigungen nur, wenn die Fahrlehrer-App über „Teilen → Zum Home-Bildschirm“ installiert ist. Bitte die App vom Home-Bildschirm aus öffnen." : "Dieses Gerät oder dieser Browser unterstützt keine Benachrichtigungen."}</p>}
    {state === "blocked" && <p className="record-note" role="status">Benachrichtigungen sind für diese App gesperrt. Bitte in den Handy-Einstellungen bei der Fahrlehrer-App „Mitteilungen“ erlauben und danach hier erneut einschalten.</p>}
    {state === "off" && <button type="button" className="primary-button" disabled={busy} onClick={() => void enable()}>Benachrichtigungen einschalten</button>}
    {state === "on" && <div className="mobile-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => void test()}>Testnachricht senden</button><button type="button" className="secondary-button" disabled={busy} onClick={() => void disable()}>Ausschalten</button></div>}
    {state === "blocked" && <button type="button" className="secondary-button" disabled={busy} onClick={() => void enable()}>Erneut versuchen</button>}
    {msg && <p className="record-note" role="status">{msg}</p>}
  </div>;
}
