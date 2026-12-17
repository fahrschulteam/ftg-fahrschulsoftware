// Fahrzeuggruppen ohne Datenbankbezug – auch in der App (Browser) nutzbar.
/** Gruppe für Listen und Filter: aus der Fahrzeugart, sonst aus den Klassen abgeleitet (alte Daten haben dort oft „Schaltung“). */
export const VEHICLE_GROUPS = ["Pkw", "Anhänger", "Motorrad & Roller", "Lkw", "Bus", "Traktor", "Simulator", "Sonstige"] as const;
export function vehicleGroup(type: string, classes: string[]) {
  const t = type.toLowerCase();
  if (t === "simulator") return "Simulator";
  if (t.includes("anhänger")) return "Anhänger";
  if (t === "motorrad" || t === "roller") return "Motorrad & Roller";
  if (t === "bus") return "Bus";
  if (t === "lkw") return "Lkw";
  const c = new Set(classes.map((x) => x.toUpperCase()));
  const has = (...xs: string[]) => xs.some((x) => c.has(x));
  if (has("A", "A1", "A2", "AM", "MOFA", "B196")) return "Motorrad & Roller";
  if (has("D", "D1")) return "Bus";
  if (has("C", "C1")) return "Lkw";
  if (c.size && [...c].every((x) => /E$/.test(x))) return "Anhänger";
  if (has("T", "L")) return "Traktor";
  if (t === "pkw" || has("B", "B96", "BE")) return "Pkw";
  return "Sonstige";
}
