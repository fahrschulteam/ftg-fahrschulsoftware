import { eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { students } from "../../../../../db/schema";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const payload = await request.json() as Record<string, unknown>;
    const db = getDb(); const [student] = await db.select().from(students).where(eq(students.id, id));
    if (!student) return Response.json({ error: "Fahrschüler nicht gefunden." }, { status: 404 });
    const data = JSON.parse(student.data || "{}");
    for (const key of ["existingLicense", "priorLicenseDuration", "jointTraining", "trainingException", "trainingType", "trainingStart", "trainingEnd", "requiredBasic", "requiredExtra", "requiredOverland", "requiredAutobahn", "requiredNight"]) {
      if (!(key in payload)) continue;
      const value = String(payload[key] ?? "").trim().slice(0, 120);
      if (key.startsWith("required") && value !== "" && (!/^\d+$/.test(value) || Number(value) > 100)) return Response.json({ error: "Soll-Einheiten müssen ganze Zahlen zwischen 0 und 100 sein." }, { status: 400 });
      if (key.startsWith("training") && !["trainingType", "trainingException"].includes(key) && value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return Response.json({ error: "Ungültiges Datum." }, { status: 400 });
      if (key === "priorLicenseDuration" && !["", "up_to_2", "over_2", "under_2", "at_least_2"].includes(value) || key === "jointTraining" && !["", "separate"].includes(value) || key === "trainingException" && !["", "section7"].includes(value)) return Response.json({error:"Ungültige Ausbildungsart."},{status:400});
      data[key] = value;
    }
    if (data.trainingStart && data.trainingEnd && data.trainingEnd < data.trainingStart) return Response.json({ error: "Das Ende darf nicht vor dem Beginn liegen." }, { status: 400 });
    await db.update(students).set({ data: JSON.stringify(data), updatedAt: new Date().toISOString() }).where(eq(students.id, id));
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Ausbildungsdaten konnten nicht gespeichert werden." }, { status: 500 }); }
}
