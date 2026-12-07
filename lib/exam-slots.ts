export const examClassOptions = [
 {value:'B',label:'B',minutes:55},{value:'B197',label:'B197',minutes:55},{value:'BE',label:'BE',minutes:55},{value:'AM',label:'AM',minutes:55},
 {value:'A',label:'A · Direkteinstieg',minutes:70},{value:'A_aufstieg',label:'A · Aufstieg',minutes:60},{value:'A2',label:'A2 · Direkteinstieg',minutes:70},{value:'A2_aufstieg',label:'A2 · Aufstieg',minutes:60},{value:'A1',label:'A1',minutes:70},
 {value:'C',label:'C',minutes:85},{value:'CE',label:'CE',minutes:85},{value:'C1',label:'C1',minutes:85},{value:'C1E',label:'C1E',minutes:85},{value:'D',label:'D',minutes:85},{value:'DE',label:'DE',minutes:80},{value:'D1',label:'D1',minutes:85},{value:'D1E',label:'D1E',minutes:80},{value:'T',label:'T',minutes:70}
];
export type ExamSlot={id:string;licenseClass:string;startTime:string;durationMinutes:number;manualStart:boolean;instructor?:string};
export const slotClass=(value:string)=>value.replace('_aufstieg','');
export const slotDuration=(value:string)=>examClassOptions.find(c=>c.value===value)?.minutes??55;
export function minute(time:string){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Bitte eine gültige Startzeit angeben.');return Number(time.slice(0,2))*60+Number(time.slice(3));}
export function timeText(time:number){if(time<0||time>=1440)throw Error('Alle Prüfungsplätze müssen am selben Tag enden.');return String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0');}
export function slotEnd(slot:ExamSlot){return timeText(minute(slot.startTime)+slot.durationMinutes);}
export function arrangeSlots(input:ExamSlot[],start:string){let next=minute(start);return input.map(slot=>{const duration=slotDuration(slot.licenseClass),begin=slot.manualStart?minute(slot.startTime):next;const end=begin+duration;timeText(end);next=end;return {...slot,startTime:timeText(begin),durationMinutes:duration};});}
export function validateSlots(raw:unknown,start:string):ExamSlot[]{
 if(!Array.isArray(raw)||!raw.length||raw.length>100)throw Error('Bitte 1 bis 100 Prüfungsplätze anlegen.');
 const ids=new Set<string>();const input=raw.map(s=>{if(!s||typeof s.id!=='string'||!s.id||s.id.length>80||ids.has(s.id)||!examClassOptions.some(c=>c.value===s.licenseClass))throw Error('Bitte gültige Klassen und eindeutige Prüfungsplätze wählen.');ids.add(s.id);return {id:s.id,licenseClass:s.licenseClass,startTime:String(s.startTime||''),manualStart:s.manualStart===true,durationMinutes:slotDuration(s.licenseClass),instructor:typeof s.instructor==='string'?s.instructor.replace(/[\x00-\x1f]/g,'').trim().slice(0,120):''};});
 const result=arrangeSlots(input,start);let next=minute(start);for(const s of result){if(minute(s.startTime)<next)throw Error('Die Prüfungsplätze überschneiden sich. Bitte die manuelle Startzeit anpassen.');next=minute(s.startTime)+s.durationMinutes;}
 if(next-minute(start)>960)throw Error('Die Tagesplanung darf höchstens 960 Minuten umfassen.');return result;
}
export function slotCapacity(slots:ExamSlot[],start:string){return slots.length?minute(slotEnd(slots[slots.length-1]))-minute(start):0;}
