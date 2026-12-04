// Count only the unallocated part of a cash source. Corrections are signed
// withdrawals; their negative allocations must also be subtracted.
export function cashRemainders(studentId: string, cash: Array<{id:string;kind:string;amountCents:number;note:string;entryDate:string;description:string}>, allocations: Array<{bankEntryId:string;amountCents:number}>) {
  const used = new Map<string,number>();
  for (const p of allocations) used.set(p.bankEntryId,(used.get(p.bankEntryId)||0)+p.amountCents);
  return cash.flatMap(c => {
    let m; try { m=JSON.parse(c.note); } catch { return []; }
    if (!m || m.customerId!==studentId || !['einnahme','ausgabe'].includes(c.kind)) return [];
    const amountCents=(c.kind==='einnahme'?1:-1)*c.amountCents-(used.get('cash:'+c.id)||0);
    return amountCents ? [{id:'credit:'+c.id,invoiceId:'',invoiceNo:'Kundenguthaben',amountCents,bookingDate:c.entryDate,counterparty:String(m.customer||''),purpose:c.description}] : [];
  });
}

export function cashPaymentPurpose(source:{note:string;amountCents:number;kind:string;description:string}, invoiceId:string){
 let meta;try{meta=JSON.parse(source.note)}catch{return source.description}
 const money=(c:number)=>(c/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
 if(source.kind!=='einnahme')return source.description;
 if(meta.invoiceId&&meta.invoiceId===invoiceId)return 'Barzahlung über '+money(source.amountCents)+(meta.creditCents?' · Davon als Guthaben gutgeschrieben: '+money(meta.creditCents):'');
 return 'Guthaben verrechnet · aus Barzahlung über '+money(source.amountCents)+(meta.invoiceNo?' · entstanden bei '+meta.invoiceNo:'');
}
