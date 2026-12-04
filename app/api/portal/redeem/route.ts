import { hashSecret, randomSecret, portalDb, sessionCookie, SESSION_SECONDS, privateHeaders } from '@/lib/portal-auth';
export async function POST(request: Request) {
  try {
    const body = await request.json() as { token?: string };
    if (typeof body.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)) return Response.json({error:'Dieser Einladungslink ist ungültig.'}, {status:400,headers:privateHeaders});
    const now = new Date().toISOString();
    const invitation = await portalDb().prepare(`UPDATE portal_invitations SET status='used',used_at=? WHERE token_hash=?
      AND status IN ('sent','prepared') AND expires_at>? AND EXISTS (SELECT 1 FROM students WHERE students.id=portal_invitations.student_id AND status!='archiviert') RETURNING id,student_id`).bind(now,await hashSecret(body.token),now).first<{id:string;student_id:string}>();
    if (!invitation) return Response.json({error:'Dieser Link ist abgelaufen, wurde bereits verwendet oder gesperrt. Bitte fordere im Büro einen neuen Zugang an.'},{status:410,headers:privateHeaders});
    const token = randomSecret();
    await portalDb().prepare('INSERT INTO portal_sessions(token_hash,student_id,invitation_id,expires_at,created_at) VALUES(?,?,?,?,?)').bind(await hashSecret(token),invitation.student_id,invitation.id,new Date(Date.now()+SESSION_SECONDS*1000).toISOString(),now).run();
    return Response.json({ok:true},{headers:{...privateHeaders,'Set-Cookie':sessionCookie(request,token)}});
  } catch { return Response.json({error:'Der Zugang konnte nicht aktiviert werden. Bitte versuche es erneut oder wende dich an das Büro.'},{status:503,headers:privateHeaders}); }
}
