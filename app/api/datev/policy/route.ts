import { rawDb } from '@/db';
import { DATEV_POLICY_KEY, readDatevPolicy } from '@/lib/datev-policy';
import { auditActor, writeAuditLog } from '@/lib/audit-log';
export async function GET() {
  try { return Response.json(await readDatevPolicy(),{headers:{'cache-control':'no-store'}}); }
  catch { return Response.json({error:'DATEV-Freigaben konnten nicht geladen werden.'},{status:503}); }
}
export async function PUT(request:Request) {
  try {
    const p=await request.json() as Record<string, unknown>;
    if(typeof p.bookingExports!=='boolean'||typeof p.cashTransfer!=='boolean'||p.directInterface===true) return Response.json({error:'Ungültige Freigaben. Eine direkte Schnittstelle ist nicht verfügbar.'},{status:400});
    if(p.bookingExports && (p.approved!==true || typeof p.approvalNote!=='string' || p.approvalNote.trim().length<10)) return Response.json({error:'Für Buchungsstapel ist eine gesonderte Freigabe mit Prüfnotiz erforderlich.'},{status:400});
    const before=await readDatevPolicy(), now=new Date().toISOString();
    const policy={bookingExports:p.bookingExports,cashTransfer:p.cashTransfer,directInterface:false};
    // Record the approval first. If it cannot be recorded, no feature is enabled.
    await writeAuditLog({entityType:'datev',entityId:DATEV_POLICY_KEY,action:'Freigaben geändert',summary:policy.bookingExports?'DATEV-Buchungsstapel gesondert freigegeben.':'DATEV Light: Buchungsstapel gesperrt.',actor:auditActor(request),details:{reason:String(p.approvalNote||'Light-Einstellungen').slice(0,500),before,after:policy}});
    await rawDb().prepare('INSERT INTO app_settings(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at').bind(DATEV_POLICY_KEY,JSON.stringify(policy),now).run();
    return Response.json(policy);
  } catch { return Response.json({error:'DATEV-Freigaben wurden nicht gespeichert. Bitte erneut laden.'},{status:503}); }
}
