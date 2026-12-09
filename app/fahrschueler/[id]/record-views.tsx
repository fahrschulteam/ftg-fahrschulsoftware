"use client";
import { CheckCircle2 } from "lucide-react";
import { applicationComplete, classDeadlines, deadlineFromSubmission, headlineDeadline, type ClassDeadline } from "@/lib/application-deadline";
import SearchableSelect from '@/components/searchable-select';
import DiscountEditor from "@/components/discount-editor";
import { contractStart, anniversary, agreedPriceList } from "@/lib/price-change";
import {displayName,descriptionName} from "@/lib/display-labels";
import { groupInvoiceLines } from "@/lib/invoice-lines";

import { useEffect, useState } from "react";
import ClassProgressTable from "@/components/class-progress-table";
import {classProgress,eventClass,studentClasses,classData,sharedBasicTheory} from "@/lib/class-training";
import { trainingRequirements, trainingUnits } from "@/lib/training-requirements";
import { lessonsForClass } from "@/lib/training-lessons";
import { practicalKinds } from "@/lib/student-record";

type Event = { licenseClass?:string; id: string; kind: string; eventDate: string; quantity: number; durationMinutes: number; topic: string; instructor: string; vehicle: string; result: string; startOdometer: number; endOdometer: number; note: string };
type Student = { id: string; licenseClass: string; status: string; createdAt?: string; assignedInstructorIds?: string[]; data: Record<string, unknown> };
type Staff = { id: string; firstName: string; lastName: string; status: string; role: string };
export const money = (value: number) => (value / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const date = (value: string) => value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("de-DE") : "–";
const label = displayName;
const fieldLabels: Record<string, string> = { trainingType: "Ausbildungsart", trainingStart: "Beginn", trainingEnd: "Ende", existingLicense: "Bereits vorhandene Fahrerlaubnisklassen" };

export function StudentContract({ student, reload }: { student: Student; reload: () => Promise<void> }) {
  const saved = contractStart(student.data);
  const [signedAt, setSignedAt] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error,setError] = useState("");
  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/students/"+encodeURIComponent(student.id)+"/price-list", {
        method:"PATCH", headers:{"content-type":"application/json"},
        body: JSON.stringify({action:"contractDate",signedAt})
      });
      if (!response.ok) throw new Error((await response.json() as {error?:string}).error || "Vertragsdatum konnte nicht gespeichert werden.");
      await reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Speichern fehlgeschlagen."); }
    finally { setBusy(false); }
  }
  return <section id="ausbildungsvertrag" className="student-contract-panel" aria-label="Ausbildungsvertrag">
    <div><h2>Ausbildungsvertrag</h2><p>{saved ? "Unterschrieben am "+date(saved) : "Unterschriftsdatum fehlt"}</p></div>
    <form onSubmit={e=>{e.preventDefault();if(!busy && signedAt && signedAt!==saved)void save();}}>
      <label className="field-label">Vertrag unterschrieben am<input required className="form-control" type="date" disabled={busy} value={signedAt} onChange={e=>setSignedAt(e.target.value)}/></label>
      <button className="primary-button" disabled={busy||!signedAt||signedAt===saved}>{busy?"Speichert …":"Vertragsdatum speichern"}</button>
    </form>{error&&<p role="alert">{error}</p>}
  </section>;
}

