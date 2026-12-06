// Persönliches App-Manifest für die Einrichtung: Wer die Verbindungsseite zum Home-Bildschirm hinzufügt,
// bekommt eine App, die beim ersten Öffnen den Verbindungscode selbst einlöst (iPhone: Safari/Edge haben getrennten Speicher).
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code") || "";
  const startUrl = /^[a-f0-9]{64}$/i.test(code) ? `/fahrlehrer/verbinden?code=${code.toLowerCase()}` : "/fahrlehrer";
  const manifest = {
    id: "/fahrlehrer", name: "FTG Fahrlehrer-App", short_name: "FTG Fahrlehrer", start_url: startUrl, scope: "/fahrlehrer", display: "standalone",
    background_color: "#f3f4f6", theme_color: "#c7192b",
    icons: [
      { src: "/assets/app-icons/v4/fahrlehrer-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/assets/app-icons/v4/fahrlehrer-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/assets/app-icons/v4/fahrlehrer-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
