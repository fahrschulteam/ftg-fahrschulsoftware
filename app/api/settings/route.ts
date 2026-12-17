import { eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { appSettings } from "../../../db/schema";
import { outputIds } from "../../../lib/output-catalog";
import { readInstallmentTerms, writeInstallmentTerms } from "../../../lib/installment-terms-server";
import { installmentAlertsEnabled, setInstallmentAlertsEnabled } from "../../../lib/installment-arrears";
import { contractWarningEnabled, setContractWarningEnabled } from "../../../lib/contract-warning";

const LOGBOOK_KEY = "logbook_enabled";
const DOCUMENT_ORDER_KEY = "document_order";
const OUTPUT_VISIBILITY_KEY = "output_visibility";
const CALENDAR_DRAG_KEY = "calendar_drag_enabled";
const documentTypes = new Set(["leistungen", "theorie", "praxis", "ausbildungsnachweis", "ausbildungsvertrag", "tuev-einwilligung", "fahrerlaubnisantrag", "fahrerlaubnisantrag-emsland", "fahrerlaubnisantrag-grafschaft", "fahrerlaubnisantrag-stadt-os", "fahrerlaubnisantrag-lk-os", "fahrerlaubnisantrag-steinfurt", "bf17-anlage-1", "bf17-anlage-2", "bf17-anlage-3", "bf17-info", "entschuldigung", "kostenuebernahme", "ratenzahlung", "kooperation-anzeige", "kooperation-vertrag"]);

export async function GET() {
  try {
    const rows = await getDb().select().from(appSettings);
    const values = new Map(rows.map((row) => [row.key, row.value]));
    let documentOrder: string[] = [];
    try { const parsed = JSON.parse(values.get(DOCUMENT_ORDER_KEY) || "[]"); if (Array.isArray(parsed)) documentOrder = parsed.filter((item): item is string => typeof item === "string" && documentTypes.has(item)); } catch { documentOrder = []; }
    let outputVisibility: Record<string, boolean> = {};
    try { const parsed = JSON.parse(values.get(OUTPUT_VISIBILITY_KEY) || "{}"); if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) Object.entries(parsed).forEach(([key, value]) => { if (outputIds.has(key) && typeof value === "boolean") outputVisibility[key] = value; }); } catch { outputVisibility = {}; }
    return Response.json({ installmentTerms: await readInstallmentTerms(), installmentAlertsEnabled: await installmentAlertsEnabled(), contractWarningEnabled: await contractWarningEnabled(), logbookEnabled: values.get(LOGBOOK_KEY) !== "false", calendarDragEnabled: values.get(CALENDAR_DRAG_KEY) !== "false", documentOrder, outputVisibility });
  } catch {
    return Response.json({ logbookEnabled: true, calendarDragEnabled: true, documentOrder: [], outputVisibility: {}, unavailable: true });
  }
}

export async function PUT(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>;
    const hasLogbook = typeof payload.logbookEnabled === "boolean";
    const hasDocumentOrder = Array.isArray(payload.documentOrder);
    const hasOutputVisibility = Boolean(payload.outputVisibility && typeof payload.outputVisibility === "object" && !Array.isArray(payload.outputVisibility));
    const hasCalendarDrag = typeof payload.calendarDragEnabled === "boolean";
    if (typeof payload.contractWarningEnabled === "boolean") { await setContractWarningEnabled(payload.contractWarningEnabled); if (Object.keys(payload).length === 1) return Response.json({ ok: true, contractWarningEnabled: payload.contractWarningEnabled }); }
    if (typeof payload.installmentAlertsEnabled === "boolean") { await setInstallmentAlertsEnabled(payload.installmentAlertsEnabled); if (Object.keys(payload).length === 1) return Response.json({ ok: true, installmentAlertsEnabled: payload.installmentAlertsEnabled }); }
    const hasInstallmentTerms = Boolean(payload.installmentTerms && typeof payload.installmentTerms === "object");
    if (hasInstallmentTerms) { const installmentTerms = await writeInstallmentTerms(payload.installmentTerms); if (!hasLogbook && !hasDocumentOrder && !hasOutputVisibility && !hasCalendarDrag) return Response.json({ ok: true, installmentTerms }); }
    if (!hasLogbook && !hasDocumentOrder && !hasOutputVisibility && !hasCalendarDrag) return Response.json({ error: "Ungültige Einstellung." }, { status: 400 });
    const now = new Date().toISOString();
    const db = getDb();
    if (hasLogbook) await db.insert(appSettings).values({ key: LOGBOOK_KEY, value: payload.logbookEnabled ? "true" : "false", updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value: payload.logbookEnabled ? "true" : "false", updatedAt: now } });
    if (hasCalendarDrag) await db.insert(appSettings).values({ key: CALENDAR_DRAG_KEY, value: payload.calendarDragEnabled ? "true" : "false", updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value: payload.calendarDragEnabled ? "true" : "false", updatedAt: now } });
    let documentOrder: string[] | undefined;
    if (hasDocumentOrder) {
      documentOrder = Array.from(new Set((payload.documentOrder as unknown[]).filter((item): item is string => typeof item === "string" && documentTypes.has(item))));
      await db.insert(appSettings).values({ key: DOCUMENT_ORDER_KEY, value: JSON.stringify(documentOrder), updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value: JSON.stringify(documentOrder), updatedAt: now } });
    }
    let outputVisibility: Record<string, boolean> | undefined;
    if (hasOutputVisibility) {
      outputVisibility = {};
      Object.entries(payload.outputVisibility as Record<string, unknown>).forEach(([key, value]) => { if (outputIds.has(key) && typeof value === "boolean") outputVisibility![key] = value; });
      await db.insert(appSettings).values({ key: OUTPUT_VISIBILITY_KEY, value: JSON.stringify(outputVisibility), updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value: JSON.stringify(outputVisibility), updatedAt: now } });
    }
    return Response.json({ ok: true, ...(hasLogbook ? { logbookEnabled: payload.logbookEnabled } : {}), ...(documentOrder ? { documentOrder } : {}), ...(outputVisibility ? { outputVisibility } : {}) });
  } catch {
    return Response.json({ error: "Einstellung konnte nicht gespeichert werden." }, { status: 500 });
  }
}
