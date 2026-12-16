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
  remindersEnabled?: boolean; reminderEmail?: string; reminderPhone?: string;
  invoices: Array<{ id: string; invoiceNo: string; issueDate: string; dueDate: string; amountCents: number; recipient?: string }>;
  installments: Array<{ id: string; sequenceNo: number; originalDueDate?:string; dueDate: string; amountCents: number; paidCents: number; status: string }>;
};


const euro=(n:number)=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const date=(v:string)=>v?new Date(v+'T12:00:00').toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}):'—';
export function rateColumns<T>(rows:T[]){const count=Math.max(1,Math.ceil(rows.length/30)),size=Math.ceil(rows.length/count);return Array.from({length:count},(_,i)=>rows.slice(i*size,(i+1)*size));}
export default function InstallmentAgreementDocument({agreement:a}:{agreement:Agreement}){
 const revised=a.installments.some(r=>r.originalDueDate);
 // Dritter zahlt (Eltern, Arbeitgeber …) → ausdrückliche Mithaftung, sonst ist der Anspruch gegen ihn unklar
 const third=Boolean(a.recipientRole&&a.recipientRole!=='schueler'&&a.recipient&&a.recipient.trim()!==a.studentName.trim()
  // Rechnungen, die schon auf den Zahlungspflichtigen ausgestellt sind: er ist bereits selbst Schuldner
  &&!(a.basis!=='vorauszahlung'&&a.invoices.length>0&&a.invoices.every(i=>(i.recipient||'').trim()===a.recipient.trim())));
 const n=(k:number)=>third?k:k-1;
 const columns=rateColumns(a.installments);
 const head=<header className="agreement-letterhead"><img src="/ftg-logo.jpg" alt="Fahrschulteam"/><div><strong>Fahrschulteam Thorsten Gels</strong><span>Ratenzahlungsvereinbarung · {a.studentNo}</span></div></header>;
 return <div className="agreement-din-document">
  <article className="agreement-paper agreement-din-sheet agreement-contract-sheet">
   {head}
   <div className="agreement-title"><p>Vereinbarung · {a.studentNo}</p><h1>Ratenzahlungsvereinbarung</h1><span>{a.phaseLabel} · erstellt am {date(a.createdAt.slice(0,10))}</span></div>
   <section className="agreement-party"><span>Zahlungspflichtiger{a.recipientRole?' · '+installmentParties[a.recipientRole]:''}</span><strong>{a.recipient||a.studentName}</strong><p className="agreement-preserve">{a.recipientAddress}</p><span>Fahrschüler: <b>{a.studentName} · {a.studentNo}</b></span></section>
   <section><h2>1. Gegenstand und vereinbarter Betrag</h2>{a.reference&&<p className="agreement-preserve">{a.reference}</p>}{a.basis==='vorauszahlung'?<p>Vereinbarte Vorauszahlungen für die genannten Leistungen. Sie ersetzen keine Rechnung, legen keinen Gesamtpreis der Ausbildung fest und werden bei der Abrechnung angerechnet.</p>:<><p>Die folgenden offenen Rechnungsbeträge sind Gegenstand dieser Vereinbarung:</p><table><thead><tr><th>Rechnung</th><th>Datum</th><th>Fälligkeit</th><th>Einbezogen</th></tr></thead><tbody>{a.invoices.map(i=><tr key={i.id}><td>{i.invoiceNo}</td><td>{date(i.issueDate)}</td><td>{date(i.dueDate)}</td><td>{euro(i.amountCents)}</td></tr>)}</tbody></table></>}
   <div className="agreement-summary"><div><span>Gesamtbetrag</span><strong>{euro(a.totalCents)}</strong></div><div><span>Anzahlung / erste Rate</span><strong>{euro(a.depositCents)}</strong></div><div><span>Monatsrate</span><strong>{euro(a.rateCents)}</strong></div></div></section>
   <section><h2>2. Zahlung und Fälligkeit</h2><p>Erste Fälligkeit: <strong>{date(a.firstDueDate)}</strong>; danach jeweils am <strong>{a.monthlyDay}. des Monats</strong>. Ratenplan und Verwendungszweck (Anlage) sind Bestandteil dieser Vereinbarung. {a.basis==='vorauszahlung'?'Eingänge werden als Vorauszahlungen dokumentiert.':'Zahlungen werden auf die älteste offene Rechnung angerechnet.'} Die Anzahlung ist geplant, ihr Eingang damit nicht bestätigt.</p></section>
   {third&&<section><h2>3. Mithaftung (Schuldbeitritt)</h2><p>{a.recipient} haftet neben {a.studentName} als Gesamtschuldner für {a.basis==='vorauszahlung'?'die hier vereinbarten Vorauszahlungen':'die oben genannten Rechnungsbeträge'} von <strong>{euro(a.totalCents)}</strong>. Die Fahrschule kann jeden der beiden in Anspruch nehmen, insgesamt aber nur einmal.</p></section>}
   <section><h2>{n(4)}. Kosten und Zahlungsverzug</h2><p>Zinsen, Ratengebühren oder sonstige Kosten fallen nicht an. Bei verspäteter Zahlung können die gesetzlichen Verzugszinsen und tatsächlich entstandene, angemessene Mahnkosten verlangt werden. {a.basis==='vorauszahlung'?'Bleiben zwei aufeinanderfolgende Raten ganz oder teilweise aus, darf die Fahrschule noch nicht bezahlte Ausbildungsleistungen bis zum Ausgleich zurückstellen, nachdem sie dies in Textform mit zwei Wochen Frist angekündigt hat.':'Sind zwei aufeinanderfolgende Raten ganz oder teilweise in Verzug, kann die Fahrschule den gesamten Restbetrag fällig stellen, wenn sie zuvor in Textform eine Zahlungsfrist von zwei Wochen gesetzt, diese Folge angekündigt hat und die Frist ergebnislos verstrichen ist.'}{a.basis==='vorauszahlung'?' Endet die Ausbildung vorzeitig, rechnet die Fahrschule die Vorauszahlungen binnen 14 Tagen gegen die erbrachten Leistungen ab und erstattet ein Guthaben dem Zahlungspflichtigen; noch nicht fällige Raten entfallen.':''}</p></section>
   <div className="agreement-closing"><section><h2>{n(5)}. Erinnerungen und Änderungen</h2><p>{a.remindersEnabled&&(a.reminderEmail||a.reminderPhone)?`Ab dem fünften Tag nach Fälligkeit erinnert die Fahrschule ${a.reminderEmail&&a.reminderPhone?'per E-Mail und SMS':a.reminderEmail?'per E-Mail':'per SMS'} (${[a.reminderEmail,a.reminderPhone].filter(Boolean).join(', ')}); diese Kontaktdaten dienen nur dieser Vereinbarung. `:'Bei Rückständen erinnert die Fahrschule schriftlich oder per E-Mail. '}Änderungen, etwa verschobene Raten, bedürfen der Textform (E-Mail genügt) und werden mit einem aktualisierten Ratenplan bestätigt.</p>{a.note&&<p className="agreement-preserve"><strong>Zusätzliche Vereinbarung:</strong> {a.note}</p>}</section>
   <footer className="agreement-signatures"><div><span>Ort, Datum</span><i/><strong>Unterschrift Fahrschule</strong></div><div><span>Ort, Datum</span><i/><strong>Unterschrift Zahlungspflichtiger<br/>{a.recipient||a.studentName}</strong>{a.recipientRole==='arbeitgeber'&&<p>Name / Funktion der unterzeichnenden Person:<br/>________________________________</p>}</div></footer></div>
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
