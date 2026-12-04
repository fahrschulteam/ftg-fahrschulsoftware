import {getDb} from '@/db';
import {students,invoices,paymentAllocations,cashEntries,bankEntries} from '@/db/schema';
import {invoiceList} from '@/lib/invoice-lists';
export async function GET(request:Request){try{
 const p=new URL(request.url).searchParams,kind=p.get('kind')||'open',branch=p.get('branch')||'',minimumCents=Number(p.get('minimumCents')||0);
 if(!['open','overdue'].includes(kind)||branch.length>150||!Number.isSafeInteger(minimumCents)||minimumCents<0||minimumCents>999999999999)return Response.json({error:'Bitte Bericht und Mindestbetrag prüfen.'},{status:400});
 const db=getDb(),[ss,ii,pp,cc,bb]=await db.batch([db.select().from(students),db.select().from(invoices),db.select().from(paymentAllocations),db.select().from(cashEntries),db.select().from(bankEntries)]);
 return Response.json({...invoiceList(ss,ii,pp,cc,bb,{kind:kind as 'open'|'overdue',branch,minimumCents}),generatedAt:new Date().toISOString()},{headers:{'Cache-Control':'private, no-store'}});
 }catch{return Response.json({error:'Rechnungsliste konnte nicht geladen werden.'},{status:500})}}
