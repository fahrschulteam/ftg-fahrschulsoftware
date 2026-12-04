import {lessonsForClass} from './training-lessons';
import type {Lesson,LessonLocation} from './lesson-plan';
export type TheoryBooking={appointmentDate:string;startTime:string;endTime:string;branch:string;title:string;licenseClass:string;theoryKind:string};
export function lessonBooking(item:Lesson,location:LessonLocation):TheoryBooking {
 const basic=typeof item.topic==='number';const topic=String(item.topic);const licenseClass=basic?'B':topic.match(/^[A-Z]+/)?.[0]||'B';const number=Number(topic.replace(/^[A-Z]+/,''));
 const title=lessonsForClass(licenseClass,basic?'theorie_grundstoff':'theorie_zusatzstoff')[number-1]||`${item.topic} · ${item.title}`;
 const [h,m]=item.time.split(':').map(Number);const end=Math.min(1439,h*60+m+90);
 const branch=({darme:'Darme · Hauptstelle',bramsche:'Bramsche (Lingen)',emsbueren:'Emsbüren',dalum:'Dalum',city:'Lingen-City'} as Record<string,string>)[location.id]||location.name;
 return {appointmentDate:item.date,startTime:item.time,endTime:`${String(Math.floor(end/60)).padStart(2,'0')}:${String(end%60).padStart(2,'0')}`,branch,title,licenseClass,theoryKind:basic?'grundstoff':'spezialstoff'};
}
