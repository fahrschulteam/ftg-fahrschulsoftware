import {transitionOf,currentBillingServices} from './legacy-transition';
export type ReportStudent = {id:string;studentNo:string;firstName:string;lastName:string;branch:string;licenseClass:string;status:string;createdAt:string;data:string};
export type ReportRegistration = Omit<ReportStudent,'studentNo'> & {referenceNo:string};
export type EnrollmentRow = {id:string;number:string;name:string;date:string;branch:string;classes:string[];status:string;source:string;enrolled:boolean};
export type EnrollmentFilters = {from:string;to:string;branch:string;licenseClass:string;groupBy:'class'|'branch'|'branch-class';scope:'enrolled'|'all'|'pending'|'rejected'};
export type DebtFilters = {branch:string;minimumCents:number;includeCredits:boolean;includeUnbilled:boolean;includeZero?:boolean};
export type DebtInvoice = {id:string;studentId:string;grossAmountCents:number;status:string;documentType:string};
export type Allocation = {invoiceId:string;bankEntryId:string;amountCents:number};
export type DebtCash = {id:string;kind:string;amountCents:number;note:string};
export type DebtBank = {id:string;invoiceId:string|null;amountCents:number};
export type DebtService = {serviceDate?:string;studentId:string;status:string;invoiceId:string|null;quantity:number;unitPriceCents:number;taxRate:number};
export type DebtRow = {id:string;number:string;name:string;branch:string;classes:string[];status:string;invoicedCents:number;paymentsCents:number;unbilledCents:number;legacyCents:number;balanceCents:number;manualPaidCents:number};
export function jsonData(value:string):Record<string,unknown>{try{const d=JSON.parse(value);return d&&typeof d==='object'&&!Array.isArray(d)?d:{}}catch{return {}}}
export function classesFor(row:{data:string;licenseClass:string}){const d=jsonData(row.data);const values=Array.isArray(d.licenseClasses)&&d.licenseClasses.length?d.licenseClasses:[row.licenseClass];return [...new Set(values.flatMap(v=>typeof v==='string'?v.split(/[,/+]/).map(x=>x.trim()).filter(Boolean):[]))].sort((a,b)=>a.localeCompare(b,'de'))}
export function dateValid(value:string){return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value}
export function berlinDate(value:string){if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;const normalized=value.includes('T')?value:value.replace(' ','T')+'Z';const d=new Date(normalized);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(d):''}
const branchName=(s:string)=>s.trim()||'Ohne Standort';
const compare=(a:{name:string;id:string},b:{name:string;id:string})=>a.name.localeCompare(b.name,'de')||a.id.localeCompare(b.id);
export function enrollmentReport(students:ReportStudent[],registrations:ReportRegistration[],filters:EnrollmentFilters,legacy:Array<{studentId:string;licenseClass:string;date:string}>=[]){
  const byStudent=new Map<string,ReportRegistration>();
  for(const r of registrations){const id=jsonData(r.data).acceptedStudentId;if(typeof id==='string'&&!byStudent.has(id))byStudent.set(id,r)}
  const studentIds=new Set(students.map(s=>s.id));
  // Aus Fahrschuloffice übernommene Schüler: Das Anlagedatum ist nur der Tag der Übernahme.
  // Maßgeblich ist das Datum je Ausbildung; Klassen mit gleichem Datum sind eine Anmeldung.
  const history=new Map<string,Map<string,Set<string>>>();
  for(const t of legacy){const dates=history.get(t.studentId)||new Map<string,Set<string>>();const set=dates.get(t.date)||new Set<string>();set.add(t.licenseClass);dates.set(t.date,set);history.set(t.studentId,dates)}
  const rows:EnrollmentRow[]=students.flatMap(s=>{const r=byStudent.get(s.id),d=jsonData(s.data),base={number:s.studentNo,name:`${s.lastName}, ${s.firstName}`,branch:branchName(s.branch),status:s.status,enrolled:true};
   if(!history.has(s.id)&&!d.legacySourceId)return[{id:s.id,date:berlinDate(r?.createdAt||s.createdAt),classes:classesFor(s),source:r?'Online':'Schülerakte',...base}];
   const dates=new Map([...(history.get(s.id)||[])].map(([date,set])=>[date,new Set(set)])),known=new Set([...dates.values()].flatMap(set=>[...set])),own=(d.classTraining&&typeof d.classTraining==='object'?d.classTraining:{}) as Record<string,Record<string,unknown>>;
   const result:EnrollmentRow[]=[];
   for(const c of classesFor(s))if(!known.has(c)){const day=r?berlinDate(r.createdAt):String(own[c]?.contractDate||own[c]?.trainingStart||'');if(!dateValid(day))continue;result.push({id:`${s.id}:neu:${c}`,date:day,classes:[c],source:r?'Online':'Schülerakte',...base})}
   for(const [date,set] of dates)result.push({id:`${s.id}:${date}`,date,classes:[...set].sort((a,b)=>a.localeCompare(b,'de')),source:'Fahrschuloffice',...base});
   return result});
  for(const r of registrations){const d=jsonData(r.data);if(typeof d.acceptedStudentId==='string'&&studentIds.has(d.acceptedStudentId))continue;rows.push({id:`registration:${r.id}`,number:r.referenceNo,name:`${r.lastName}, ${r.firstName}`,date:berlinDate(r.createdAt),branch:branchName(r.branch),classes:classesFor(r),status:r.status,source:'Online',enrolled:r.status==='übernommen'})}
  const branches=[...new Set(rows.map(r=>r.branch))].sort((a,b)=>a.localeCompare(b,'de'));
  const classes=[...new Set(rows.flatMap(r=>r.classes))].sort((a,b)=>a.localeCompare(b,'de'));
  const selected=rows.filter(r=>r.date>=filters.from&&r.date<=filters.to&&(!filters.branch||r.branch===filters.branch)&&(!filters.licenseClass||r.classes.includes(filters.licenseClass))&&(filters.scope==='all'||(filters.scope==='enrolled'?r.enrolled:filters.scope==='rejected'?!r.enrolled&&r.status==='abgelehnt':!r.enrolled&&r.status!=='abgelehnt'))).sort((a,b)=>a.date.localeCompare(b.date)||compare(a,b));
  const groups=new Map<string,EnrollmentRow[]>();
  for(const row of selected){const cs=filters.licenseClass?[filters.licenseClass]:row.classes.length?row.classes:['Ohne Klasse'];const keys=filters.groupBy==='branch'?[row.branch]:cs.map(c=>filters.groupBy==='branch-class'?`${row.branch} · Klasse ${c}`:`Klasse ${c}`);for(const key of keys){if(!groups.has(key))groups.set(key,[]);groups.get(key)!.push(row)}}
  return{kind:'enrollments' as const,filters,branches,classes,total:selected.length,classAssignments:selected.reduce((n,r)=>n+(filters.licenseClass?1:Math.max(1,r.classes.length)),0),groups:[...groups].sort(([a],[b])=>a.localeCompare(b,'de')).map(([title,rows])=>({title,rows,count:rows.length}))};
}
export function debtReport(students:ReportStudent[],invoices:DebtInvoice[],allocations:Allocation[],cash:DebtCash[],bank:DebtBank[],services:DebtService[],filters:DebtFilters){
  const rows=new Map<string,DebtRow>(students.map(s=>[s.id,{id:s.id,number:s.studentNo,name:`${s.lastName}, ${s.firstName}`,branch:branchName(s.branch),classes:classesFor(s),status:s.status,invoicedCents:0,paymentsCents:0,unbilledCents:0,legacyCents:0,balanceCents:0,manualPaidCents:0}]));
  // Altsalden aus Fahrschuloffice (fester Stand der Saldenliste) zählen mit, solange sie nicht als abgegolten bestätigt sind.
  const dataOf=new Map(students.map(s=>[s.id,jsonData(s.data)])),legacyDates=new Set<string>();
  for(const row of rows.values()){const t=transitionOf(dataOf.get(row.id)||{});if(!t||t.closed||typeof t.balanceCents!=='number'||!t.balanceCents)continue;row.legacyCents=t.balanceCents;if(t.balanceAsOf)legacyDates.add(t.balanceAsOf)}
  const bills=new Map(invoices.map(i=>[i.id,i]));
  const allocationCount=new Map<string,number>(),usedBySource=new Map<string,number>();
  let unassignedBankCents=0,unassignedBankCount=0,orphanInvoices=0,unpricedServices=0;
  for(const p of allocations){allocationCount.set(p.invoiceId,(allocationCount.get(p.invoiceId)||0)+1);usedBySource.set(p.bankEntryId,(usedBySource.get(p.bankEntryId)||0)+p.amountCents);const bill=bills.get(p.invoiceId);if(!bill)continue;const row=rows.get(bill.studentId);if(row)row.paymentsCents+=p.amountCents;}
  const legacyPaymentEvidence=new Set([...bank.map(b=>b.invoiceId||""),...cash.map(c=>String(jsonData(c.note).invoiceId||""))]);
  for(const bill of invoices){const row=rows.get(bill.studentId);if(!row){orphanInvoices++;continue}if(['entwurf','storniert'].includes(bill.status)||bill.documentType==='storno')continue;row.invoicedCents+=bill.grossAmountCents;if(bill.status==='bezahlt'&&!allocationCount.has(bill.id)&&!legacyPaymentEvidence.has(bill.id)){row.paymentsCents+=bill.grossAmountCents;row.manualPaidCents+=bill.grossAmountCents}}
  // Allocated payments are already included. Only the residual of each source is added.
  for(const entry of cash){const meta=jsonData(entry.note);const row=rows.get(String(meta.customerId||''));if(!row||!['einnahme','ausgabe'].includes(entry.kind))continue;row.paymentsCents+=(entry.kind==='einnahme'?1:-1)*entry.amountCents-(usedBySource.get(`cash:${entry.id}`)||0)}
  for(const entry of bank){if(entry.amountCents===0)continue;const remainder=entry.amountCents-(usedBySource.get(entry.id)||0);if(remainder===0)continue;const owner=entry.invoiceId?rows.get(bills.get(entry.invoiceId)?.studentId||''):undefined;if(owner){owner.paymentsCents+=remainder;continue}if(remainder>0){unassignedBankCents+=remainder;unassignedBankCount++}}
  for(const s of services){const row=rows.get(s.studentId);if(!row||s.status!=='offen'||s.invoiceId||!currentBillingServices(dataOf.get(s.studentId)||{},[s]).length)continue;row.unbilledCents+=Math.round(s.quantity*s.unitPriceCents*(1+s.taxRate/100));if(s.unitPriceCents===0&&(!filters.branch||row.branch===filters.branch))unpricedServices++}
  for(const row of rows.values())row.balanceCents=row.legacyCents+row.invoicedCents-row.paymentsCents+(filters.includeUnbilled?row.unbilledCents:0);
  const selected=[...rows.values()].filter(r=>(!filters.branch||r.branch===filters.branch)&&((r.balanceCents>0&&r.balanceCents>=filters.minimumCents)||(filters.includeCredits&&r.balanceCents<0)||(filters.includeZero&&r.balanceCents===0))).sort((a,b)=>a.branch.localeCompare(b.branch,'de')||b.balanceCents-a.balanceCents||compare(a,b));
  const groups=new Map<string,DebtRow[]>();for(const row of selected){if(!groups.has(row.branch))groups.set(row.branch,[]);groups.get(row.branch)!.push(row)};
  const totals=(items:DebtRow[])=>({count:items.length,receivablesCents:items.reduce((n,r)=>n+Math.max(0,r.balanceCents),0),creditCents:items.reduce((n,r)=>n+Math.max(0,-r.balanceCents),0),netCents:items.reduce((n,r)=>n+r.balanceCents,0)});
  return{kind:'debts' as const,filters,branches:[...new Set([...rows.values()].map(r=>r.branch))].sort((a,b)=>a.localeCompare(b,'de')),groups:[...groups].map(([title,rows])=>({title,rows,...totals(rows)})),totals:totals(selected),warnings:{legacyCount:selected.filter(r=>r.legacyCents!==0).length,legacyAsOf:[...legacyDates].sort().at(-1)||'',unassignedBankCents,unassignedBankCount,orphanInvoices,unpricedServices,manualPaidCents:selected.reduce((n,r)=>n+r.manualPaidCents,0)}};
}
export type EnrollmentReport = ReturnType<typeof enrollmentReport>;
export type DebtReport = ReturnType<typeof debtReport>;
