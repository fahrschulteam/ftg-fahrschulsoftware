import {validateSlots,slotCapacity} from '@/lib/exam-slots';
import {examMinute,examFailure} from '@/lib/exam-booking';
import { asc, desc } from "drizzle-orm";
import { getDb } from "../../../db";
import { examPlanCandidates, examPlans } from "../../../db/schema";

const examTypes = new Set(["praktisch", "theoretisch"]);
function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET() {
  try {
    const db = getDb();
    const [plans, candidates] = await Promise.all([
      db.select().from(examPlans).orderBy(desc(examPlans.examDate), desc(examPlans.createdAt)),
      db.select().from(examPlanCandidates).orderBy(asc(examPlanCandidates.planId), asc(examPlanCandidates.position)),
    ]);
    return Response.json({ plans:plans.map(p=>({...p,slots:JSON.parse(p.slots)})), candidates });
  } catch (error) {
    console.error("exam plans load failed", error);
    return Response.json({ plans: [], candidates: [], unavailable: true }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>;
    const examType = clean(payload.examType, 20); const examDate = clean(payload.examDate, 10);
    if (examType === "theoretisch") {
      // Theorieprüfung: feste Platzzahl (Standard 12, änderbar), keine Prüfungsplätze mit Minuten.
      const seats = Math.round(Number(payload.capacity ?? 12));
      const startTime = clean(payload.startTime, 5);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) return Response.json({ error: "Bitte ein gültiges Datum angeben." }, { status: 400 });
      if (!Number.isInteger(seats) || seats < 1 || seats > 30) return Response.json({ error: "Bitte 1 bis 30 Plätze angeben." }, { status: 400 });
      if (startTime) examMinute(startTime);
      const id = crypto.randomUUID(); const now = new Date().toISOString();
      await getDb().insert(examPlans).values({ id, slots: "[]", examType, title: clean(payload.title, 180) || "Theorieprüfung", examDate, startTime, location: clean(payload.location, 120), capacity: seats, capacityMinutes: 0, published: payload.published !== false, licenseClass: "alle", status: "entwurf", note: clean(payload.note, 2000), createdAt: now, updatedAt: now });
      return Response.json({ ok: true, id }, { status: 201 });
    } const title = clean(payload.title, 180); const capacity = Math.max(1, Math.min(100, Number(payload.capacity) || 1));
    const slots=validateSlots(payload.slots,clean(payload.startTime,5));const capacityMinutes=slotCapacity(slots,clean(payload.startTime,5));
    if(!/^\d{4}-\d{2}-\d{2}$/.test(examDate)||!Number.isInteger(capacity)||(examType==='praktisch'&&(!Number.isInteger(capacityMinutes)||capacityMinutes<1||capacityMinutes>960)))return Response.json({error:'Bitte Datum und ein gültiges Kontingent angeben.'},{status:400});
    if(examType==='praktisch'&&examMinute(clean(payload.startTime,5))+capacityMinutes>=1440)return Response.json({error:'Das Minutenkontingent muss am Prüfungstag enden.'},{status:400});
    if (!examTypes.has(examType) || !examDate) return Response.json({ error: "Prüfungsart und Datum sind erforderlich." }, { status: 400 });
    const id = crypto.randomUUID(); const now = new Date().toISOString();
    await getDb().insert(examPlans).values({ id, slots:JSON.stringify(slots), examType, title: title || (examType === "theoretisch" ? "Theorieprüfung" : "Praktische Prüfung"), examDate, startTime: examType === "praktisch" ? clean(payload.startTime, 5) : "", location: clean(payload.location, 120), capacity, capacityMinutes:examType==="praktisch"?capacityMinutes:0, published:false, licenseClass: clean(payload.licenseClass, 20) || "alle", status: "entwurf", note: clean(payload.note, 2000), createdAt: now, updatedAt: now });
    return Response.json({ ok: true, id }, { status: 201 });
  } catch (error) {
    console.error("exam plan creation failed", error);
    return examFailure(error);
  }
}
