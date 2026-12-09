"use client";

import {useEffect,useState} from "react";
import {CalendarDays,UserRound} from "lucide-react";
import {contractStart} from "@/lib/price-change";
import {displayName} from "@/lib/display-labels";

type Student={id:string;birthDate:string;data:Record<string,unknown>};
type Appointment={id:string;studentId:string;appointmentDate:string;startTime:string;endTime:string;licenseClass:string;type:string;instructor:string;status:string;examKind?:string;lessonKind?:string};
// Termintyp lesbar (mit Umlauten), Prüfungen nach Art unterschieden.
const appointmentLabel=(a:Appointment)=>a.type==='pruefung'?(a.examKind==='theoretisch'?'Theorieprüfung':a.examKind==='praktisch'?'Praktische Prüfung':'Prüfung'):({fahrstunde:'Fahrstunde',theorie:'Theorieunterricht',kurs:'Kurs',sonstiges:'Termin'} as Record<string,string>)[a.type]||displayName(a.type);
const dayTile=(iso:string)=>{const d=new Date(iso+'T12:00:00');return {weekday:d.toLocaleDateString('de-DE',{weekday:'short'}).replace('.',''),day:d.toLocaleDateString('de-DE',{day:'2-digit'}),month:d.toLocaleDateString('de-DE',{month:'short'}).replace('.','')};};
const value=(v:unknown)=>typeof v==="string"&&v.trim()?v:"Nicht hinterlegt";
const date=(v:unknown)=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}/.test(v)?new Date(v.slice(0,10)+"T12:00:00").toLocaleDateString("de-DE"):value(v);

export default function StudentRecordBasics({student,children}:{student:Student;children?:React.ReactNode}){
 const [appointments,setAppointments]=useState<Appointment[]|null>(null),[error,setError]=useState("");
 useEffect(()=>{let alive=true;setAppointments(null);setError("");fetch("/api/appointments?studentId="+encodeURIComponent(student.id)).then(async r=>{const j=await r.json() as {appointments:Appointment[];unavailable?:boolean};if(!r.ok||j.unavailable||!Array.isArray(j.appointments))throw Error("Termine konnten nicht geladen werden.");if(alive)setAppointments(j.appointments)}).catch(e=>{if(alive)setError(e.message)});return()=>{alive=false}},[student.id]);
 const d=student.data;
 const prior=Array.isArray(d.priorLicenses)?d.priorLicenses.map(v=>String((v as {licenseClass?:string}).licenseClass||"")).filter(Boolean).join(", "):"";
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const time=new Date().toLocaleTimeString("de-DE",{timeZone:"Europe/Berlin",hour:"2-digit",minute:"2-digit"});
 const next=(appointments||[]).filter(a=>a.studentId===student.id&&!["abgesagt","storniert","durchgeführt"].includes(a.status)&&(a.appointmentDate>today||(a.appointmentDate===today&&(!a.endTime||a.endTime>=time)))).sort((a,b)=>(a.appointmentDate+a.startTime).localeCompare(b.appointmentDate+b.startTime));
 return <div className="record-basics-grid">
  <article className="detail-card record-basics-card"><h3><UserRound size={18}/>Persönliche Angaben</h3><dl className="record-facts">
   <div><dt>Geburtsdatum</dt><dd>{date(student.birthDate)}</dd></div>
   <div><dt>Prüfungssprache</dt><dd>{value(d.examLanguage)}</dd></div>
   <div><dt>Vertrag unterschrieben</dt><dd>{date(contractStart(d))}</dd></div>
   <div><dt>Vorhandene Fahrerlaubnis</dt><dd>{value(d.existingLicense||prior)}</dd></div>
   <div><dt>Antrags-/Prüfnummer</dt><dd>{value(d.applicationNo)}</dd></div>
   <div><dt>Gesetzliche Vertretung</dt><dd>{value(d.guardianName)}</dd></div>
   {(typeof d.guardianName==="string"&&d.guardianName.trim()||d.guardianPhone||d.guardianEmail)?<><div><dt>Telefon Vertretung</dt><dd>{value(d.guardianPhone)}</dd></div><div><dt>E-Mail Vertretung</dt><dd>{value(d.guardianEmail)}</dd></div></>:null}
   <div><dt>Datenschutz</dt><dd>{d.privacyConsent?"Bestätigt":"Noch offen"}</dd></div>
   <div><dt>Kontaktfreigabe</dt><dd>{d.contactConsent?"Erteilt":"Nicht erteilt"}</dd></div>
  </dl>{children&&<div className="record-basics-extra">{children}</div>}</article>
  <article className="detail-card record-appointments-card"><div className="record-card-heading"><h3><span className="record-appointments-icon"><CalendarDays size={18}/></span>Nächste Termine</h3><a className="record-appointments-link" href="/?bereich=kalender">Kalender öffnen<span aria-hidden="true">↗</span></a></div>{error?<p role="alert">{error}</p>:appointments===null?<p className="record-empty">Termine werden geladen …</p>:next.length?<ol className="record-appointments">{next.map(a=>{const t=dayTile(a.appointmentDate);return <li key={a.id} className={a.type==='pruefung'?'is-exam':''}><span className="record-appointment-date" aria-label={date(a.appointmentDate)}><small>{t.weekday}</small><b>{t.day}</b><small>{t.month}</small></span><span className="record-appointment-body"><strong>{appointmentLabel(a)}{a.startTime?<em>{a.startTime+(a.endTime?"–"+a.endTime:"")} Uhr</em>:null}</strong><span>{[date(a.appointmentDate),a.licenseClass?"Klasse "+a.licenseClass:"",a.instructor].filter(Boolean).join(" · ")}</span></span></li>;})}</ol>:<p className="record-empty">Keine bevorstehenden Termine eingetragen.</p>}</article>
 </div>;
}
