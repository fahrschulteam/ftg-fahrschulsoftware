const forms: Record<string, string> = {
  "stadt-os": "https://service.osnabrueck.de/dienstleistungen/-/egov-bis-detail/dokument/43405/download?_9_WAR_vrportlet_priv_r_p_action=bisview-dienstleistung-show",
  "lk-os": "https://service.landkreis-osnabrueck.de/dienstleistungen/-/egov-bis-detail/dokument/492645/download?_9_WAR_vrportlet_priv_r_p_action=bisview-dienstleistung-show",
  steinfurt: "https://www.kreis-steinfurt.de/kv_steinfurt/Kreisverwaltung/%C3%84mter/Stra%C3%9Fenverkehrsamt/F%C3%BChrerscheinstelle/Antrag%20Begleitetes%20Fahren%20mit%2017,%20Erweiterung,%20Verl%C3%A4ngerung.pdf",
};

export async function GET(request: Request) {
  const authority = new URL(request.url).searchParams.get("authority") || "";
  const source = forms[authority];
  if (!source) return Response.json({ error: "Formular nicht gefunden." }, { status: 404 });
  try {
    const response = await fetch(source, { headers: { "user-agent": "FTG-Fahrschulverwaltung/1.0" } });
    if (!response.ok) throw new Error(String(response.status));
    return new Response(await response.arrayBuffer(), { headers: { "content-type": "application/pdf", "cache-control": "public, max-age=86400" } });
  } catch {
    return Response.json({ error: "Die Behördenvorlage ist vorübergehend nicht erreichbar." }, { status: 502 });
  }
}
