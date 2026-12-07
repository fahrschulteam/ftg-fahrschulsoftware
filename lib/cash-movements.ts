// Kassenbewegungsarten des führenden FTG-Kassenbuchs (seit 07.12.2026: App führt, DATEV Kassenbuch online erhält alle Bewegungen).
export type MovementType='anfangsbestand'|'schueler'|'barausgabe'|'bank_einzahlung'|'bank_abhebung'|'privatentnahme'|'privateinlage'|'sonstige_einnahme';
export const movementTypes:{id:MovementType;label:string;kind:'einnahme'|'ausgabe';tax:boolean;upload:'pflicht'|'optional';hint:string}[]=[
 {id:'anfangsbestand',label:'Anfangsbestand (einmalig)',kind:'einnahme',tax:false,upload:'optional',hint:'Gezählter Kassenbestand am Tag der Umstellung. Wird nicht an DATEV übergeben – dort einmalig als Anfangsbestand der Zielkasse eintragen.'},
 {id:'schueler',label:'Schüler-Barzahlung',kind:'einnahme',tax:false,upload:'optional',hint:'Barzahlung eines Fahrschülers mit Quittung.'},
 {id:'barausgabe',label:'Barausgabe mit Beleg',kind:'ausgabe',tax:true,upload:'pflicht',hint:'Ausgabe aus der Kasse, z. B. Briefmarken. Tankbelege am besten über das Belegbüro übernehmen.'},
 {id:'bank_einzahlung',label:'Geldtransit: Einzahlung auf die Bank',kind:'ausgabe',tax:false,upload:'optional',hint:'Bargeld aus der Kasse auf das Bankkonto eingezahlt. Einzahlungsbeleg der Bank als Beleg.'},
 {id:'bank_abhebung',label:'Geldtransit: Abhebung von der Bank',kind:'einnahme',tax:false,upload:'optional',hint:'Bargeld vom Bankkonto abgehoben und in die Kasse gelegt.'},
 {id:'privatentnahme',label:'Privatentnahme',kind:'ausgabe',tax:false,upload:'optional',hint:'Inhaber entnimmt Bargeld für private Zwecke (Eigenbeleg).'},
 {id:'privateinlage',label:'Privateinlage',kind:'einnahme',tax:false,upload:'optional',hint:'Inhaber legt privates Geld in die Kasse (Eigenbeleg).'},
 {id:'sonstige_einnahme',label:'Sonstige Bareinnahme',kind:'einnahme',tax:true,upload:'optional',hint:'Bareinnahme ohne Fahrschülerbezug, mit Beleg.'},
];
export const movementType=(id:unknown)=>movementTypes.find(t=>t.id===id);
/** Prüft, ob der Kassenbestand mit der neuen Bewegung an irgendeinem Tag negativ würde. */
export function runningBalanceOk(rows:{entry_date:string;entry_no:number;kind:string;amount_cents:number}[],add:{entry_date:string;kind:string;amount_cents:number}){
 const all=[...rows,{...add,entry_no:Number.MAX_SAFE_INTEGER}].sort((a,b)=>a.entry_date.localeCompare(b.entry_date)||a.entry_no-b.entry_no);
 let balance=0;for(const r of all){balance+=r.kind==='einnahme'?r.amount_cents:-r.amount_cents;if(balance<0)return false;}
 return true;
}
