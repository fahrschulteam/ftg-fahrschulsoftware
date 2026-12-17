export const mobileDefaults = {
  vehicle: "", branch: "", duration: 45, instructorSignature: "",
  rememberLastStudent: false, pastDays: 0, futureDays: 90, calendarInterval: 15,
  dayInterval: 15, weekInterval: 15, weekDays: 6 as 6 | 7,
  startPage: "plan", theme: "system", federalState: "NI",
  showHolidays: true, warnHolidays: true, warnAvailability: true,
  showPrice: true, showBalance: true, smsArrivalEnabled: false,
  smsAppointmentsEnabled: false, diagramEnabled: true,
  logbookEnabled: false, logbookPauseMinutes: 45,
  weeklyInactiveDigest: true,
  calendarDragEnabled: true,
  installmentAlertsEnabled: true,
  /** Bis zu 6 Lieblingsfahrzeuge (Kennzeichen): nur diese erscheinen in Auswahllisten und im Fahrzeugkalender. */
  favoriteVehicles: [] as string[],
};
export type MobilePreferences = typeof mobileDefaults;
export function normalizeMobilePreferences(input: Partial<MobilePreferences>): MobilePreferences {
  const p = {...mobileDefaults, ...input};
  const bounded = (value: unknown, fallback: number, min: number, max: number) => typeof value === "number" && Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : fallback;
  const interval = (value: unknown) => [15,30,45,60].includes(Number(value)) ? Number(value) : 15;
  return {...p, duration: bounded(p.duration,45,15,600), pastDays: bounded(p.pastDays,0,0,90), futureDays: bounded(p.futureDays,90,7,365),
    logbookPauseMinutes: bounded(p.logbookPauseMinutes,45,15,240), weekDays: p.weekDays === 7 ? 7 : 6,
    calendarInterval: interval(p.calendarInterval), dayInterval: interval(input.dayInterval ?? input.calendarInterval), weekInterval: interval(input.weekInterval ?? input.calendarInterval),
    startPage: ["plan","appointments","students","activities","unterricht"].includes(p.startPage) ? p.startPage : "plan",
    theme: ["light","dark","system"].includes(p.theme) ? p.theme : "system", federalState: p.federalState === "NW" ? "NW" : "NI",
    favoriteVehicles: Array.isArray(p.favoriteVehicles) ? [...new Set(p.favoriteVehicles.filter((v): v is string => typeof v === "string" && v.trim() !== "").map((v) => v.slice(0,40)))].slice(0,6) : [],
    vehicle: String(p.vehicle || "").slice(0,120), branch: String(p.branch || "").slice(0,120),
    ...Object.fromEntries(["rememberLastStudent","showHolidays","warnHolidays","warnAvailability","showPrice","showBalance","smsArrivalEnabled","smsAppointmentsEnabled","diagramEnabled","logbookEnabled","weeklyInactiveDigest","calendarDragEnabled","installmentAlertsEnabled"].map(key => [key, typeof p[key as keyof MobilePreferences] === "boolean" ? p[key as keyof MobilePreferences] : mobileDefaults[key as keyof MobilePreferences]])),
  };
}
