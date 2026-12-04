import { contractPrices, type ContractPrice } from './contract-prices';
export const sharedContractCosts = new Set(['lernmaterial','theoriepruefung','antrag','unfallversicherung']);
export function contractCostKey(licenseClass:string, category:string) { return (sharedContractCosts.has(category)?'gemeinsam':licenseClass)+':'+category; }
export function contractCost(prices:ContractPrice[],classes:string[],date:string,data:Record<string,unknown>,category:string,licenseClass:string):string|undefined {
 const shared=sharedContractCosts.has(category),key=contractCostKey(licenseClass,category);
 const servicePrices=(data.contractServicePrices||{}) as Record<string,string>;
 if(servicePrices[key]!==undefined)return servicePrices[key];
 const agreements=(data.contractPriceAgreements||{}) as Record<string,string>;
 const saved=agreements[key] ?? (shared?classes.map(c=>agreements[c+':'+category]).find(Boolean):undefined);
 if(saved)return /nicht beauftragt/i.test(saved)?undefined:saved;
 const charges=Array.isArray(data.startCharges)?data.startCharges as {key:string;selected?:boolean;grossAmountCents:number}[]:[];
 const candidates=shared?classes:[licenseClass];
 const matching=charges.filter(x=>candidates.some(c=>x.key===c+':'+category)||x.key===category);
 const booked=matching.find(x=>x.selected!==false);
 if(booked)return (booked.grossAmountCents/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
 if(matching.length)return undefined;
 for(const c of candidates){const byClass=(data.classTraining||{}) as Record<string,Record<string,string>>;const effectiveDate=byClass[c]?.priceListEffectiveFrom||date;const p=contractPrices(prices,c,effectiveDate).find(p=>p.category===category);if(p)return (p.grossAmountCents/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});}
 return undefined;
}
export type ContractService = {id:string;kind:string;description:string;unitPriceCents:number;taxRate:number;quantity:number;status:string;updatedAt?:string;createdAt?:string;note?:string};
export function serviceContractPrices(services:ContractService[],classes:string[]) {
 const result:Record<string,string>={};
 for(const s of [...services].filter(s=>s.status!=='storniert').sort((a,b)=>(b.updatedAt||b.createdAt||'').localeCompare(a.updatedAt||a.createdAt||''))){
  const split=s.kind.split(':');const category=split.length>1?split.slice(1).join(':'):s.kind;
  const licenseClass=split.length>1?split[0]:classes[0];if(!classes.includes(licenseClass))continue;
  const key=contractCostKey(licenseClass,category);if(result[key]!==undefined)continue;
  let cents=Math.round(s.unitPriceCents*(1+s.taxRate/100));
  const match=s.note?.match(/Bruttopreis: (\d+\.\d{2}) EUR/);if(match){const agreed=Math.round(Number(match[1])*100);if(Math.round(agreed/(1+s.taxRate/100))===s.unitPriceCents)cents=agreed;}
  result[key]=(cents/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
 }
 return result;
}
