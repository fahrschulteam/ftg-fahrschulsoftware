import {Check,CircleAlert,Clock3} from 'lucide-react';
export default function DeliveryIndicator({status,deliveredAt='',checkedAt=''}:{status:string;deliveredAt?:string;checkedAt?:string}){
 const delivered=status==='versendet'&&Boolean(deliveredAt),sent=status==='versendet';
 const stamp=(s:string)=>new Date(s).toLocaleString('de-DE',{timeZone:'Europe/Berlin'});
 const label=delivered?'Zugestellt · '+stamp(deliveredAt):sent?'Versendet · Zustellung noch nicht bestätigt'+(checkedAt?' · zuletzt geprüft '+stamp(checkedAt):''):status==='fehlgeschlagen'?'Versand fehlgeschlagen':status==='unklar'?'Versandergebnis unklar':status==='gestoppt'?'Versand gestoppt':'Noch nicht versendet';
 return <span className={'delivery-indicator '+(delivered?'is-delivered':sent?'is-sent':['fehlgeschlagen','unklar'].includes(status)?'is-error':'')} role="img" aria-label={label} title={label} tabIndex={0}>{delivered||sent?<Check size={20} strokeWidth={3}/>:['fehlgeschlagen','unklar'].includes(status)?<CircleAlert size={20}/>:<Clock3 size={20}/>}</span>;
}
