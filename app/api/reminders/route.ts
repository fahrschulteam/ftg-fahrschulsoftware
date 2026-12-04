import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../../../db";
import { appSettings, installmentAgreementInvoices, installmentAgreements, installmentSchedule, invoices, reminderEvents } from "../../../db/schema";

const settingKey = "payment-reminder-settings";
const defaults = { preDueDays: 3, reminderDays: 3, dunningDays: 14, autoPrepare: true };
function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function daysBetween(date: string, today: string) { return Math.floor((Date.parse(today) - Date.parse(date)) / 86400000); }

async function getSettings() {
  const row = (await getDb().select().from(appSettings).where(eq(appSettings.key, settingKey)).limit(1))[0];
  try { return { ...defaults, ...(row ? JSON.parse(row.value) : {}) }; } catch { return defaults; }
}

async function prepareReminders() {
  const db = getDb();
  const settings = await getSettings();
  const today = new Date().toISOString().slice(0, 10);
  const [openInvoices, agreements, agreementLinks, schedules, events] = await Promise.all([
    db.select().from(invoices).where(inArray(invoices.status, ["offen", "teilbezahlt"])),
    db.select().from(installmentAgreements).where(inArray(installmentAgreements.status, ["aktiv", "pausiert"])),
    db.select().from(installmentAgreementInvoices),
    db.select().from(installmentSchedule).where(inArray(installmentSchedule.status, ["offen", "teilbezahlt"])),
    db.select().from(reminderEvents),
  ]);
  const activePlans = new Map(agreements.filter((item) => item.status === "aktiv" && (!item.pausedUntil || item.pausedUntil < today)).map((item) => [item.id, item]));
  const activeAgreementIds = new Set(agreements.filter((item) => item.status !== "beendet").map((item) => item.id));
  const invoiceWithPlan = new Set([
    ...agreements.filter((item) => item.status !== "beendet").map((item) => item.invoiceId),
    ...agreementLinks.filter((item) => activeAgreementIds.has(item.agreementId)).map((item) => item.invoiceId),
  ]);
  let created = 0;
  for (const invoice of openInvoices.filter((item) => item.dueDate && !invoiceWithPlan.has(item.id))) {
    const overdueDays = daysBetween(invoice.dueDate, today);
    const stage = overdueDays >= settings.dunningDays ? "mahnung_1" : overdueDays >= settings.reminderDays ? "zahlungserinnerung" : overdueDays <= 0 && Math.abs(overdueDays) <= settings.preDueDays ? "fälligkeitshinweis" : "";
    if (!stage || events.some((event) => event.invoiceId === invoice.id && !event.installmentId && event.stage === stage && event.status !== "erledigt")) continue;
    await db.insert(reminderEvents).values({ id: crypto.randomUUID(), invoiceId: invoice.id, agreementId: "", installmentId: "", stage, status: "entwurf", amountCents: invoice.grossAmountCents, dueDate: invoice.dueDate, note: "Automatisch aus dem täglichen Fälligkeitscheck vorbereitet", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    created++;
  }
  for (const installment of schedules) {
    const agreement = activePlans.get(installment.agreementId);
    if (!agreement) continue;
    const overdueDays = daysBetween(installment.dueDate, today);
    const stage = overdueDays >= 5 ? "zahlungserinnerung" : "";
    if (!stage || events.some((event) => event.installmentId === installment.id && event.stage === stage && event.status !== "erledigt")) continue;
    await db.insert(reminderEvents).values({ id: crypto.randomUUID(), invoiceId: agreement.invoiceId, agreementId: agreement.id, installmentId: installment.id, stage, status: "entwurf", amountCents: Math.max(0, installment.amountCents - installment.paidCents), dueDate: installment.dueDate, note: "Automatisch aus dem Ratenplan vorbereitet", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    created++;
  }
  return created;
}

export async function GET(request?:Request) {
  try {
    const settings = await getSettings();
    if (settings.autoPrepare && !(request&&new URL(request.url).searchParams.get('history')==='1')) await prepareReminders();
    const db = getDb();
    const [events, invoiceRows, agreements, schedules] = await Promise.all([
      db.select().from(reminderEvents).orderBy(desc(reminderEvents.createdAt)),
      db.select().from(invoices),
      db.select().from(installmentAgreements),
      db.select().from(installmentSchedule),
    ]);
    const paidIds = new Set(invoiceRows.filter((item) => item.status === "bezahlt").map((item) => item.id));
    const paidInstallmentIds = new Set(schedules.filter((item) => item.status === "bezahlt").map((item) => item.id));
    for (const event of events.filter((item) => (item.installmentId ? paidInstallmentIds.has(item.installmentId) : paidIds.has(item.invoiceId)) && !["erledigt", "versendet"].includes(item.status))) await db.update(reminderEvents).set({ status: "erledigt", note: `${event.note} · Durch Zahlung beendet`, updatedAt: new Date().toISOString() }).where(eq(reminderEvents.id, event.id));
    return Response.json({ settings, events: events.map((event) => ({ ...event, invoiceNo: invoiceRows.find((item) => item.id === event.invoiceId)?.invoiceNo || "", recipient: invoiceRows.find((item) => item.id === event.invoiceId)?.recipient || "", plan: agreements.some((item) => item.id === event.agreementId) })) });
  } catch { return Response.json({ settings: defaults, events: [], error: "Das Mahnwesen konnte nicht geladen werden." }, { status: 500 }); }
}

export async function POST() {
  try { return Response.json({ created: await prepareReminders() }); }
  catch { return Response.json({ error: "Zahlungserinnerungen konnten nicht vorbereitet werden." }, { status: 500 }); }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const db = getDb();
    if (body.action === "settings") {
      const settings = { preDueDays: Math.max(0, Number(body.preDueDays) || 0), reminderDays: Math.max(0, Number(body.reminderDays) || 0), dunningDays: Math.max(1, Number(body.dunningDays) || 14), autoPrepare: body.autoPrepare !== false };
      await db.insert(appSettings).values({ key: settingKey, value: JSON.stringify(settings), updatedAt: new Date().toISOString() }).onConflictDoUpdate({ target: appSettings.key, set: { value: JSON.stringify(settings), updatedAt: new Date().toISOString() } });
      return Response.json({ settings });
    }
    const id = clean(body.id, 80);
    const action = clean(body.action, 30);
    const statuses: Record<string, string> = { approve: "freigegeben", sent: "versendet", pause: "pausiert", resolve: "erledigt" };
    if (!id || !statuses[action]) return Response.json({ error: "Ungültige Aktion." }, { status: 400 });
    await db.update(reminderEvents).set({ status: statuses[action], note: clean(body.note) || undefined, updatedAt: new Date().toISOString() }).where(eq(reminderEvents.id, id));
    return Response.json({ ok: true, status: statuses[action] });
  } catch { return Response.json({ error: "Der Mahnvorgang konnte nicht geändert werden." }, { status: 500 }); }
}