export function StudentApplication({ student, reload, events = [] }: { student: Student; reload: () => Promise<void>; events?: { id: string; kind: string; eventDate: string; result: string; licenseClass?: string }[] }) {
  // Je Klasse: Datum der Antragsabgabe eintragen – der Fristablauf (TÜV, 1 Jahr) wird automatisch berechnet.
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const list = classDeadlines(student, today, events);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(list.map(item => [item.licenseClass, item.submittedAt])));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function save(licenseClass: string, value: string) {
    setBusy(licenseClass); setError("");
    try {
      const response = await fetch("/api/students/"+encodeURIComponent(student.id)+"/class-training", { method:"PUT", headers:{"content-type":"application/json"}, body: JSON.stringify({ licenseClass, fields: { applicationSubmittedAt: value } }) });
      if (!response.ok) throw new Error((await response.json() as {error?:string}).error || "Datum konnte nicht gespeichert werden.");
      setValues(v => ({ ...v, [licenseClass]: value })); await reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Speichern fehlgeschlagen."); }
    finally { setBusy(""); }
  }
  const head = headlineDeadline(list), complete = applicationComplete(head);
  const no = typeof student.data.applicationNo === "string" && student.data.applicationNo.trim() ? student.data.applicationNo : "";
  const stateText = (item: ClassDeadline) => !item.deadline ? "Noch keine Antragsabgabe eingetragen" : item.completed ? `Ausbildung abgeschlossen · Frist war ${date(item.deadline)}` : item.state === "expired" ? `Frist abgelaufen seit ${date(item.deadline)}` : item.state === "soon" ? `Noch ${item.daysLeft} Tage – Frist läuft am ${date(item.deadline)} ab` : `Frist läuft bis ${date(item.deadline)}`;
  return <section className={`student-application-panel${complete ? " is-done" : ""}${head?.state === "expired" ? " is-expired" : head?.state === "soon" ? " is-soon" : ""}`} aria-label="Status Antragsverfahren">
    <div><p className="student-application-status">{complete ? <CheckCircle2 size={20} aria-hidden="true" /> : null}{complete && head ? `Antragsverfahren abgeschlossen · Fristablauf ${date(head.deadline)}` : head ? `Antragsverfahren nicht abgeschlossen · Frist abgelaufen am ${date(head.deadline)}` : "Antragsverfahren nicht abgeschlossen · noch keine Antragsabgabe eingetragen"}</p><p>Die Frist beim TÜV beträgt ein Jahr ab Antragsabgabe – nach bestandener Theorieprüfung ein Jahr ab Theorieprüfung. Bitte je Klasse das Datum der Antragsabgabe eintragen, der Fristablauf wird automatisch berechnet.{no ? ` · Antrags-/Prüfnummer ${no}` : ""}</p></div>
    <div className="application-deadline-list">{list.map(item => {
      const value = values[item.licenseClass] ?? "";
      const preview = item.theoryPassedAt ? item.deadline : deadlineFromSubmission(value);
      return <form key={item.licenseClass} className={`application-deadline-row is-${item.completed ? "completed" : !item.deadline ? "empty" : item.state}`} onSubmit={e=>{e.preventDefault();if(!busy && value && value!==item.submittedAt)void save(item.licenseClass, value);}}>
        <strong className="application-deadline-class">Klasse {item.licenseClass}</strong>
        <label className="field-label">Antrag abgegeben am<input className="form-control" type="date" max={today} disabled={!!busy} value={value} onChange={e=>setValues(v=>({ ...v, [item.licenseClass]: e.target.value }))}/></label>
        <div className="application-deadline-result"><span>Fristablauf</span><b>{preview ? date(preview) : "–"}</b><small>{value === item.submittedAt ? stateText(item) : value ? "Noch nicht gespeichert" : ""}{item.theoryPassedAt ? ` · ab Theorieprüfung ${date(item.theoryPassedAt)}` : ""}</small></div>
        <button className="primary-button" disabled={!!busy||!value||value===item.submittedAt}>{busy===item.licenseClass?"Speichert …":"Speichern"}</button>
      </form>;
    })}</div>
    {error&&<p role="alert">{error}</p>}
  </section>;
}

