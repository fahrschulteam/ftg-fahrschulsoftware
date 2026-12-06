import { registrationGroups } from "@/lib/registration-fields";

export default function RegistrationExtraSummary({ data, classes, birthDate }: {data:Record<string,unknown>;classes:string[];birthDate:string}) {
  const groups=registrationGroups(data,classes,birthDate).filter(group=>group.title.startsWith("Begleitetes Fahren")||group.title==="Fahrschulwechsel"||group.title==="Gesetzliche Vertretung");
  if(!groups.length)return null;
  return <div>{groups.map(group=><section className="detail-card" key={group.title} style={{marginTop:"1rem"}}><h3>{group.title}</h3><dl className="detail-grid">{group.fields.filter(field=>String(data[field.key]??"").trim()).map(field=><div key={field.key} style={/^bf17Companion[2-9]$/.test(field.key)?{gridColumnStart:1}:undefined}><dt style={{fontSize:"0.875rem",color:"#62676e"}}>{field.label}</dt><dd style={{margin:"0.25rem 0 1rem",overflowWrap:"anywhere"}}>{String(data[field.key])}</dd></div>)}</dl></section>)}</div>;
}
