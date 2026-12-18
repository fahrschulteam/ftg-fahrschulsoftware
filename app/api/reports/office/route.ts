import { getDb } from '@/db';
import { students, registrations, invoices, paymentAllocations, cashEntries, bankEntries, serviceEntries } from '@/db/schema';
import { loadLegacyEnrollments } from '@/lib/legacy-reports-load';
import { enrollmentReport, debtReport, dateValid, type EnrollmentFilters } from '@/lib/office-reports';
export async function GET(request:Request){
  try{
    const p=new URL(request.url).searchParams,kind=p.get('kind'),db=getDb();
    const branch=(p.get('branch')||'').trim();if(branch.length>150)return Response.json({error:'Ungültiger Standort.'},{status:400});
    const studentSelect=db.select({id:students.id,studentNo:students.studentNo,firstName:students.firstName,lastName:students.lastName,branch:students.branch,licenseClass:students.licenseClass,status:students.status,createdAt:students.createdAt,data:students.data}).from(students);
    let report;
    if(kind==='enrollments'){
      const from=p.get('from')||'',to=p.get('to')||'',groupBy=p.get('groupBy')||'class',scope=p.get('scope')||'enrolled',licenseClass=p.get('licenseClass')||'';
      if(!dateValid(from)||!dateValid(to)||from>to||!['class','branch','branch-class'].includes(groupBy)||!['enrolled','all','pending','rejected'].includes(scope)||licenseClass.length>30)return Response.json({error:'Bitte einen gültigen Zeitraum und gültige Filter auswählen.'},{status:400});
      const [[ss,rs],legacy]=await Promise.all([db.batch([studentSelect,db.select().from(registrations)]),loadLegacyEnrollments()]);
      report=enrollmentReport(ss,rs,{from,to,branch,licenseClass,groupBy,scope} as EnrollmentFilters,legacy);
    }else if(kind==='debts'){
      const minimumCents=Number(p.get('minimumCents')||'0');if(!Number.isSafeInteger(minimumCents)||minimumCents<0||minimumCents>999999999999||!['true','false'].includes(p.get('includeCredits')||'false')||!['true','false'].includes(p.get('includeUnbilled')||'false'))return Response.json({error:'Bitte einen gültigen Mindestbetrag ab 0 EUR eingeben.'},{status:400});
      const [ss,ii,pp,cc,bb,se]=await db.batch([studentSelect,db.select().from(invoices),db.select().from(paymentAllocations),db.select().from(cashEntries),db.select().from(bankEntries),db.select().from(serviceEntries)]);
      report=debtReport(ss,ii,pp,cc,bb,se,{branch,minimumCents,includeCredits:p.get('includeCredits')==='true',includeUnbilled:true});
    }else return Response.json({error:'Unbekannte Auswertung.'},{status:400});
    return Response.json({...report,generatedAt:new Date().toISOString()},{headers:{'Cache-Control':'private, no-store'}});
  }catch{return Response.json({error:'Auswertung konnte nicht geladen werden. Bitte erneut versuchen.'},{status:500})}
}
