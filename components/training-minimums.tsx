import { eventClass, studentClasses, type ClassEvent } from '@/lib/class-training';
import { trainingRequirements, trainingUnits, requirementLabels, type TrainingStudent } from '@/lib/training-requirements';

type TrainingEvent = ClassEvent & { durationMinutes?: number };
const kinds: Record<string,string[]> = {
 requiredBasic:['theorie_grundstoff'], requiredExtra:['theorie_zusatzstoff'],
 requiredPractice:['uebungsfahrt','grundfahraufgabe','unterweisung','testfahrt','perfektionsfahrt','b197_schaltung'],
 requiredOverland:['ueberland'], requiredAutobahn:['autobahn'], requiredNight:['dunkelheit'],
};
const pairs = [['C1','C1E'],['C','CE'],['D1','D1E'],['D','DE']];
const number = (value:number) => value.toLocaleString('de-DE',{maximumFractionDigits:2});

export default function TrainingMinimums({student,events=[]}:{student:TrainingStudent;events?:TrainingEvent[]}) {
 const classes=studentClasses(student),all=trainingRequirements(student);
 const shared=events.filter(e=>e.kind==='theorie_grundstoff'&&eventClass(e,student)==='gemeinsam');
 const unassigned=events.filter(e=>!eventClass(e,student)&&Object.values(kinds).flat().includes(e.kind)).length;
 const joint=pairs.filter(([solo,trailer])=>classes.includes(solo)&&classes.includes(trailer)&&!String(student.data.existingLicense||'').split(/[,;+\/\s]+/).includes(solo)&&student.data.jointTraining!=='separate');
 return <section className="detail-card training-minimums"><h2>Ausbildungsstand · Mindestumfang je Klasse</h2>
  {joint.map(([solo,trailer])=><></>)}
  {classes.map(licenseClass=>{
   const own=events.filter(e=>eventClass(e,student)===licenseClass),single=trainingRequirements({licenseClass,data:{...student.data,licenseClasses:[licenseClass]}}).required;
   const jointPart=joint.some(pair=>pair.includes(licenseClass))?all.parts.find(part=>part.label.startsWith(`${licenseClass} ·`)):undefined;
   const required={...single};
   if(jointPart){required.requiredPractice=jointPart.practice;required.requiredOverland=jointPart.overland;required.requiredAutobahn=jointPart.autobahn;required.requiredNight=jointPart.night;}
   return <div className="training-minimum-class" key={licenseClass}><h3>Klasse {licenseClass}{joint.some(pair=>pair[0]===licenseClass)?' · Solo':joint.some(pair=>pair[1]===licenseClass)?' · Zug':''}</h3><div className="record-table-wrap"><table className="record-table"><thead><tr><th>Ausbildung</th><th>Erfasst</th><th>Gesetzliches Soll</th></tr></thead><tbody>{Object.entries(requirementLabels).map(([key,label])=>{
    const sharedRows=key==='requiredBasic'?shared:[];
    const actual=[...own.filter(e=>kinds[key].includes(e.kind)),...sharedRows].reduce((sum,e)=>sum+trainingUnits(e),0);
    const sharedCount=sharedRows.reduce((sum,e)=>sum+trainingUnits(e),0);
    return <tr key={key}><td>{label}</td><td>{number(actual)}{sharedCount>0&&<small>davon {number(sharedCount)} gemeinsamer Grundstoff</small>}</td><td>{required[key]===null?'Individuell / zu prüfen':required[key]}</td></tr>;
   })}</tbody></table></div></div>;
  })}
  {unassigned>0&&<p className="record-note"><strong>{unassigned} Ausbildungseinträge ohne Klassenzuordnung</strong> sind in keiner Klassenbilanz enthalten. Bitte im Bereich „Ausbildung“ zuordnen.</p>}
  {all.notes.map(note=><p className="record-note" key={note}>{note}</p>)}
  <p className="record-note"><a href="https://www.gesetze-im-internet.de/fahrschausbo_2012/" target="_blank" rel="noreferrer">FahrschAusbO §§ 4–7, Anlagen 2.8, 4 und 5</a></p>
 </section>;
}
