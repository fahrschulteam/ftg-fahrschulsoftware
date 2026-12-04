import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appSettings, staffMembers } from "@/db/schema";

export async function logbookPreferences(staffId: string) {
  const [row] = await getDb().select().from(appSettings).where(eq(appSettings.key, `mobile:${staffId}`)).limit(1);
  const prefs = JSON.parse(row?.value || "{}");
  return { enabled: prefs.logbookEnabled === true, pauseMinutes: Math.max(15, Math.min(240, Number(prefs.logbookPauseMinutes) || 45)) };
}
export async function instructorLogbook(instructor: string) {
  const people = await getDb().select({ id: staffMembers.id, firstName: staffMembers.firstName, lastName: staffMembers.lastName }).from(staffMembers);
  const person = people.find(p => `${p.firstName} ${p.lastName}` === instructor);
  return person ? { staffId: person.id, ...(await logbookPreferences(person.id)) } : { staffId: "", enabled: false, pauseMinutes: 45 };
}
