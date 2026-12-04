type Bill={status:string;documentType?:string;grossAmountCents:number;paidCents?:number;openCents?:number;pdfExport?:{status:string}|null};
export function financeInvoiceSummary(invoices:Bill[]){
 const open=invoices.filter(i=>!['entwurf','storniert'].includes(i.status)&&i.documentType!=='storno'&&i.grossAmountCents>0).map(i=>({...i,balance:Math.max(0,i.openCents??i.grossAmountCents-(i.paidCents??(i.status==='bezahlt'?i.grossAmountCents:0)))})).filter(i=>i.balance>0);
 return {draftCount:invoices.filter(i=>i.status==='entwurf').length,openCount:open.length,openCents:open.reduce((n,i)=>n+i.balance,0),unexportedCount:invoices.filter(i=>i.status!=='entwurf'&&!i.pdfExport).length};
}
