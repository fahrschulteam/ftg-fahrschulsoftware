export const practicalKinds = ["gruppenfahrt", "uebungsfahrt", "grundfahraufgabe", "ueberland", "autobahn", "dunkelheit", "unterweisung", "pruefungsfahrt", "testfahrt", "perfektionsfahrt", "b197_schaltung", "b197_test"];
export function serviceCategory(kind: string) {
  if (kind === "pruefung_theorie") return "theoriepruefung";
  if (kind === "pruefung_praxis" || kind === "pruefungsfahrt") return "praxispruefung";
  if (kind === "unterweisung") return "unterweisung";
  if (["ueberland", "autobahn", "dunkelheit"].includes(kind)) return kind;
  if (practicalKinds.includes(kind)) return "uebungsfahrt";
  return null;
}
export function isTimedLesson(kind: string) {
  return practicalKinds.includes(kind) && kind !== "pruefungsfahrt";
}
export function serviceQuantity(event: { kind: string; quantity: number; durationMinutes: number }) {
  if (isTimedLesson(event.kind) && event.durationMinutes > 0) return event.durationMinutes / 45;
  return serviceCategory(event.kind) === "praxispruefung" || serviceCategory(event.kind) === "theoriepruefung" ? 1 : event.quantity;
}
export function odometers(payload: Record<string, unknown>, vehicle: string) {
  if (!vehicle) return { startOdometer: 0, endOdometer: 0 };
  const hasStart = payload.startOdometer !== "" && payload.startOdometer != null;
  const hasEnd = payload.endOdometer !== "" && payload.endOdometer != null;
  if (hasStart !== hasEnd) throw new Error("Bitte beide Kilometerstände eintragen oder beide leer lassen.");
  const startOdometer = Number(payload.startOdometer || 0), endOdometer = Number(payload.endOdometer || 0);
  if (![startOdometer, endOdometer].every((n) => Number.isSafeInteger(n) && n >= 0) || endOdometer < startOdometer) throw new Error("Bitte gültige Kilometerstände eingeben; Ende darf nicht vor Beginn liegen.");
  return { startOdometer, endOdometer };
}
export function accountTotals(rows: Array<{ status: string; grossAmountCents: number; paidCents: number }>, unallocatedCreditCents = 0, services:Array<{status:string;invoiceId?:string|null;quantity:number;unitPriceCents:number;taxRate:number}>=[]) {
  const booked = rows.filter((r) => !["entwurf", "storniert"].includes(r.status));
  const unbilledCents=services.filter(s=>s.status==='offen'&&!s.invoiceId).reduce((sum,s)=>sum+Math.round(s.quantity*s.unitPriceCents*(1+s.taxRate/100)),0);
  const balanceCents = booked.reduce((sum, r) => sum + r.grossAmountCents - r.paidCents, 0) + unbilledCents - unallocatedCreditCents;
  return { balanceCents, unbilledCents, openCents: booked.reduce((sum, r) => sum + Math.max(0, r.grossAmountCents - r.paidCents), 0)+unbilledCents, creditCents: Math.max(0, -balanceCents) };
}
