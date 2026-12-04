import {installmentPaymentReference} from '@/lib/installment-reference';
import {installmentParties} from '@/lib/installment-parties';
export type Agreement = {
  id: string; paymentReference?:string;
  basis: string; phaseLabel: string; reference: string; recipientAddress: string; studentNo: string; createdAt: string; signedOn: string;
  studentName: string;
  recipient: string; recipientRole: string;
  totalCents: number;
  depositCents: number;
  rateCents: number;
  firstDueDate: string;
  monthlyDay: number;
  note: string;
  invoices: Array<{ id: string; invoiceNo: string; issueDate: string; dueDate: string; amountCents: number }>;
  installments: Array<{ id: string; sequenceNo: number; originalDueDate?:string; dueDate: string; amountCents: number; paidCents: number; status: string }>;
};


const euro=(n:number)=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const date=(v:string)=>v?new Date(v+'T12:00:00').toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}):'—';
export function rateColumns<T>(rows:T[]){const count=Math.max(1,Math.ceil(rows.length/30)),size=Math.ceil(rows.length/count);return Array.from({length:count},(_,i)=>rows.slice(i*size,(i+1)*size));}
export default function InstallmentAgreementDocument({agreement:a}:{agreement:Agreement}){
 const revised=a.installments.some(r=>r.originalDueDate);
 const columns=rateColumns(a.installments);
 const head=<header className="agreement-letterhead"><img src="/ftg-logo.jpg" alt="Fahrschulteam"/><div><strong>Fahrschulteam Thorsten Gels</strong><span>Ratenzahlungsvereinbarung · {a.studentNo}</span></div></header>;
 return <div className="agreement-din-document">
  <article className="agreement-paper agreement-din-sheet agreement-contract-sheet">
   {head}
   <div className="agreement-title"><p>Vereinbarung · {a.studentNo}</p><h1>Ratenzahlungsvereinbarung</h1><span>{a.phaseLabel} · erstellt am {date(a.createdAt.slice(0,10))}</span></div>
   <section className="agreement-party"><span>Zahlungspflichtiger{a.recipientRole?' · '+installmentParties[a.recipientRole]:''}</span><strong>{a.recipient||a.studentName}</strong><p className="agreement-preserve">{a.recipientAddress}</p><span>Fahrschüler: <b>{a.studentName} · {a.studentNo}</b></span></section>
   <section><h2>1. Gegenstand und vereinbarter Betrag</h2>{a.reference&&<p className="agreement-preserve">{a.reference}</p>}{a.basis==='vorauszahlung'?<p>Vereinbarte Vorauszahlungen für die genannten Leistungen. Diese Vereinbarung ersetzt keine Rechnung und legt keinen pauschalen Gesamtpreis der Ausbildung fest. Vorauszahlungen sind bei der späteren Abrechnung gesondert zu berücksichtigen.</p>:<><p>Die folgenden offenen Rechnungsbeträge sind Gegenstand dieser Vereinbarung:</p><table><thead><tr><th>Rechnung</th><th>Datum</th><th>Fälligkeit</th><th>Einbezogen</th></tr></thead><tbody>{a.invoices.map(i=><tr key={i.id}><td>{i.invoiceNo}</td><td>{date(i.issueDate)}</td><td>{date(i.dueDate)}</td><td>{euro(i.amountCents)}</td></tr>)}</tbody></table></>}
   <div className="agreement-summary"><div><span>Gesamtbetrag</span><strong>{euro(a.totalCents)}</strong></div><div><span>Anzahlung / erste Rate</span><strong>{euro(a.depositCents)}</strong></div><div><span>Monatsrate</span><strong>{euro(a.rateCents)}</strong></div></div></section>
   <section><h2>2. Zahlung und Fälligkeit</h2><p>Erste Fälligkeit: <strong>{date(a.firstDueDate)}</strong>; danach jeweils am <strong>{a.monthlyDay}. des Monats</strong>. Ratenplan und Verwendungszweck auf Seite 2 sind Bestandteil dieser Vereinbarung.</p><p>{a.basis==='vorauszahlung'?'Tatsächliche Zahlungseingänge werden als Vorauszahlungen dokumentiert.':'Zahlungen werden auf die jeweils älteste offene Rechnung angerechnet.'} Eine Anzahlung ist eine geplante Zahlung und keine Bestätigung ihres Eingangs.</p></section>
   <section><h2>3. Weitere Bedingungen</h2><p>Für diese Vereinbarung werden keine zusätzlichen Zinsen oder Ratengebühren angesetzt. Bei ausbleibender Zahlung gelten die gesetzlichen und vertraglich vereinbarten Folgen. Änderungen bedürfen der schriftlichen Bestätigung beider Parteien.</p>{a.note&&<p className="agreement-preserve"><strong>Zusätzliche Vereinbarung:</strong> {a.note}</p>}</section>
   <footer className="agreement-signatures"><div><span>Ort, Datum</span><i/><strong>Unterschrift Fahrschule</strong></div><div><span>Ort, Datum</span><i/><strong>Unterschrift Zahlungspflichtiger<br/>{a.recipient||a.studentName}</strong>{a.recipientRole==='arbeitgeber'&&<p>Name / Funktion der unterzeichnenden Person:<br/>________________________________</p>}</div></footer>
   <p className="agreement-page-reference">Anlage: Ratenplan · Fahrschüler {a.studentName} · {a.studentNo}</p>
  </article>
  <article className="agreement-paper agreement-din-sheet agreement-schedule-sheet">
   {head}<div className="agreement-title"><p>Anlage zur Ratenzahlungsvereinbarung</p><h1>{revised?'Aktualisierter Ratenplan':'Ratenplan'}</h1><span>{a.studentName} · {a.studentNo} · {date(a.createdAt.slice(0,10))}</span></div>
   <p>Zahlungspflichtiger: <strong>{a.recipient||a.studentName}</strong><br/>Gesamtbetrag <strong>{euro(a.totalCents)}</strong> · {a.installments.length} geplante Zahlungen · Fälligkeit jeweils am {a.monthlyDay}.</p>
   <section className="agreement-payment-reference"><h2>Verwendungszweck für jede Überweisung</h2><strong>{installmentPaymentReference(a)}</strong><p>Bitte diesen Verwendungszweck vollständig und unverändert angeben – auch bei Zahlungen durch Eltern, Arbeitgeber oder andere Personen. So kann die Zahlung Ihrer Ratenvereinbarung zugeordnet werden.</p></section>
   <div className="agreement-rate-columns" style={{gridTemplateColumns:`repeat(${columns.length}, minmax(0,1fr))`}}>{columns.map((rows,index)=><table key={index}><thead><tr><th>Nr.</th><th>Fällig am</th><th>Betrag</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.sequenceNo}</td><td>{date(r.dueDate)}{r.originalDueDate&&<small style={{display:'block',fontSize:'7pt'}}>urspr. {date(r.originalDueDate)}</small>}</td><td>{euro(r.amountCents)}</td></tr>)}</tbody></table>)}</div>
   <p className="agreement-page-reference">Von oben nach unten je Spalte lesen. Die genannten Beträge sind geplant; dieser Ratenplan ist kein Zahlungsnachweis.</p>
  </article>
 </div>;
}
