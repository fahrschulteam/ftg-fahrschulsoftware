import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { importRunItems, importRuns, students } from "../../../../db/schema";
import { withDatevDebtor } from "../../../../lib/datev";

type ImportRecord = Record<string, unknown>;
type AnalysisRow = {
  rowNumber: number;
  status: "ready" | "duplicate" | "invalid";
  message: string;
  sourceKey: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  licenseClasses: string[];
  record: ImportRecord;
};

function clean(value: unknown, max = 250) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function normalizeName(value: string) {
  return value.trim().toLocaleLowerCase("de-DE").replace(/\s+/g, " ");
}

function normalizeDate(value: unknown) {
  const raw = clean(value, 30);
  if (!raw) return "";
  const german = raw.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/);
  if (german) return [german[3], german[2].padStart(2, "0"), german[1].padStart(2, "0")].join("-");
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return [iso[1], iso[2].padStart(2, "0"), iso[3].padStart(2, "0")].join("-");
  return raw;
}

function parseClasses(record: ImportRecord) {
  const raw = Array.isArray(record.licenseClasses)
    ? record.licenseClasses
    : clean(record.licenseClasses || record.licenseClass, 200).split(/[;,|/+]/);
  return [...new Set(raw.map((value) => clean(value, 20).toUpperCase()).filter(Boolean))].slice(0, 10);
}

function personKey(firstName: string, lastName: string, birthDate: string) {
  if (!firstName || !lastName || !birthDate) return "";
  return [normalizeName(firstName), normalizeName(lastName), birthDate].join("|");
}

async function analyze(records: ImportRecord[]) {
  const existing = await getDb().select({
    id: students.id,
    firstName: students.firstName,
    lastName: students.lastName,
    birthDate: students.birthDate,
  }).from(students);
  const existingKeys = new Set(existing.map((row) => personKey(row.firstName, row.lastName, row.birthDate)).filter(Boolean));
  const fileKeys = new Set<string>();
  const rows: AnalysisRow[] = records.map((record, index) => {
    const firstName = clean(record.firstName, 120);
    const lastName = clean(record.lastName, 120);
    const birthDate = normalizeDate(record.birthDate);
    const sourceKey = clean(record.studentNo, 80);
    const licenseClasses = parseClasses(record);
    const key = personKey(firstName, lastName, birthDate);
    let status: AnalysisRow["status"] = "ready";
    let message = "Bereit zur Übernahme";
    if (!firstName || !lastName) {
      status = "invalid";
      message = "Vor- oder Nachname fehlt";
    } else if (key && existingKeys.has(key)) {
      status = "duplicate";
      message = "Name und Geburtsdatum sind bereits vorhanden";
    } else if (key && fileKeys.has(key)) {
      status = "duplicate";
      message = "Datensatz kommt in dieser Datei mehrfach vor";
    }
    if (key) fileKeys.add(key);
    return { rowNumber: index + 2, status, message, sourceKey, firstName, lastName, birthDate, licenseClasses, record };
  });
  return {
    total: rows.length,
    ready: rows.filter((row) => row.status === "ready").length,
    duplicates: rows.filter((row) => row.status === "duplicate").length,
    invalid: rows.filter((row) => row.status === "invalid").length,
    rows,
  };
}

export async function GET() {
  try {
    const runs = await getDb().select().from(importRuns).orderBy(desc(importRuns.createdAt)).limit(12);
    return Response.json({ runs: runs.map((run) => ({ ...run, summary: JSON.parse(run.summary || "{}") })) });
  } catch {
    return Response.json({ runs: [], unavailable: true });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as Record<string, unknown>;
    const mode = payload.mode === "commit" ? "commit" : "preview";
    const records = Array.isArray(payload.records) ? payload.records.filter((item): item is ImportRecord => !!item && typeof item === "object") : [];
    if (!records.length) return Response.json({ error: "Es wurden keine Datensätze übermittelt." }, { status: 400 });
    if (records.length > 5000) return Response.json({ error: "Pro Import sind höchstens 5.000 Datensätze möglich." }, { status: 400 });
    const analysis = await analyze(records);
    if (mode === "preview") return Response.json({ analysis });
    if (payload.confirmed !== true) return Response.json({ error: "Der geprüfte Import muss vor der Übernahme bestätigt werden." }, { status: 400 });

    const db = getDb();
    const runId = crypto.randomUUID();
    const now = new Date().toISOString();
    const source = clean(payload.source, 80) || "DEGENER";
    const fileName = clean(payload.fileName, 180);
    await db.insert(importRuns).values({
      id: runId, type: "students", source, fileName, status: "running", totalRows: analysis.total,
      duplicateCount: analysis.duplicates, invalidCount: analysis.invalid,
      summary: JSON.stringify({ ready: analysis.ready }), createdAt: now,
    });

    let created = 0;
    const messages: string[] = [];
    for (const row of analysis.rows) {
      let recordId: string | null = null;
      if (row.status === "ready") {
        recordId = crypto.randomUUID();
        const firstClass = row.licenseClasses[0] || "B";
        const legacyNo = clean(row.record.studentNo, 80);
        const studentNo = "FTG-" + now.slice(0, 4) + "-" + recordId.slice(0, 6).toUpperCase();
        const importedData = await withDatevDebtor({
          street: clean(row.record.street, 160), houseNo: clean(row.record.houseNo, 30),
          postalCode: clean(row.record.postalCode, 20), city: clean(row.record.city, 120),
          licenseClasses: row.licenseClasses.length ? row.licenseClasses : [firstClass],
          legacyStudentNo: legacyNo, importSource: source, importRunId: runId,
        });
        await db.insert(students).values({
          id: recordId, studentNo, firstName: row.firstName, lastName: row.lastName,
          birthDate: row.birthDate, email: clean(row.record.email, 180).toLowerCase(), phone: clean(row.record.phone, 60),
          branch: clean(row.record.branch, 120) || "Darme · Hauptstelle", licenseClass: firstClass,
          status: clean(row.record.status, 40) || "aktiv", source, data: JSON.stringify(importedData), createdAt: now, updatedAt: now,
        });
        created += 1;
      } else {
        messages.push("Zeile " + row.rowNumber + ": " + row.message);
      }
      await db.insert(importRunItems).values({
        id: crypto.randomUUID(), runId, rowNumber: row.rowNumber, sourceKey: row.sourceKey,
        recordType: "student", recordId, status: row.status === "ready" ? "created" : row.status,
        message: row.message, createdAt: now,
      });
    }
    const completedAt = new Date().toISOString();
    await db.update(importRuns).set({
      status: "completed", createdCount: created, completedAt,
      summary: JSON.stringify({ ready: analysis.ready, created, duplicates: analysis.duplicates, invalid: analysis.invalid }),
    }).where(eq(importRuns.id, runId));
    return Response.json({ runId, created, duplicates: analysis.duplicates, invalid: analysis.invalid, messages, analysis }, { status: 201 });
  } catch (error) {
    console.error("student import failed", error);
    return Response.json({ error: "Der Import konnte nicht durchgeführt werden." }, { status: 500 });
  }
}
