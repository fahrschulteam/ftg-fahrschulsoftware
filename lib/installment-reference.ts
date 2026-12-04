type ReferencePlan={id:string;paymentReference?:string};
export function legacyInstallmentReference(id:string){return 'FTG-RATE-'+id.replace(/-/g,'').toUpperCase();}
/** Stored short reference is immutable, including its original student name. */
export function installmentPaymentReference(plan:ReferencePlan|string){return typeof plan==='string'?legacyInstallmentReference(plan):plan.paymentReference||legacyInstallmentReference(plan.id);}
function normalize(text:string){return text.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').replace(/(\d)[-_](?=[\p{L}\p{N}])/gu,'$1').replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
export function installmentReferenceMatch<T extends ReferencePlan>(text:string,plans:T[]){
 const normalized=normalize(text),modernMarkers=(normalized.match(/\bratenzahlung\b/g)||[]).length;
 const legacyTokens=Array.from(new Set((text.toUpperCase().match(/FTG[ \t-]*RATE[ \t-]*[A-Z0-9_-]+/g)||[]).map(t=>t.replace(/^FTG[ \t-]*RATE[ \t-]*/, 'FTG-RATE-'))));
 const modern=plans.filter(p=>p.paymentReference&&new RegExp('(?:^|[^\\p{L}\\p{N}])'+normalize(p.paymentReference)+'(?![\\p{L}\\p{N}])','u').test(normalized));
 const legacy=plans.filter(p=>legacyTokens.includes(legacyInstallmentReference(p.id)));
 const matches=Array.from(new Map([...modern,...legacy].map(p=>[p.id,p])).values());
 const allRecognized=(!modernMarkers||modernMarkers===1&&modern.length===1)&&(!legacyTokens.length||legacyTokens.length===1&&legacy.length===1);
 return {present:modernMarkers>0||/FTG[ \t-]*RATE/i.test(text),plan:allRecognized&&matches.length===1?matches[0]:null};
}
