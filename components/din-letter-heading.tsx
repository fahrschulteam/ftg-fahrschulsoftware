import type {ReactNode} from 'react';
type Issuer={name:string;street:string;city:string};
export const ftgLetterIssuer={name:'Fahrschulteam Thorsten Gels',street:'Rheiner Straße 158',city:'49809 Lingen (Ems)'};
export default function DinLetterHeading({issuer=ftgLetterIssuer,recipient,address,date,subject,reference}:{issuer?:Issuer;recipient:string;address:string;date:ReactNode;subject:string;reference?:string}){
 const lines=address.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 return <><header className="din-letter-head"><img src="/ftg-logo.jpg" alt="Fahrschulteam"/><div>{issuer.name}<br/>{issuer.street}<br/>{issuer.city}</div></header><div className="din-letter-routing"><address className="din-letter-address"><small>{issuer.name} · {issuer.street} · {issuer.city}</small><div><strong>{recipient}</strong>{lines.map((line,i)=><span key={i}>{line}</span>)}</div></address><div className="din-letter-info">{reference&&<p>Unser Zeichen<br/><strong>{reference}</strong></p>}<p>Datum<br/>{date}</p></div></div><h1 className="din-letter-subject">{subject}</h1></>;
}
