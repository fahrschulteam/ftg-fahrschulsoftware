import {officeRequest,privateHeaders} from '@/lib/portal-auth';
import {auditActor} from '@/lib/audit-log';
import {readStudentAccess,sendStudentAccess} from '@/lib/student-app-access';
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context){if(!officeRequest(request))return Response.json({error:'Nicht berechtigt.'},{status:403});try{return Response.json(await readStudentAccess((await params).id),{headers:privateHeaders});}catch(e){return Response.json({error:(e as Error).message},{status:409});}}
export async function POST(request:Request,{params}:Context){if(!officeRequest(request))return Response.json({error:'Nicht berechtigt.'},{status:403});try{return Response.json(await sendStudentAccess((await params).id,await request.json() as Record<string,unknown>,auditActor(request)),{headers:privateHeaders});}catch(e){return Response.json({error:(e as Error).message},{status:409});}}
