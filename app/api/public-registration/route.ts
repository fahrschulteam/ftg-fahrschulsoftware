import { POST as recordRegistration } from "../registrations/route";
import { registrationGroups } from "../../../lib/registration-fields";
import { sameOriginMutation } from "../../../lib/access-policy";
import { readInstallmentTerms } from "../../../lib/installment-terms-server";

// Öffentlich: Bedingungen zur Ratenzahlung für den Hinweis im Formular
export async function GET() { return Response.json({ installmentTerms: await readInstallmentTerms() }, { headers: { "Cache-Control": "no-store" } }); }

const classes = new Set(["B", "B197", "B78", "B196", "BE", "B96", "AM", "A1", "A2", "A", "C1", "C1E", "C", "CE", "D1", "D1E", "D", "DE", "L", "T"]);
const branches = new Set(["Darme · Hauptstelle", "Bramsche (Lingen)", "Emsbüren", "Dalum", "Lingen-City"]);
const fail = (error: string, status = 400) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

// Anonymous visitors can submit their own application; no listing, student IDs
// or duplicate matches are exposed by this dedicated public endpoint.
export async function POST(request: Request) {
  if (!sameOriginMutation(request)) return fail("Bitte direkt über das Anmeldeformular senden.", 403);
  try {
    if (Number(request.headers.get("content-length")) > 32768) return fail("Die Anmeldung ist zu groß.", 413);
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > 32768) return fail("Die Anmeldung ist zu groß.", 413);
    const input = JSON.parse(text);
    if (!input || typeof input !== "object" || Array.isArray(input)) return fail("Ungültige Anmeldung.");
    const raw = input.data;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("Bitte alle Pflichtangaben ergänzen.");
    const selected = raw.licenseClasses;
    if (!Array.isArray(selected) || !selected.length || selected.length > 10 || selected.some(value => !classes.has(value))) return fail("Bitte gültige Fahrerlaubnisklassen auswählen.");
    if (!branches.has(input.branch)) return fail("Bitte einen FTG-Standort auswählen.");
    const terms = await readInstallmentTerms();
    const allowed = new Set([
      "street", "houseNo", "postalCode", "city", "preferredContact", "note",
      "bindingConsent", "privacyConsent", "contactConsent", "contractBf17", "schoolChange",
      ...registrationGroups(raw, selected, String(input.birthDate || ""), terms).flatMap(group => group.fields.map(field => field.key))
    ]);
    const data: Record<string, unknown> = {};
    for (const key of allowed) {
      const value = raw[key];
      if (typeof value === "boolean") data[key] = value;
      else if (typeof value === "string") data[key] = value.trim().slice(0, key === "note" ? 2000 : 500);
    }
    data.licenseClasses = [...new Set(selected)];
    data.registrationFormVersion = 2;
    if (data.installmentTermsAccepted === true) { data.installmentTermsAcceptedAt = new Date().toISOString(); data.installmentTermsMinRateEur = terms.minRateEur; }
    const payload = Object.fromEntries(["firstName", "lastName", "birthDate", "email", "phone", "branch"].map(key => [key, typeof input[key] === "string" ? input[key] : ""]));
    const response = await recordRegistration(new Request(request.url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, source: "Website", licenseClass: selected[0], data })
    }));
    const result = await response.json() as { referenceNo?: string; error?: string };
    return Response.json(response.ok ? { ok: true, referenceNo: result.referenceNo } : { error: result.error }, {
      status: response.status, headers: { "Cache-Control": "no-store" }
    });
  } catch { return fail("Die Anmeldung konnte nicht verarbeitet werden."); }
}
