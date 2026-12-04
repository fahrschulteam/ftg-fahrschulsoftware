export const dunningStages:Record<string,string>={reminder:'Zahlungserinnerung',first:'1. Mahnung',final:'Letzte Zahlungsaufforderung'};
export const dunningStatus:Record<string,string>={prepared:'Vorbereitet',sending:'Versand läuft',sent:'Versand dokumentiert',unclear:'Versand unklar – prüfen',void:'Verworfen'};
export const dunningMoney=(n:number)=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
export const dunningDate=(s:string)=>s?`${s.slice(8,10)}.${s.slice(5,7)}.${s.slice(0,4)}`:'—';
export function plusDays(s:string,n:number){return new Date(Date.parse(s+'T12:00:00Z')+n*86400000).toISOString().slice(0,10)}
