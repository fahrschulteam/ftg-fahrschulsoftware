export const installmentPhases: Record<string,string> = {vor:'Vor Ausbildungsbeginn',waehrend:'Während der Ausbildung',ende:'Am Ausbildungsende'};
export function berlinToday(now=new Date()) {return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function validDay(value: string) {return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
export function nextTenth(today=berlinToday()) {const tenth=today.slice(0,8)+'10';if(tenth>=today)return tenth;const d=new Date(today+'T12:00:00Z');return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,10,12)).toISOString().slice(0,10);}
export function rateSchedule(total: number, deposit: number, rate: number, first: string) {
  if(![total,deposit,rate].every(Number.isSafeInteger)||total<=0||deposit<0||deposit>=total||rate<=0||!validDay(first)||!first.endsWith('-10'))throw Error('Betrag, Ratenhöhe und erste Fälligkeit am 10. prüfen.');
  const count=Math.ceil((total-deposit)/rate);if(count>120)throw Error('Höchstens 120 Monatsraten möglich.');
  const d=new Date(first+'T12:00:00Z');
  const rows=Array.from({length:count},(_,i)=>({dueDate:new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+i+(deposit?1:0),10,12)).toISOString().slice(0,10),amountCents:Math.min(rate,total-deposit-i*rate)}));
  if(deposit)rows.unshift({dueDate:first,amountCents:deposit});
  return rows;
}
export function allocateRates<T extends {amountCents:number;dueDate:string;sequenceNo:number}>(rows:T[], paid:number, asOf:string) {
  let available=Math.max(0,paid);
  return [...rows].sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||a.sequenceNo-b.sequenceNo).map(row=>{const paidCents=Math.min(row.amountCents,available);available-=paidCents;return {...row,paidCents,status:paidCents>=row.amountCents?'bezahlt':paidCents>0?'teilbezahlt':'offen',overdue:row.dueDate<asOf&&paidCents<row.amountCents};});
}
