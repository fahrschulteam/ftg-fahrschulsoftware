export type DriverAuthorityId = "emsland" | "grafschaft" | "stadt-os" | "lk-os" | "steinfurt";

export const driverAuthorities: Record<DriverAuthorityId, { title: string; documentType: string }> = {
  emsland: { title: "Landkreis Emsland", documentType: "fahrerlaubnisantrag-emsland" },
  grafschaft: { title: "Grafschaft Bentheim", documentType: "fahrerlaubnisantrag-grafschaft" },
  "stadt-os": { title: "Stadt Osnabrück", documentType: "fahrerlaubnisantrag-stadt-os" },
  "lk-os": { title: "Landkreis Osnabrück", documentType: "fahrerlaubnisantrag-lk-os" },
  steinfurt: { title: "Kreis Steinfurt", documentType: "fahrerlaubnisantrag-steinfurt" },
};

const normalize = (value: unknown) => String(value || "").trim().toLocaleLowerCase("de-DE").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ä/g, "a").replace(/ß/g, "ss");

export function detectDriverAuthority(postalCode: unknown, city: unknown): DriverAuthorityId {
  const postal = String(postalCode || "").replace(/\D/g, "").slice(0, 5);
  const place = normalize(city);
  const grafschaft = ["nordhorn", "bad bentheim", "schuttorf", "neuenhaus", "uelsen", "emlichheim", "wietmarschen", "hoogstede", "osterwald", "georgsdorf", "getelo", "lage"];
  const steinfurt = ["rheine", "ibbenburen", "steinfurt", "emsdetten", "greven", "horstel", "hopsten", "mettingen", "recke", "lengerich", "ladbergen", "ochtrup", "wettringen", "neuenkirchen"];
  if (postal.startsWith("490") || place === "osnabruck") return "stadt-os";
  if (grafschaft.some((name) => place.includes(name)) || ["48455", "48465", "48527", "48529", "48531", "49824", "49828", "49835", "49843"].includes(postal)) return "grafschaft";
  if (steinfurt.some((name) => place.includes(name)) || /^(482|483|4842|4843|4848|4849)/.test(postal)) return "steinfurt";
  if (/^(491|492|493|494|495|496)/.test(postal)) return "lk-os";
  return "emsland";
}

export function missingApplicationFields(student: { birthDate?: string; licenseClass?: string; data?: Record<string, unknown> }) {
  const data = student.data || {};
  return [
    ["Geburtsdatum", student.birthDate], ["Geburtsort", data.birthPlace], ["Staatsangehörigkeit", data.nationality],
    ["Straße", data.street], ["Hausnummer", data.houseNo], ["Postleitzahl", data.postalCode], ["Ort", data.city], ["Fahrerlaubnisklasse", student.licenseClass],
  ].filter(([, value]) => !String(value || "").trim()).map(([label]) => String(label));
}
