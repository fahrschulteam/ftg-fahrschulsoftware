import { getDb } from '@/db';
import {students,studentEvents,invoices,paymentAllocations,cashEntries,bankEntries,serviceEntries,appSettings,appointments} from '@/db/schema';
import {withAppointmentClasses} from '@/lib/auto-messages';
import {loadLegacyPayers,loadLegacyTrainingTotals,withLegacyPayers} from '@/lib/legacy-reports-load';
import {loadLegacyPractice} from '@/lib/legacy-events-load';
import {like} from 'drizzle-orm';
import {studentList,listTitles} from '@/lib/student-lists';
import {currentBillingServices} from '@/lib/legacy-transition';
import {debtReport,dateValid,jsonData} from '@/lib/office-reports';
export async function GET(request:Request){try{
 const p=new URL(request.url).searchParams,kind=p.get('kind')||'birthdays',branch=p.get('branch')||'',licenseClass=p.get('licenseClass')||'',scope=p.get('scope')||'active',from=p.get('from')||'',to=p.get('to')||'';
 if(![...Object.keys(listTitles),'balances','minimum','services'].includes(kind)||!['active','archived','all'].includes(scope)||branch.length>150||licenseClass.length>30)return Response.json({error:'Ungültige Berichtsauswahl.'},{status:400});
 if(kind==='birthdays'&&(!dateValid(from)||!dateValid(to)||from>to||Number(to.slice(0,4))-Number(from.slice(0,4))>5))return Response.json({error:'Bitte einen gültigen Zeitraum bis maximal fünf Jahre wählen.'},{status:400});
 const minimumCents=Number(p.get('minimumCents')||'0');if(!Number.isSafeInteger(minimumCents)||minimumCents<0||minimumCents>999999999999)return Response.json({error:'Ungültiger Mindestbetrag.'},{status:400});
 const db=getDb();let report;let serviceDetails:Array<{studentId:string;description:string;quantity:number;grossCents:number;status:string}>=[];
 if(['balances','minimum','services'].includes(kind)){
  const [ss,ii,pp,cc,bb,se]=await db.batch([db.select().from(students),db.select().from(invoices),db.select().from(paymentAllocations),db.select().from(cashEntries),db.select().from(bankEntries),db.select().from(serviceEntries)]);
  if(kind==='services'){const owners=new Map(ss.map(s=>[s.id,jsonData(s.data)]));const grouped=new Map<string,typeof serviceDetails[number]>();for(const entry of se){if(entry.status==='storniert'||entry.status==='offen'&&!currentBillingServices(owners.get(entry.studentId)||{},[entry]).length)continue;const key=[entry.studentId,entry.description,entry.status].join('\u0000');const row=grouped.get(key)||{studentId:entry.studentId,description:entry.description,quantity:0,grossCents:0,status:entry.status};row.quantity+=entry.quantity;row.grossCents+=Math.round(entry.quantity*entry.unitPriceCents*(1+entry.taxRate/100));grouped.set(key,row);}serviceDetails=[...grouped.values()];}
  report=debtReport(ss,ii,pp,cc,bb,se,{branch,minimumCents:kind==='minimum'?minimumCents:0,includeCredits:p.get('includeCredits')!=='false',includeUnbilled:true,includeZero:kind!=='minimum'});
 }else{
  const [ss,es]=await db.batch([db.select().from(students),db.select().from(studentEvents)]);
  const followUps:Record<string,string>={};
  if(kind==='doubleclass')for(const row of await db.select().from(appSettings).where(like(appSettings.key,'auto:followup:%'))){const [, , studentId]=row.key.split(':');try{const v=JSON.parse(row.value) as {sentOn?:string};followUps[studentId]=v.sentOn||row.updatedAt.slice(0,10)}catch{followUps[studentId]=row.updatedAt.slice(0,10)}}
  const listEvents=kind==='doubleclass'?[...withAppointmentClasses(es,new Map((await db.select({id:appointments.id,licenseClass:appointments.licenseClass}).from(appointments)).filter(a=>a.licenseClass).map(a=>[a.id,a.licenseClass]))),...await loadLegacyPractice(scope)]:kind==='training'?[...es,...await loadLegacyTrainingTotals(scope)]:es;
  const listStudents=['payers','debtors'].includes(kind)?withLegacyPayers(ss,await loadLegacyPayers()):ss;
  report=studentList(listStudents,listEvents,{kind,branch,licenseClass,scope,from,to},followUps);
 }
 return Response.json({...report,serviceDetails,generatedAt:new Date().toISOString()},{headers:{'Cache-Control':'private, no-store'}});
}catch{return Response.json({error:'Bericht konnte nicht geladen werden.'},{status:500})}}
