import { and, eq, gte, lte, ne } from "drizzle-orm";
import { getDb } from "../../../../db";
import { appointments, serviceEntries, staffActivities, staffMembers, students } from "../../../../db/schema";

type NumberRow = Record<string, number | string>;
const practiceKeys = ["uebungsfahrt", "grundfahraufgabe", "ueberland", "autobahn", "dunkelheit", "unterweisung", "pruefungsfahrt", "testfahrt", "perfektionsfahrt"];
const labels: Record<string, string> = { fahrstunde: "Praxis", theorie: "Theorie", pruefung: "Prüfung", kurs: "Kurs", beratung: "Beratung", sonstiges: "Sonstiges", uebungsfahrt: "Übungsfahrt", grundfahraufgabe: "Grundfahraufgaben", ueberland: "Überlandfahrt", autobahn: "Autobahnfahrt", dunkelheit: "Nachtfahrt", unterweisung: "Unterweisung", pruefungsfahrt: "Prüfungsfahrt", testfahrt: "Testfahrt", perfektionsfahrt: "Perfektionsfahrt", grundstoff: "Grundstoff", spezialstoff: "Spezialstoff", theoretisch: "Theorieprüfung", praktisch: "Praxisprüfung" };

function minutesBetween(start: string, end: string) {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(":").map(Number); const [eh, em] = end.split(":").map(Number);
  return Math.max(0, eh * 60 + em - sh * 60 - sm);
}
function eachDate(from: string, to: string) {
  const dates: string[] = []; const cursor = new Date(`${from}T12:00:00Z`); const end = new Date(`${to}T12:00:00Z`);
  while (cursor <= end) { const weekday = cursor.getUTCDay(); if (weekday !== 0 && weekday !== 6) dates.push(cursor.toISOString().slice(0, 10)); cursor.setUTCDate(cursor.getUTCDate() + 1); }
  return dates;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url); const staffId = url.searchParams.get("staffId") ?? ""; const from = url.searchParams.get("from") ?? ""; const to = url.searchParams.get("to") ?? "";
    if (!staffId || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return Response.json({ error: "Fahrlehrer und gültiger Zeitraum sind erforderlich." }, { status: 400 });
    const db = getDb(); const people = await db.select().from(staffMembers).where(eq(staffMembers.id, staffId)).limit(1); const person = people[0];
    if (!person) return Response.json({ error: "Fahrlehrer nicht gefunden." }, { status: 404 });
    const instructor = `${person.firstName} ${person.lastName}`;
    const [allAppointments, activities, studentRows, services] = await Promise.all([
      db.select().from(appointments).where(and(eq(appointments.instructor, instructor), gte(appointments.appointmentDate, from), lte(appointments.appointmentDate, to), ne(appointments.status, "abgesagt"))),
      db.select().from(staffActivities).where(and(eq(staffActivities.staffId, staffId), lte(staffActivities.startDate, to), gte(staffActivities.endDate, from), ne(staffActivities.status, "abgesagt"))),
      db.select({ id: students.id, firstName: students.firstName, lastName: students.lastName, licenseClass: students.licenseClass }).from(students),
      db.select().from(serviceEntries).where(and(gte(serviceEntries.serviceDate, from), lte(serviceEntries.serviceDate, to))),
    ]);
    const studentMap = new Map(studentRows.map((row) => [row.id, row])); const appointmentIds = new Set(allAppointments.map((row) => row.id)); const serviceMap = new Map(services.filter((row) => row.appointmentId && appointmentIds.has(row.appointmentId)).map((row) => [row.appointmentId, row]));
    const recorded = allAppointments.filter((row) => row.status === "durchgeführt" || row.type === "pruefung" && row.examResult !== "ausstehend");

    const practice = new Map<string, NumberRow>(); const theory = new Map<string, NumberRow>(); const courses = new Map<string, NumberRow>();
    for (const row of recorded) {
      const student = row.studentId ? studentMap.get(row.studentId) : undefined; const licenseClass = row.licenseClass || student?.licenseClass || "Ohne Klasse"; const minutes = minutesBetween(row.startTime, row.endTime);
      if (row.type === "fahrstunde") { const entry = practice.get(licenseClass) ?? { licenseClass, sum: 0 }; for (const key of practiceKeys) if (!(key in entry)) entry[key] = 0; entry[row.lessonKind] = Number(entry[row.lessonKind] || 0) + minutes; entry.sum = Number(entry.sum) + minutes; practice.set(licenseClass, entry); }
      if (row.type === "theorie") { const entry = theory.get(licenseClass) ?? { licenseClass, grundstoff: 0, spezialstoff: 0, sum: 0 }; const key = row.theoryKind === "spezialstoff" ? "spezialstoff" : "grundstoff"; entry[key] = Number(entry[key]) + minutes; entry.sum = Number(entry.sum) + minutes; theory.set(licenseClass, entry); }
      if (row.type === "kurs") { const key = row.title || licenseClass; const entry = courses.get(key) ?? { licenseClass: key, theorie: 0, praxis: 0, sum: 0 }; const part = row.coursePart === "praxis" ? "praxis" : "theorie"; entry[part] = Number(entry[part]) + minutes; entry.sum = Number(entry.sum) + minutes; courses.set(key, entry); }
    }

    const activityRows = new Map<string, NumberRow>(); const activityDetails: Array<{ date: string; title: string; category: string; minutes: number; paid: boolean; proof: boolean; private: boolean }> = [];
    for (const raw of activities) {
      const row = raw.isPrivate ? { ...raw, title: "Privat" } : raw;
      const dates = eachDate(row.startDate < from ? from : row.startDate, row.endDate > to ? to : row.endDate); const perDay = row.startTime && row.endTime ? minutesBetween(row.startTime, row.endTime) : person.dailyTargetMinutes; const minutes = dates.length * perDay;
      const entry = activityRows.get(row.title) ?? { title: row.title, proofPaid: 0, proof: 0, paid: 0, neither: 0, sum: 0 };
      const bucket = row.requiresProof && row.isPaid ? "proofPaid" : row.requiresProof ? "proof" : row.isPaid ? "paid" : "neither"; entry[bucket] = Number(entry[bucket]) + minutes; entry.sum = Number(entry.sum) + minutes; activityRows.set(row.title, entry);
      activityDetails.push({ date: row.startDate === row.endDate ? row.startDate : `${row.startDate}–${row.endDate}`, title: row.title, category: row.isPrivate ? "Privat / unbezahlt" : row.requiresProof && row.isPaid ? "Nachweispflichtig und vergütet" : row.requiresProof ? "Nachweispflichtig" : row.isPaid ? "Vergütet" : "Weder noch", minutes, paid: row.isPaid, proof: row.requiresProof, private: row.isPrivate });
    }

    const revenueDetails = recorded.map((row) => {
      const service = serviceMap.get(row.id); const student = row.studentId ? studentMap.get(row.studentId) : undefined; const grossCents = service ? Math.round(service.unitPriceCents * service.quantity * (100 + service.taxRate) / 100) : 0;
      return { date: row.appointmentDate, student: student ? `${student.lastName}, ${student.firstName}` : "Gruppentermin", type: labels[row.type] ?? row.type, detail: row.type === "fahrstunde" ? labels[row.lessonKind] ?? row.lessonKind : row.title || labels[row.type] || row.type, licenseClass: row.licenseClass || student?.licenseClass || "", minutes: minutesBetween(row.startTime, row.endTime), grossCents, billingStatus: service?.status ?? "ohne Leistungsposition" };
    }).sort((a, b) => a.date.localeCompare(b.date));
    const revenueSummary = Array.from(revenueDetails.reduce((map, row) => { const key = `${row.type}|${row.licenseClass}`; const entry = map.get(key) ?? { type: row.type, licenseClass: row.licenseClass, count: 0, minutes: 0, grossCents: 0 }; entry.count += 1; entry.minutes += row.minutes; entry.grossCents += row.grossCents; map.set(key, entry); return map; }, new Map<string, { type: string; licenseClass: string; count: number; minutes: number; grossCents: number }>()).values());

    const examRows = recorded.filter((row) => row.type === "pruefung" && row.examResult !== "ausstehend");
    const exams = Array.from(examRows.reduce((map, row) => { const student = row.studentId ? studentMap.get(row.studentId) : undefined; const licenseClass = row.licenseClass || student?.licenseClass || "Ohne Klasse"; const key = `${row.examKind}|${licenseClass}`; const entry = map.get(key) ?? { examKind: labels[row.examKind] ?? row.examKind, licenseClass, total: 0, passed: 0, failed: 0, rate: 0 }; entry.total += 1; if (row.examResult === "bestanden") entry.passed += 1; else entry.failed += 1; entry.rate = Math.round(entry.passed / entry.total * 1000) / 10; map.set(key, entry); return map; }, new Map<string, { examKind: string; licenseClass: string; total: number; passed: number; failed: number; rate: number }>()).values());

    const appointmentWork = recorded.map((row) => ({ date: row.appointmentDate, title: row.title || labels[row.type] || row.type, category: labels[row.type] || row.type, minutes: minutesBetween(row.startTime, row.endTime), paid: row.type !== "sonstiges", proof: row.type === "fahrstunde" || row.type === "theorie" || row.type === "pruefung", private: false }));
    const workDetails = [...appointmentWork, ...activityDetails].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const workTotals = workDetails.reduce((sum, row) => { const minutes = Number(row.minutes); sum.total += minutes; if (row.paid) sum.paid += minutes; if (row.proof) sum.proof += minutes; if (row.private) sum.private += minutes; return sum; }, { total: 0, paid: 0, proof: 0, private: 0 });
    return Response.json({ meta: { staffId, instructor, employeeNo: person.employeeNo, from, to, dailyTargetMinutes: person.dailyTargetMinutes, generatedAt: new Date().toISOString() }, practice: Array.from(practice.values()), theory: Array.from(theory.values()), courses: Array.from(courses.values()), activities: Array.from(activityRows.values()), revenueSummary, revenueDetails, exams, workDetails, workTotals });
  } catch (error) { console.error("instructor report failed", error); return Response.json({ error: "Auswertung konnte nicht erstellt werden." }, { status: 500 }); }
}
