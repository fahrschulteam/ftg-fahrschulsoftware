import {refreshDeliveryStatus} from '@/lib/mail-delivery';
import {runInstallmentReminders} from '@/lib/installment-reminders';
import {getDb} from '@/db';
import {communicationMessages} from '@/db/schema';
import {desc,like} from 'drizzle-orm';
export async function GET(){await refreshDeliveryStatus(undefined,true);const messages=await getDb().select().from(communicationMessages).where(like(communicationMessages.relatedContractId,'rate:%')).orderBy(desc(communicationMessages.createdAt)).limit(100);return Response.json({messages});}
export async function POST(request:Request){try{const body=await request.json() as {dryRun?:boolean};return Response.json(await runInstallmentReminders(body.dryRun!==false));}catch{return Response.json({error:'Raten-Erinnerungen konnten nicht geprüft werden.'},{status:500});}}
