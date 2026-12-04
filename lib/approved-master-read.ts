import { asc } from "drizzle-orm";
import { getDb } from "../db";
import { staffMembers, vehicles } from "../db/schema";

// Prepared in the isolated copy only. No publication or production authorization implied.
// Select the approved fields in SQL, before reading any row; never filter a SELECT * response.
function classes(value: string): string[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || parsed.some(item => typeof item !== "string")) {
    throw new Error("Invalid stored class references");
  }
  return parsed;
}

export async function approvedMasterRead(request: Request, domain: "staff" | "vehicles") {
  const scope = new URL(request.url).searchParams.getAll("scope");
  const headers = { "Cache-Control": "no-store" };
  if (scope.length !== 1 || scope[0] !== "shared-master-identities") {
    return Response.json({ error: "Unbekannter Stammdaten-Leseumfang." }, { status: 400, headers });
  }
  try {
    if (domain === "staff") {
      const rows = await getDb().select({
        id: staffMembers.id, firstName: staffMembers.firstName, lastName: staffMembers.lastName,
        role: staffMembers.role, licenseClasses: staffMembers.licenseClasses, status: staffMembers.status,
      }).from(staffMembers).orderBy(asc(staffMembers.id));
      return Response.json({ scope: scope[0], staff: rows.map(row => ({ ...row, licenseClasses: classes(row.licenseClasses) })) }, { headers });
    }
    const rows = await getDb().select({
      id: vehicles.id, plate: vehicles.plate, brand: vehicles.brand, model: vehicles.model,
      licenseClasses: vehicles.licenseClasses, status: vehicles.status,
    }).from(vehicles).orderBy(asc(vehicles.id));
    return Response.json({ scope: scope[0], vehicles: rows.map(row => ({ ...row, licenseClasses: classes(row.licenseClasses) })) }, { headers });
  } catch {
    // An incomplete read must not appear to be a successfully empty source.
    return Response.json({ error: "Stammdaten konnten nicht vollständig gelesen werden.", unavailable: true }, { status: 503, headers });
  }
}
