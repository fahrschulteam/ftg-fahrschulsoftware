import {berlinDate,dateValid,jsonData,type ReportStudent,type DebtInvoice,type Allocation,type DebtCash,type DebtBank} from './office-reports';
export type ListInvoice=DebtInvoice&{invoiceNo:string;recipient:string;issueDate:string;dueDate:string};
export function invoiceList(students:ReportStudent[],invoices:ListInvoice[],allocations:Allocation[],cash:DebtCash[],bank:DebtBank[],filters:{kind:'open'|'overdue';branch:string;minimumCents:number},today=berlinDate(new Date().toISOString())){
 const people=new Map(students.map(s=>[s.id,s])),paid=new Map<string,number>(),used=new Map<string,number>();
 for(const p of allocations){paid.set(p.invoiceId,(paid.get(p.invoiceId)||0)+p.amountCents);used.set(p.bankEntryId,(used.get(p.bankEntryId)||0)+p.amountCents);}
 const add=(id:string,value:number)=>paid.set(id,(paid.get(id)||0)+value);
 for(const b of bank)if(b.invoiceId)add(b.invoiceId,b.amountCents-(used.get(b.id)||0));
 for(const c of cash){const id=String(jsonData(c.note).invoiceId||'');if(id&&['einnahme','ausgabe'].includes(c.kind))add(id,(c.kind==='einnahme'?1:-1)*c.amountCents-(used.get('cash:'+c.id)||0));}
 const all=invoices.filter(i=>!['entwurf','storniert'].includes(i.status)&&i.documentType!=='storno').map(i=>{
  const person=people.get(i.studentId),payments=paid.has(i.id)?paid.get(i.id)!:i.status==='bezahlt'?i.grossAmountCents:0;
  const openCents=Math.max(0,i.grossAmountCents-payments),validDue=dateValid(i.dueDate);
  return {id:i.id,invoiceNo:i.invoiceNo,studentNo:person?.studentNo||'—',name:person?`${person.lastName}, ${person.firstName}`:i.recipient||'Ohne Schülerzuordnung',recipient:i.recipient,branch:person?.branch?.trim()||'Ohne Standort',issueDate:i.issueDate,dueDate:i.dueDate,grossCents:i.grossAmountCents,paidCents:payments,openCents,overdue:validDue&&i.dueDate<today,daysOverdue:validDue&&i.dueDate<today?Math.floor((Date.parse(today)-Date.parse(i.dueDate))/86400000):0};
 });
 const selected=all.filter(r=>r.openCents>0&&r.openCents>=filters.minimumCents&&(!filters.branch||r.branch===filters.branch)&&(filters.kind==='open'||r.overdue)).sort((a,b)=>a.branch.localeCompare(b.branch,'de')||(a.dueDate||'9999').localeCompare(b.dueDate||'9999')||a.name.localeCompare(b.name,'de'));
 const groups=new Map<string,typeof selected>();for(const r of selected){if(!groups.has(r.branch))groups.set(r.branch,[]);groups.get(r.branch)!.push(r);}
 return {kind:'invoices' as const,filters,today,branches:[...new Set([...students.map(s=>s.branch?.trim()||'Ohne Standort'),...all.map(r=>r.branch)])].sort(),groups:[...groups].map(([title,rows])=>({title,rows,openCents:rows.reduce((n,r)=>n+r.openCents,0)})),count:selected.length,totalOpenCents:selected.reduce((n,r)=>n+r.openCents,0),missingDueDates:all.filter(r=>r.openCents>0&&!dateValid(r.dueDate)&&(!filters.branch||r.branch===filters.branch)).length};
}
export type InvoiceList=ReturnType<typeof invoiceList>;
