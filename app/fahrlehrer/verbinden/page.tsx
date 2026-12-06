import type { Metadata } from "next";
import ConnectDevicePage from "./connect-device";

// Verbindungsseite mit persönlichem Manifest: Beim Hinzufügen zum Home-Bildschirm startet die App mit dem Verbindungscode
// und verbindet sich beim ersten Öffnen selbst (iPhone-Homescreen-Apps haben eigenen Speicher, getrennt von Safari/Edge).
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const raw = (await searchParams).code; const code = typeof raw === "string" && /^[a-f0-9]{64}$/i.test(raw) ? raw.toLowerCase() : "";
  return code ? { manifest: `/fahrlehrer/manifest?code=${code}` } : {};
}

export default function Page() { return <ConnectDevicePage />; }
