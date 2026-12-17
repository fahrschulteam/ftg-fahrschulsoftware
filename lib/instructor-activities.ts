export type ActivityCategory = "driving" | "theory" | "other";
export type ActivityAppointment = {
  id: string; instructor: string; type: string; title: string; studentId: string | null;
  appointmentDate: string; startTime: string; endTime: string; status: string;
  lessonKind: string; theoryKind: string; coursePart: string; licenseClass: string; branch: string; examKind?: string;
  signatureStatus?: "signed" | "missing" | "not_required"; signedAt?: string;
};
export type StaffActivity = {
  id: string; staffId: string; type: string; title: string; startDate: string; endDate: string;
  startTime: string; endTime: string; status: string; branch: string;
  isPaid: boolean; isPrivate: boolean; requiresProof: boolean;
};
export type ActivityRow = {
  id: string; source: "appointment" | "activity"; sourceId: string; category: ActivityCategory;
  title: string; kind: string; studentId: string | null; branch: string; licenseClass: string;
  startDate: string; endDate: string; startTime: string; endTime: string;
  minutes: number; allDayDays: number; days: number; status: string;
  signatureStatus?: "signed" | "missing" | "not_required"; signedAt?: string;
  isPaid?: boolean; isPrivate?: boolean; requiresProof?: boolean;
};
const excludedStatuses = new Set(["abgesagt", "nicht_erschienen", "versäumt", "storniert"]);
export function activityCounts(row: ActivityRow) { return !excludedStatuses.has(row.status); }
function duration(start: string, end: string) {
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return 0;
  const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  return Math.max(0, toMinutes(end) - toMinutes(start));
}
function dayCount(start: string, end: string) {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000) + 1;
}
// A multi-day activity repeats its recorded time window each calendar day, as in the calendar.
// All-day entries have a day count, never an assumed number of working hours.
// Tätigkeiten (Urlaub, Krankheit, Büro …) werden nicht unterschrieben: ist ihr Zeitraum vorbei, gelten sie als durchgeführt.
function activityStatus(a: { status: string; startDate: string; endDate?: string; endTime?: string }, now: Date) {
  if (a.status !== "geplant") return a.status;
  const day = now.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const time = now.toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
  const end = a.endDate || a.startDate;
  return end < day || (end === day && Boolean(a.endTime) && String(a.endTime) <= time) ? "durchgeführt" : a.status;
}
export function monthlyActivities(month: string, appointments: ActivityAppointment[], activities: StaffActivity[], instructor: { id: string; name: string }, now: Date = new Date()): ActivityRow[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
  const first = `${month}-01`;
  const [year, monthNumber] = month.split("-").map(Number);
  const last = `${month}-${new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()}`;
  const appointmentRows: ActivityRow[] = appointments.filter(a => a.instructor === instructor.name && a.appointmentDate >= first && a.appointmentDate <= last).map(a => ({
    id: `appointment:${a.id}`, source: "appointment", sourceId: a.id,
    category: a.type === "fahrstunde" ? "driving" : a.type === "theorie" || (a.type === "kurs" && a.coursePart === "theorie") ? "theory" : "other",
    title: a.title || (a.type === "fahrstunde" ? a.lessonKind : a.type === "pruefung" ? a.examKind === "theoretisch" ? "Theorieprüfung" : "Praktische Prüfung" : a.type),
    kind: a.type === "fahrstunde" ? a.lessonKind : a.type === "theorie" ? a.theoryKind : a.type,
    studentId: a.studentId, branch: a.branch, licenseClass: a.licenseClass,
    startDate: a.appointmentDate, endDate: a.appointmentDate, startTime: a.startTime, endTime: a.endTime,
    minutes: duration(a.startTime, a.endTime), allDayDays: !a.startTime && !a.endTime ? 1 : 0, days: 1, status: a.status,
    signatureStatus: a.signatureStatus, signedAt: a.signedAt,
  }));
  const activityRows: ActivityRow[] = activities.filter(a => a.staffId === instructor.id && a.startDate <= last && (a.endDate || a.startDate) >= first).map(a => {
    const startDate = a.startDate < first ? first : a.startDate;
    const endDate = (a.endDate || a.startDate) > last ? last : (a.endDate || a.startDate);
    const days = dayCount(startDate, endDate);
    return {
      id: `activity:${a.id}`, source: "activity", sourceId: a.id,
      category: a.type === "theorieunterricht" ? "theory" : "other",
      title: a.title || a.type, kind: a.type, studentId: null, branch: a.branch, licenseClass: "",
      startDate, endDate, startTime: a.startTime, endTime: a.endTime,
      minutes: duration(a.startTime, a.endTime) * days, allDayDays: !a.startTime && !a.endTime ? days : 0,
      days, status: activityStatus(a, now), isPaid: a.isPaid, isPrivate: a.isPrivate, requiresProof: a.requiresProof,
    };
  });
  return [...appointmentRows, ...activityRows];
}
export function activityTotals(rows: ActivityRow[], category: ActivityCategory) {
  const counted = rows.filter(row => row.category === category && activityCounts(row));
  return {
    count: counted.length,
    minutes: counted.reduce((sum, row) => sum + row.minutes, 0),
    allDayDays: counted.reduce((sum, row) => sum + row.allDayDays, 0),
    completed: counted.filter(row => row.status === "durchgeführt").length,
    planned: counted.filter(row => row.status !== "durchgeführt").length,
  };
}
export type ActivitySort = "date" | "title" | "category" | "student" | "duration" | "status";
export function sortActivities(rows: ActivityRow[], sort: ActivitySort, direction: "asc" | "desc", studentName: (id: string | null) => string, label: (value: string) => string = value => value) {
  const key = (row: ActivityRow): string | number => {
    switch (sort) {
      case "title": return label(row.title);
      case "category": return row.category;
      case "student": return studentName(row.studentId) || row.branch;
      case "duration": return row.minutes;
      case "status": return label(row.status);
      default: return `${row.startDate}T${row.startTime}`;
    }
  };
  return [...rows].sort((a, b) => {
    const left = key(a), right = key(b);
    const comparison = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), "de", { numeric: true });
    return (direction === "asc" ? 1 : -1) * (comparison || `${a.startDate}T${a.startTime}`.localeCompare(`${b.startDate}T${b.startTime}`) || a.id.localeCompare(b.id));
  });
}
