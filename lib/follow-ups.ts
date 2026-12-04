export type FollowUp = { id: string; type: "rate" | "invoice" | "inactive" | "training" | "vehicle"; title: string; detail: string; href: string; severity: "red" | "amber" | "blue"; dueDate: string; daysOverdue?: number; amountCents?: number };

type Student = { id: string; firstName: string; lastName: string; status: string; createdAt: string; data: string };
type Event = { studentId: string; eventDate: string; kind?: string; result?: string };
type Invoice = { id: string; invoiceNo: string; studentId: string; issueDate: string; dueDate: string; status: string; grossAmountCents: number };
type Allocation = { invoiceId: string; amountCents: number };
type Rate = { id: string; agreementId: string; sequenceNo: number; dueDate: string; amountCents: number; paidCents: number; status: string };
type Agreement = { id: string; studentId: string; status: string; pausedUntil: string };
type Vehicle = { id: string; plate: string; status: string; nextHu: string; nextSp: string; nextMaintenance: string; plannedFleetEnd: string };

const dayDiff = (from: string, to: string) => Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
const dateLabel = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString("de-DE");
const euro = (cents: number) => (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });

export function buildFollowUps(input: { today: string; students: Student[]; events: Event[]; invoices: Invoice[]; allocations: Allocation[]; rates: Rate[]; agreements: Agreement[]; planInvoiceIds: string[]; vehicles: Vehicle[] }): FollowUp[] {
  const { today, students, events, invoices, allocations, rates, agreements, planInvoiceIds, vehicles } = input;
  const results: FollowUp[] = [];
  const active = students.filter(student => student.status === "aktiv");
  const names = new Map(students.map(student => [student.id, `${student.firstName} ${student.lastName}`]));
  const lastEvent = new Map<string, string>();
  for (const event of events) if ((lastEvent.get(event.studentId) || "") < event.eventDate && event.eventDate <= today) lastEvent.set(event.studentId, event.eventDate);
  for (const student of active) {
    let data: Record<string, unknown> = {};
    try { data = JSON.parse(student.data || "{}"); } catch { /* Bestehende Schülerdaten dürfen die Übersicht nicht blockieren. */ }
    const name = names.get(student.id) || student.id;
    const last = lastEvent.get(student.id) || student.createdAt.slice(0, 10);
    const daysInactive = dayDiff(last, today);
    if (daysInactive >= 14) results.push({ id: `inactive-${student.id}`, type: "inactive", title: `${daysInactive} Tage ohne Ausbildungseintrag`, detail: `${name} · letzter Eintrag ${dateLabel(last)}`, href: `/fahrschueler/${student.id}?tab=training`, severity: daysInactive >= 30 ? "amber" : "blue", dueDate: last });
    const start = String(data.trainingStart || student.createdAt.slice(0, 10));
    if (/^\d{4}-\d{2}-\d{2}$/.test(start) && dayDiff(start, today) >= 365) results.push({ id: `training-${student.id}`, type: "training", title: "Ausbildung länger als 12 Monate", detail: `${name} · Beginn ${dateLabel(start)}`, href: `/fahrschueler/${student.id}?tab=training`, severity: "blue", dueDate: start });
  }
  const paid = new Map<string, number>(); for (const allocation of allocations) paid.set(allocation.invoiceId, (paid.get(allocation.invoiceId) || 0) + allocation.amountCents);
  const activeAgreements = agreements.filter(a => a.status === "aktiv" && (!a.pausedUntil || a.pausedUntil < today));
  const planInvoices = new Set(planInvoiceIds);
  for (const invoice of invoices) {
    if (!["offen", "teilbezahlt"].includes(invoice.status) || planInvoices.has(invoice.id)) continue;
    const remaining = Math.max(0, invoice.grossAmountCents - (paid.get(invoice.id) || 0));
    const reference = invoice.dueDate || invoice.issueDate;
    if (!remaining || !/^\d{4}-\d{2}-\d{2}$/.test(reference)) continue;
    const days = dayDiff(reference, today);
    if (days < 14) continue;
    results.push({ id: `invoice-${invoice.id}`, type: "invoice", title: `Rechnung seit ${days} Tagen offen`, detail: `${invoice.invoiceNo} · ${names.get(invoice.studentId) || invoice.studentId} · Rest ${euro(remaining)} · fällig ${dateLabel(reference)}`, href: "/?bereich=finanzen&ansicht=payments", severity: days >= 30 ? "red" : "amber", dueDate: reference, daysOverdue: days, amountCents: remaining });
  }
  const agreementMap = new Map(activeAgreements.map(a => [a.id, a]));
  for (const rate of rates) {
    const agreement = agreementMap.get(rate.agreementId);
    if (!agreement || rate.dueDate >= today) continue;
    const remaining = Math.max(0, rate.amountCents - rate.paidCents);
    if (!remaining || rate.status === "bezahlt") continue;
    const days = dayDiff(rate.dueDate, today);
    results.push({ id: `rate-${rate.id}`, type: "rate", title: `Rate ${rate.sequenceNo} seit ${days} Tagen überfällig`, detail: `${names.get(agreement.studentId) || agreement.studentId} · Rest ${euro(remaining)} · fällig ${dateLabel(rate.dueDate)}`, href: "/?bereich=finanzen&ansicht=installments&plan="+encodeURIComponent(agreement.id), severity: "red", dueDate: rate.dueDate, daysOverdue: days, amountCents: remaining });
  }
  const monthAhead = new Date(`${today}T00:00:00Z`); monthAhead.setUTCDate(monthAhead.getUTCDate() + 30); const soon = monthAhead.toISOString().slice(0, 10);
  for (const vehicle of vehicles.filter(v => v.status === "aktiv")) {
    for (const [label, date] of [["HU", vehicle.nextHu], ["SP", vehicle.nextSp], ["Wartung", vehicle.nextMaintenance], ["Flottenende", vehicle.plannedFleetEnd]] as const) {
      if (!date || date > soon) continue;
      results.push({ id: `vehicle-${vehicle.id}-${label}`, type: "vehicle", title: `${label} ${date < today ? "überfällig" : "bald fällig"}`, detail: `${vehicle.plate} · ${dateLabel(date)}`, href: "/?bereich=einstellungen", severity: date < today ? "red" : "amber", dueDate: date });
    }
  }
  const severity = { red: 0, amber: 1, blue: 2 };
  return results.sort((a, b) => severity[a.severity] - severity[b.severity] || (b.daysOverdue || 0) - (a.daysOverdue || 0) || a.dueDate.localeCompare(b.dueDate));
}
