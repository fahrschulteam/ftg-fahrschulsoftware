import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";

export function auditActor(request: Request) {
  return request.headers.get("oai-authenticated-user-email")?.trim().toLowerCase() || "Verwaltung";
}

export async function writeAuditLog(input: { entityType: string; entityId: string; action: string; summary: string; details?: Record<string, unknown>; actor?: string }) {
  await getDb().insert(auditLogs).values({
    id: crypto.randomUUID(), entityType: input.entityType.slice(0, 60), entityId: input.entityId.slice(0, 100),
    action: input.action.slice(0, 60), summary: input.summary.slice(0, 500), details: JSON.stringify(input.details || {}),
    actor: (input.actor || "Verwaltung").slice(0, 100), createdAt: new Date().toISOString(),
  });
}