export function TrainingOverview({ student, staff, reload }: { student: Student; staff: Staff[]; reload: () => Promise<void> }) {
  const [form, setForm] = useState<Record<string, string>>(() => Object.fromEntries([...Object.keys(fieldLabels), "priorLicenseDuration", "jointTraining", "trainingException"].map((key) => [key, String(student.data[key] ?? "")])));
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""); const [priceOpen, setPriceOpen] = useState(false);
  const [prices, setPrices] = useState<Array<{ profile: string; source: string; effectiveFrom: string; active: boolean }>>([]);
  const [priceListDate, setPriceListDate] = useState(String(student.data.priceListEffectiveFrom || ""));
  const [priceReason, setPriceReason] = useState("Einvernehmliche Änderung nach Ablauf der Preisgarantie");

  const [switchDate, setSwitchDate] = useState("");
  const [agreedAt, setAgreedAt] = useState("");
  const [agreementConfirmed, setAgreementConfirmed] = useState(false);
  useEffect(() => { fetch("/api/prices").then((r) => r.json() as Promise<{ prices?: Array<{ profile: string; source: string; effectiveFrom: string; active: boolean }> }>).then((r) => setPrices(r.prices ?? [])).catch(() => setMessage("Preisliste konnte nicht geladen werden.")); }, []);
  const profile = ({ A: "A2 / A", A2: "A2 / A", B197: "B" } as Record<string, string>)[student.licenseClass] || student.licenseClass;
  const versions = Array.from(new Map(prices.filter((p) => p.active).map((p) => [p.effectiveFrom, p])).values()).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  const assignedDate = agreedPriceList(student.data, new Date().toISOString().slice(0,10)) || String(student.data.priceListEffectiveFrom || "");
  const automaticDate = String(student.data.trainingStart || student.createdAt || new Date().toISOString()).slice(0, 10);
  const price = prices.find((p) => p.profile === profile && p.active && p.effectiveFrom === assignedDate) || prices.filter((p) => p.profile === profile && p.active && p.effectiveFrom <= automaticDate).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
  async function mutate(url: string, method: string, body: unknown) {
    setBusy(true); setMessage("");
    try { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const result = await r.json() as { error?: string }; if (!r.ok) throw new Error(result.error || "Speichern fehlgeschlagen."); await reload(); setMessage("Gespeichert."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Speichern fehlgeschlagen."); }
    finally { setBusy(false); }
  }
  const start = contractStart(student.data);
  const priceInfo = student.data.priceListEffectiveFrom ? `Preisliste gültig ab ${date(String(student.data.priceListEffectiveFrom))}` : start ? `Preise zum Vertrag vom ${date(start)}` : "Preise laut aktueller Preisliste";
  return <section className="agreements-panel" aria-label="Vereinbarungen">
    <div className="agreement-row"><span className="agreement-label">Zahlungsmodell</span><div className="agreement-value"><strong>{label(String(student.data.paymentModel || "Nicht hinterlegt"))}</strong></div><div className="agreement-action">{String(student.data.paymentModel||"").toLowerCase().includes("rate")&&<a className="secondary-button" href={`/?bereich=finanzen&ansicht=installments&student=${encodeURIComponent(student.id)}`}>Raten ansehen</a>}</div></div>
    <div className="agreement-row"><span className="agreement-label">Erwerbsart</span><div className="agreement-value"><SearchableSelect aria-label="Erwerbsart" className="form-control" value={form.jointTraining} disabled={busy} onChange={e=>{const v=e.target.value;setForm({...form,jointTraining:v});void mutate(`/api/students/${student.id}/training`,"PUT",{jointTraining:v});}}><option value="">Gemeinsamer Erwerb</option><option value="separate">Getrennter Erwerb</option></SearchableSelect></div><div className="agreement-action"/></div>
    <div className="agreement-row agreement-row-discount"><span className="agreement-label">Rabatt</span><DiscountEditor studentId={student.id} inline /></div>
    <div className="agreement-row"><span className="agreement-label">Preise</span><div className="agreement-value"><strong>{priceInfo}</strong>{start&&<small>Preisgarantie bis {date(anniversary(start))}</small>}</div><div className="agreement-action"><button type="button" className="secondary-button" onClick={()=>setPriceOpen(!priceOpen)}>{priceOpen?"Schließen":"Preisänderung vereinbaren"}</button></div>{priceOpen&&<div className="agreement-form"><div className="simple-form">{contractStart(student.data)&&<p>Preisgarantie bis {date(anniversary(contractStart(student.data)))}. Maßgeblich ist der unterschriebene Vertrag.</p>}<a href={`/preisvereinbarung?studentId=${encodeURIComponent(student.id)}`} target="_blank" rel="noreferrer">Preisänderungsangebot öffnen und ausdrucken</a><label className="field-label">Vereinbarte neue Preisliste<SearchableSelect className="form-control" value={priceListDate} onChange={e=>setPriceListDate(e.target.value)}><option value="">Bitte auswählen</option>{versions.map(v=><option key={v.effectiveFrom} value={v.effectiveFrom}>{v.source} · gültig ab {date(v.effectiveFrom)}</option>)}</SearchableSelect></label><label className="field-label">Stichtag für künftige Leistungen<input className="form-control" type="date" value={switchDate} onChange={e=>setSwitchDate(e.target.value)} /></label><label className="field-label">Unterschrieben am<input className="form-control" type="date" value={agreedAt} onChange={e=>setAgreedAt(e.target.value)} /></label><label className="field-label">Grund der Änderung<input className="form-control" value={priceReason} onChange={e=>setPriceReason(e.target.value)} /></label><label className="check-label"><input type="checkbox" checked={agreementConfirmed} onChange={e=>setAgreementConfirmed(e.target.checked)}/> Die unterschriebene Vereinbarung liegt vor und wurde in der Akte abgelegt.</label><p className="record-note">Die Umstellung gilt ab dem Stichtag für neu erfasste Leistungen. Bereits erbrachte und abgerechnete Leistungen behalten ihren Preis. Eine bloß versandte Mitteilung reicht nicht aus.</p><button className="primary-button" disabled={busy || !contractStart(student.data) || !priceListDate || !switchDate || !agreedAt || !agreementConfirmed} onClick={()=>void mutate(`/api/students/${student.id}/price-list`,"PATCH",{effectiveFrom:priceListDate,switchDate,agreedAt,agreementConfirmed,reason:priceReason})}>Unterschriebene Preisvereinbarung zuordnen</button>{Array.isArray(student.data.agreedPriceChanges)&&student.data.agreedPriceChanges.map((change,i)=><p key={i}>Vereinbart: {String((change as {source?:string}).source||'Preisliste')} · ab {date(String((change as {effectiveDate?:string}).effectiveDate||''))}</p>)}</div></div>}</div>
    {message && <p className="training-settings-message" role={message === "Gespeichert." ? "status" : "alert"}>{message}</p>}
  </section>;
}

export function TheoryView({ student, events, onNew, expanded=false, showEntries=true }: { student: Student; events: Event[]; onNew: (kind: string) => void; expanded?: boolean; showEntries?: boolean }) {
  const classes=studentClasses(student),joint=classes.length>1;
  const groups=joint?[{c:classes[0],kind:'theorie_grundstoff',title:'Gemeinsamer Grundstoff'},...classes.map(c=>({c,kind:'theorie_zusatzstoff',title:'Zusatzstoff · '+c}))]:classes.flatMap(c=>['theorie_grundstoff','theorie_zusatzstoff'].map(kind=>({c,kind,title:(kind==='theorie_grundstoff'?'Grundstoff':'Zusatzstoff')+' · '+c})));
  return <><div className="training-toolbar theory-toolbar"><h2>Theorie</h2><button className="primary-button" onClick={() => onNew("theorie_grundstoff")}>Teilnahme erfassen</button></div><ClassProgressTable student={student} events={events} mode="theory"/><div className={joint?"theory-detail-list theory-joint-list":"theory-detail-list"}>{groups.map(({c,kind,title})=>{
   const lessons=lessonsForClass(c,kind),entries=joint&&kind==='theorie_grundstoff'?sharedBasicTheory(student,events).entries:events.filter(e=>e.kind===kind&&(eventClass(e,student)===c||(kind==='theorie_grundstoff'&&eventClass(e,student)==='gemeinsam')));
   const openTopics=lessons.filter(topic=>!entries.some(e=>e.topic===topic)).length;
   return <details className="detail-card theory-topic-details" style={joint&&kind==='theorie_grundstoff'?{gridRow:`span ${classes.length}`} : undefined} open={expanded||undefined} key={c+kind}><summary><strong>{title}</strong><span>{openTopics} von {lessons.length} Themen offen</span></summary><div className="theory-topic-list">{lessons.map(topic=>{const attended=entries.filter(e=>e.topic===topic);return <div className="info-row" key={topic}><span>{topic}</span><strong className={attended.length?'theory-topic-complete':'theory-topic-open'}>{attended.length?[...new Set(attended.map(e=>e.eventDate))].sort().map(d=>date(d)).join(', '):'Offen'}</strong></div>})}{!lessons.length&&<p className="timeline-empty">Kein Themenkatalog hinterlegt.</p>}</div></details>
  })}</div>{showEntries&&<details open={expanded||undefined} className="detail-card record-disclosure"><summary>Teilnahmen und Unterrichtsdetails ({events.filter(e=>e.kind.startsWith('theorie_')).length})</summary><EventTable events={events.filter(e=>e.kind.startsWith('theorie_'))}/></details>}</>;
}
export function PracticeView({ student, events, onNew, expanded=false, showEntries=true }: { student: Student; events: Event[]; onNew: (kind: string) => void; expanded?: boolean; showEntries?: boolean }) {
 const entries=events.filter(e=>practicalKinds.includes(e.kind));
 const b197=studentClasses(student).includes('B197')||String(student.data.trainingType||'').includes('B197')||entries.some(e=>e.kind.startsWith('b197_'));
 const sum=(kind:string)=>entries.filter(e=>e.kind===kind).reduce((n,e)=>n+trainingUnits(e),0);
 return <><div className="training-toolbar"><h2>Praxis</h2><button className="primary-button" onClick={()=>onNew('uebungsfahrt')}>Fahrt erfassen</button></div><ClassProgressTable student={student} events={events} mode="practice"/>{b197&&<details open={expanded||undefined} className="detail-card record-disclosure"><summary>B197 · {sum('b197_schaltung')} Schaltstunden · {entries.find(e=>e.kind==='b197_test')?.result||'Kompetenzfeststellung offen'}</summary><div className="compact-record-actions"><button className="secondary-button" onClick={()=>onNew('b197_schaltung')}>Schaltstunde erfassen</button><button className="secondary-button" onClick={()=>onNew('b197_test')}>Testfahrt erfassen</button></div></details>}{showEntries&&<EventTable events={entries}/>}</>;
}
export function EventTable({ events, onDelete }: { events: Event[]; onDelete?: (id: string) => void }) { return <section className="detail-card mt-card record-table-wrap"><h2>Chronologische Einträge</h2><table className="record-table"><thead><tr>{["Datum", "Klasse", "Art / Thema", "Einheiten / Dauer", "Fahrlehrer", "Fahrzeug", "Kilometer", "Ergebnis / Notiz"].map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{events.toSorted((a, b) => b.eventDate.localeCompare(a.eventDate)).map((e) => <tr key={e.id}><td>{date(e.eventDate)}</td><td>{e.licenseClass==='gemeinsam'?'Gemeinsam':e.licenseClass||'Offen'}</td><td>{label(e.kind)}{e.topic && <small>{e.topic}</small>}</td><td>{trainingUnits(e).toLocaleString("de-DE",{maximumFractionDigits:2})} · {e.durationMinutes} Min.</td><td>{e.instructor || "–"}</td><td>{e.vehicle || "–"}</td><td>{e.endOdometer || e.startOdometer ? `${e.startOdometer}–${e.endOdometer} (${e.endOdometer - e.startOdometer} km)` : "Nicht erfasst"}</td><td>{[e.result, e.note].filter(Boolean).join(" · ") || "–"}{onDelete&&<button type="button" className="record-entry-delete" aria-label={`Eintrag vom ${date(e.eventDate)} löschen`} onClick={()=>onDelete(e.id)}>Eintrag löschen</button>}</td></tr>)}</tbody></table>{!events.length && <p className="timeline-empty">Noch keine Einträge vorhanden.</p>}</section>; }

type Invoice = { id: string; invoiceNo: string; issueDate: string; dueDate: string; status: string; grossAmountCents: number; paidCents: number; manualPaid: boolean; items: Array<{ description: string; quantity: number; unitPriceCents: number; taxRate: number }> };
type Account = { invoices: Invoice[]; payments: Array<{ id: string; invoiceNo: string; bookingDate: string; amountCents: number; purpose: string }>; balanceCents: number; openCents: number; creditCents: number };
export function PaymentsView({ studentId, showSummary=true }: { studentId: string; showSummary?: boolean }) {
  const [account, setAccount] = useState<Account | null>(null), [error, setError] = useState("");
  useEffect(() => { let active = true; fetch(`/api/students/${studentId}/payments`).then(async (r) => { const json = await r.json() as Account & { error?: string }; if (!r.ok) throw new Error(json.error); if (active) setAccount(json); }).catch((e) => { if (active) setError(e.message || "Zahlungen nicht verfügbar."); }); return () => { active = false; }; }, [studentId]);
  if (error) return <section className="detail-card" role="alert">{error}</section>;
  if (!account) return <section className="detail-card">Zahlungskonto wird geladen …</section>;
  return <>{showSummary&&<div className="student-summary-grid">{[["Offene Posten", account.openCents], ["Guthaben", account.creditCents], ["Aktueller Saldo", account.balanceCents]].map(([title, value]) => <article className="student-summary-card" key={title}><div><p>{title}</p><strong>{money(Number(value))}</strong></div></article>)}</div>}<section className="detail-card mt-card"><h2>Zahlungseingänge</h2>{account.payments.map((p) => <div className="info-row" key={p.id}><span>{date(p.bookingDate)} · {p.invoiceNo} · {p.purpose}</span><strong>{money(p.amountCents)}</strong></div>)}{!account.payments.length && <p className="timeline-empty">Noch keine zugeordneten Zahlungen vorhanden.</p>}</section></>;
}

// Fahrlehrer-Zuordnung (steht in der Akte unter „Persönliche Angaben“).
export function InstructorAssignment({ student, staff, reload }: { student: Student; staff: Staff[]; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  async function mutate(url: string, method: string, body: unknown) {
    setBusy(true); setMessage("");
    try { const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const result = await r.json() as { error?: string }; if (!r.ok) throw new Error(result.error || "Speichern fehlgeschlagen."); await reload(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Speichern fehlgeschlagen."); }
    finally { setBusy(false); }
  }
  const assigned = staff.filter((p) => student.assignedInstructorIds?.includes(p.id));
  return <dl className="record-facts record-instructor">
    <div><dt>Fahrlehrer</dt><dd>{assigned.length ? assigned.map((person) => <span className="record-instructor-name" key={person.id}>{person.firstName} {person.lastName}<button type="button" className="link-button" disabled={busy} onClick={() => void mutate("/api/student-instructors", "DELETE", { studentId: student.id, staffId: person.id })} aria-label={`Zuordnung von ${person.firstName} ${person.lastName} lösen`}>lösen</button></span>) : "Nicht zugeordnet"}</dd></div>
    <div><dt>Fahrlehrer zuordnen</dt><dd><SearchableSelect aria-label="Fahrlehrer zuordnen" className="form-control" value="" disabled={busy || student.status === "archiviert"} onChange={(e) => { if (e.target.value) void mutate("/api/student-instructors", "POST", { studentId: student.id, staffId: e.target.value }); }}><option value="">Bitte auswählen</option>{staff.filter((p) => p.status === "aktiv" && p.role === "Fahrlehrer" && !student.assignedInstructorIds?.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.lastName}, {p.firstName}</option>)}</SearchableSelect>{message && <small className="record-instructor-error" role="alert">{message}</small>}</dd></div>
  </dl>;
}
