import { and, eq, ne, or } from "drizzle-orm";
import { getDb } from "../db";
import { mobileAttendance } from "../db/schema";
export async function hasRecordedAttendance(appointmentId: string) {
  return Boolean((await getDb().select({ id: mobileAttendance.id }).from(mobileAttendance).where(and(eq(mobileAttendance.appointmentId, appointmentId), or(ne(mobileAttendance.status, "geplant"), ne(mobileAttendance.signedAt, "")))).limit(1))[0]);
}
