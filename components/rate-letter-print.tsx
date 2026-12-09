'use client';
import DinLetterHeading from '@/components/din-letter-heading';
import type {OfficeLetter} from '@/lib/rate-office';
const day=(iso:string)=>new Date(iso+'T12:00:00Z').toLocaleDateString('de-DE',{timeZone:'Europe/Berlin'});
// Zahlungserinnerung / Mahnung zur Ratenvereinbarung als Brief im FTG-Stil (DIN 5008 mit Logo-Briefkopf).
export default function RateLetterPrint({letter,backHref}:{letter:OfficeLetter;backHref:string}){
 const title=letter.kind==='reminder'?'Zahlungserinnerung':'Mahnung';
 if(!letter.subject)return <main className="rate-letter-page"><style>{`@media screen{.rate-letter-page{max-width:210mm;margin:20px auto;background:white;padding:20mm;color:#111}.rate-letter-page pre{white-space:pre-wrap;font:12pt/1.5 Arial}}@media print{@page{size:A4;margin:20mm}.rate-letter-page button{display:none}.rate-letter-page pre{white-space:pre-wrap;font:11pt/1.45 Arial}}`}</style><button onClick={()=>window.print()}>Drucken / als PDF speichern</button><pre>{letter.text}</pre></main>;
 return <main className="installment-agreement-page dunning-print"><div className="agreement-actions no-print"><a href={backHref}>Zurück zum Vorgang</a><span>{title} · Rate fällig am {day(letter.dueDate)} · Zahlungsfrist {day(letter.deadline)}</span><button onClick={()=>window.print()}>Drucken / als PDF speichern</button></div><article className="dunning-letter-paper din-letter"><DinLetterHeading recipient={letter.recipient} address={letter.address||''} date={day(letter.preparedOn)} subject={letter.subject} reference={letter.reference}/><div className="dunning-letter-text">{letter.text}</div></article></main>;
}
