"use client";
import SearchableSelect from '@/components/searchable-select';
import RegistrationExtraSummary from "@/components/registration-extra-summary";
import {displayName,descriptionName} from "@/lib/display-labels";

import {trainingDocumentTitles, documentApplies} from "@/lib/training-documents";
import TrainingDiagram from "@/components/training-diagram";
import ServiceSale from "@/components/service-sale";
import { isTimedLesson } from "@/lib/student-record";
import StudentRecordAccount from "@/components/student-record-account";
import StudentRecordBasics from "@/components/student-record-basics";
import RecordPhases from "@/components/record-phases";
import StudentTimeline from "@/components/student-timeline";
import CustomerCredit from "@/components/customer-credit";
import StudentAccountRecords from "@/components/student-account-records";
import ClassTrainingOverview from "@/components/class-training-overview";
import StudentRideAlongs from "@/components/student-ride-alongs";
import {studentClasses} from "@/lib/class-training";
import TrainingMinimums from "@/components/training-minimums";
import { trainingRequirements, trainingUnits } from "@/lib/training-requirements";
import IntakeFlow from "@/components/intake-flow";
import StudentInvitationPanel from "@/components/student-invitation-panel";
import { detectDriverAuthority, driverAuthorities, missingApplicationFields } from "@/lib/driver-authority";

import { use, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ListOrdered, BookOpenCheck, CalendarDays, FileBadge, Car, CheckCircle2, CircleAlert, ClipboardList, Clock3, CreditCard, Euro, FileCheck2, FileText, GraduationCap, GripVertical, History, Mail, MapPin, MessageCircle, Navigation, PenLine, Phone, Plus, Printer, ReceiptText, Route, Smartphone, Trash2, UserRound, Check, X, FileX2, ChevronLeft, ChevronRight, Layers } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { lessonsForClass } from "@/lib/training-lessons";
import { tuevAdditionalFees, tuevClassFeeRows, tuevFeeEffectiveFrom, tuevFeesForClass, tuevFeeSource } from "@/lib/tuev-fees";

import { StudentContract, StudentApplication, InstructorAssignment, TrainingOverview, TheoryView, PracticeView, PaymentsView, EventTable, money } from "./record-views";
import {transitionOf,billingCutoffError} from "@/lib/legacy-transition";
import LegacyTransitionPanel, {LegacyWarning} from "@/components/legacy-transition";
import LegacyHistory from "@/components/legacy-history";

type Student = { assignedInstructorIds?: string[]; id: string; studentNo: string; firstName: string; lastName: string; birthDate: string; email: string; phone: string; branch: string; licenseClass: string; status: string; source: string; data: Record<string, string | boolean>; createdAt: string; updatedAt: string };
type EventItem = { id: string; studentId: string; appointmentId?: string | null; kind: string; eventDate: string; quantity: number; durationMinutes: number; topic: string; instructor: string; vehicle: string; result: string; startOdometer: number; endOdometer: number; note: string; createdAt: string };
type EventDraft = { licenseClass:string; kind: string; eventDate: string; quantity: string; durationMinutes: string; topic: string; instructor: string; vehicle: string; startOdometer: string; endOdometer: string; result: string; note: string };
type ServiceEntry = { durationMinutes?: number; instructor?: string; vehicle?: string; startOdometer?: number; endOdometer?: number; id: string; studentId: string; appointmentId?: string | null; kind: string; description: string; serviceDate: string; quantity: number; unitPriceCents: number; taxRate: number; status: string; invoiceId?: string | null; source: string; note: string };
type StaffMember = { id: string; firstName: string; lastName: string; role: string; status: string };
type Vehicle = { id: string; plate: string; brand: string; model: string; status: string; odometer: number };
type TrainingCategory = "grundstoff" | "zusatzstoff" | "uebungsfahrten" | "sonderfahrten";

const eventTypes: Array<[string, string]> = [["b197_schaltung", "B197 · Schaltstunde"], ["b197_test", "B197 · Kompetenzfeststellung"], ["theorie_grundstoff", "Theorie · Grundstoff"], ["theorie_zusatzstoff", "Theorie · Zusatzstoff"], ["uebungsfahrt", "Übungsfahrt"], ["ueberland", "Überlandfahrt"], ["autobahn", "Autobahnfahrt"], ["dunkelheit", "Nachtfahrt"], ["pruefungsfahrt", "Prüfungsfahrt"], ["pruefung_theorie", "Theorieprüfung"], ["pruefung_praxis", "Praktische Prüfung"], ["unterlage", "Unterlage"], ["beratung", "Beratung"], ["notiz", "Interne Notiz"]];
const emptyEvent: EventDraft = { licenseClass:"", kind: "uebungsfahrt", eventDate: new Date().toISOString().slice(0, 10), quantity: "1", durationMinutes: "45", topic: "", instructor: "", vehicle: "", startOdometer: "", endOdometer: "", result: "", note: "" };

export default function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params); const [student, setStudent] = useState<Student | null>(null); const [events, setEvents] = useState<EventItem[]>([]); const [services, setServices] = useState<ServiceEntry[]>([]); const [staff, setStaff] = useState<StaffMember[]>([]); const [vehicles, setVehicles] = useState<Vehicle[]>([]); const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [loading, setLoading] = useState(true); const [draft, setDraft] = useState<EventDraft | null>(null); const [saving, setSaving] = useState(false); const [message, setMessage] = useState("");
  const [tab, setTab] = useState("overview"); const [spy, setSpy] = useState("overview"); const [fromMobile, setFromMobile] = useState(false);
  // Aktiven Eintrag in der Seitennavigation sichtbar halten, ohne die Seite selbst zu verschieben
  useEffect(() => { const nav = document.querySelector<HTMLElement>(".student-record-nav"); const active = nav?.querySelector<HTMLElement>("[aria-current]"); if (!nav || !active || nav.scrollHeight <= nav.clientHeight) return; const top = active.offsetTop - nav.offsetTop; if (top < nav.scrollTop + 40 || top + active.offsetHeight > nav.scrollTop + nav.clientHeight - 40) nav.scrollTo({ top: Math.max(0, top - nav.clientHeight / 2), behavior: "smooth" }); }, [spy]);
  const [printFunnelActive, setPrintFunnelActive] = useState(false);
  const [tuevBookingOpen, setTuevBookingOpen] = useState(false);
  useEffect(() => { const query = new URLSearchParams(window.location.search); const initial = query.get("tab") || window.location.hash.replace("#akte-", ""); if (initial && ["overview", "contact", "training", "theory", "practice", "payments", "invoices", "services", "exams", "history", "timeline", "documents", "transition"].includes(initial)) setTab(initial); setFromMobile(query.get("from") === "mobile"); if (query.get("printFunnel") === "1") { setTab("documents"); setPrintFunnelActive(true); const url = new URL(window.location.href); url.searchParams.delete("printFunnel"); window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`); } }, []);
  const [trainingCategory, setTrainingCategory] = useState<TrainingCategory | null>(null);
  useEffect(() => { if (!loading && student && tab !== "overview") { const frame = requestAnimationFrame(() => document.getElementById(`akte-${tab}`)?.scrollIntoView({block:"start"})); return () => cancelAnimationFrame(frame); } }, [tab, loading, student?.id]);

  async function reload() {
    setLoading(true);
    try {
      const [sj, ej, lj] = await Promise.all([`/api/students/${id}`, `/api/students/${id}/events`, `/api/students/${id}/services`].map(async (url) => { const r = await fetch(url); const j = await r.json() as { error?: string; unavailable?: boolean; student?: Student; events?: EventItem[]; services?: ServiceEntry[] }; if (!r.ok || j.unavailable) throw new Error(j.error || "Daten konnten nicht geladen werden."); return j; }));
      setStudent(sj.student ?? null); setEvents(ej.events ?? []); setServices(lj.services ?? []);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Daten konnten nicht geladen werden."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void reload(); }, [id]);
  useEffect(() => {
    let active = true;
    // Reference lists must not hold up the student record or its balances.
    void Promise.all([fetch("/api/staff"), fetch("/api/vehicles")]).then(async ([sr, vr]) => {
      const [sj, vj] = await Promise.all([
        sr.json() as Promise<{ staff?: StaffMember[]; unavailable?: boolean }>,
        vr.json() as Promise<{ vehicles?: Vehicle[]; unavailable?: boolean }>,
      ]);
      if (!sr.ok || !vr.ok || sj.unavailable || vj.unavailable) throw new Error("Fahrlehrer- oder Fahrzeugliste konnte nicht geladen werden. Bitte die Akte neu öffnen.");
      if (active) { setStaff(sj.staff ?? []); setVehicles(vj.vehicles ?? []); }
    }).catch(error => { if (active) setMessage(error instanceof Error ? error.message : "Auswahllisten konnten nicht geladen werden."); });
    return () => { active = false; };
  }, [id]);

  const totals = useMemo(() => {
    const sum = (kind: string) => events.filter((event) => event.kind === kind).reduce((total, event) => total + trainingUnits(event), 0);
    return { basic: sum("theorie_grundstoff"), extra: sum("theorie_zusatzstoff"), practice: sum("uebungsfahrt"), overland: sum("ueberland"), autobahn: sum("autobahn"), night: sum("dunkelheit") };
  }, [events]);

  const trainingEvents = useMemo(() => {
    const kinds: Record<TrainingCategory, string[]> = {
      grundstoff: ["theorie_grundstoff"],
      zusatzstoff: ["theorie_zusatzstoff"],
      uebungsfahrten: ["uebungsfahrt"],
      sonderfahrten: ["ueberland", "autobahn", "dunkelheit"],
    };
    const allowed = trainingCategory ? kinds[trainingCategory] : ["theorie_grundstoff", "theorie_zusatzstoff", "uebungsfahrt", "ueberland", "autobahn", "dunkelheit", "pruefungsfahrt"];
    return events
      .filter((event) => allowed.includes(event.kind))
      .toSorted((a, b) => a.eventDate.localeCompare(b.eventDate) || a.createdAt.localeCompare(b.createdAt));
  }, [events, trainingCategory]);

  function showTrainingCategory(category: TrainingCategory) {
    setTrainingCategory(category);
    window.setTimeout(() => document.getElementById("ausbildungseintraege")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  async function updateExamResult(eventId: string, result: string) {
    setSaving(true); try { const r = await fetch(`/api/students/${id}/events`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ eventId, result }) }); const j = await r.json() as { error?: string }; if (!r.ok) throw new Error(j.error); await reload(); } catch (e) { setMessage(e instanceof Error ? e.message : "Ergebnis konnte nicht gespeichert werden."); } finally { setSaving(false); }
  }
  async function saveEvent() {
    if (!draft) return; setSaving(true); setMessage("");
    try { const response = await fetch(`/api/students/${id}/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...draft, quantity: Number(draft.quantity), durationMinutes: Number(draft.durationMinutes) }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) setMessage(result.error ?? "Eintrag konnte nicht gespeichert werden."); else { setDraft(null); setMessage("Ausbildungseintrag wurde gespeichert."); await reload(); }
    } catch { setMessage("Eintrag konnte nicht gespeichert werden."); } finally { setSaving(false); }
  }
  async function removeEvent(eventId: string) { if (!confirm("Diesen Eintrag wirklich löschen?")) return; try { const r = await fetch(`/api/students/${id}/events?eventId=${encodeURIComponent(eventId)}`, { method: "DELETE" }); const j = await r.json() as { error?: string }; if (!r.ok) throw new Error(j.error); await reload(); } catch (e) { setMessage(e instanceof Error ? e.message : "Löschen fehlgeschlagen."); } }
  async function updateService(entry: ServiceEntry, values: { description: string; serviceDate: string; quantity: string; price: string; taxRate: string; reason: string }) { const reason=values.reason; if(!reason?.trim()||reason.trim().length<3){setMessage("Bitte einen nachvollziehbaren Korrekturgrund eingeben.");return;} setSaving(true); setMessage(""); try { const grossCents = Math.round((Number(values.price.replace(",", ".")) || 0) * 100); const rate = Number(values.taxRate); const netCents = rate ? grossCents / (1 + rate / 100) : grossCents; const response = await fetch(`/api/students/${id}/services`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: entry.id, description: values.description, serviceDate: values.serviceDate, quantity: Number(values.quantity), unitPriceCents: netCents, taxRate: rate, reason: reason.trim() }) }); const result = await response.json() as { error?: string }; if (!response.ok) setMessage(result.error ?? "Leistung konnte nicht gespeichert werden."); else { setMessage("Leistung wurde gespeichert."); await reload(); } return response.ok; } catch {setMessage("Leistung konnte nicht gespeichert werden.");return false;} finally {setSaving(false);} }
  async function deleteService(entry: ServiceEntry) { const reason=prompt(`Grund für das Löschen der Leistung „${entry.description}“:`); if(!reason?.trim()||reason.trim().length<3){setMessage("Bitte einen nachvollziehbaren Löschgrund eingeben.");return;} if (!confirm(`Leistung „${entry.description}“ wirklich löschen?`)) return; setSaving(true); setMessage(""); try { const response = await fetch(`/api/students/${id}/services`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: entry.id, reason: reason.trim() }) }); const result = await response.json() as { error?: string }; if (!response.ok) throw new Error(result.error); setSelectedServices(selectedServices.filter((value) => value !== entry.id)); setMessage("Leistung wurde gelöscht."); await reload(); } catch (error) { setMessage(error instanceof Error ? error.message : "Leistung konnte nicht gelöscht werden."); } finally { setSaving(false); } }
  async function cancelServiceInvoice(entry: ServiceEntry) { if (!entry.invoiceId) return; const reason = prompt("Stornogrund (Pflichtfeld):"); if (!reason?.trim()) return; if (!confirm("Dadurch wird die gesamte zugehörige Rechnung storniert. Die enthaltenen Leistungen werden wieder offen und können danach geändert oder gelöscht werden. Fortfahren?")) return; setSaving(true); setMessage(""); try { const response = await fetch(`/api/invoices/${entry.invoiceId}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "storniert", reason: reason.trim() }) }); const result = await response.json() as { error?: string; reversalInvoiceNo?: string }; if (!response.ok) throw new Error(result.error); setMessage(result.reversalInvoiceNo ? `Rechnung wurde storniert; ${result.reversalInvoiceNo} wurde als Stornorechnung angelegt. Die Leistungen sind wieder offen.` : "Rechnung wurde mit Stornogrund storniert. Die Leistungen sind wieder offen."); await reload(); } catch (error) { setMessage(error instanceof Error ? error.message : "Rechnung konnte nicht storniert werden."); } finally { setSaving(false); } }
  async function createInvoiceFromServices() { if (!student || !selectedServices.length) return; const chosen = services.filter((entry) => selectedServices.includes(entry.id)); const cutoffError=billingCutoffError(student.data,chosen.map(e=>e.serviceDate)); if(cutoffError){setMessage(cutoffError);return;} if (chosen.some((entry) => entry.unitPriceCents <= 0)) { setMessage("Bitte zuerst für alle ausgewählten Leistungen einen Preis hinterlegen."); return; } setSaving(true); setMessage(""); const data = student.data ?? {}; const response = await fetch("/api/invoices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ studentId: student.id, recipient: String(data.payerName || `${student.firstName} ${student.lastName}`), recipientAddress: [data.billingStreet || `${data.street || ""} ${data.houseNo || ""}`.trim(), `${data.billingPostalCode || data.postalCode || ""} ${data.billingCity || data.city || ""}`.trim()].filter(Boolean).join("\n"), issueDate: new Date().toISOString().slice(0, 10), serviceDate: chosen.map((entry) => entry.serviceDate).sort().at(-1), dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), serviceEntryIds: chosen.map((entry) => entry.id), items: chosen.map((entry) => ({ description: entry.description, quantity: entry.quantity, unitPriceCents: entry.unitPriceCents, taxRate: entry.taxRate })) }) }); const result = await response.json() as { invoiceNo?: string; error?: string }; if (!response.ok) setMessage(result.error ?? "Rechnung konnte nicht vorbereitet werden."); else { setSelectedServices([]); setMessage(`Rechnungsentwurf ${result.invoiceNo ?? ""} wurde aus den ausgewählten Leistungen erstellt.`); await reload(); } setSaving(false); }

  // Beim Scrollen den passenden Eintrag in der linken Liste markieren.
  useEffect(() => {
    if (loading || !student) return;
    const sections = [...document.querySelectorAll<HTMLElement>(".student-record-section[id^='akte-']")];
    if (!sections.length) return;
    const onScroll = () => { let current = sections[0]; for (const sec of sections) { if (sec.getBoundingClientRect().top <= 140) current = sec; } const key = current.id.replace("akte-", ""); setSpy(key); };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [loading, student]);
  if (loading) return <main className="student-detail-loading">Fahrschülerakte wird geladen …</main>;
  if (!student) return <main className="student-detail-loading">{message && <p role="alert">{message}</p>}<CircleAlert /> Fahrschülerakte wurde nicht gefunden. <a href="/">Zur Übersicht</a></main>;
  const data = student.data ?? {}; const theoryTests = events.filter((event) => event.kind === "pruefung_theorie"); const practiceTests = events.filter((event) => event.kind === "pruefung_praxis"); const expectedExtraLessons = lessonsForClass(student.licenseClass, "theorie_zusatzstoff").length;
  const newEvent = (values: Partial<EventDraft> = {}) => {
    const kind = values.kind ?? emptyEvent.kind; const lessons = lessonsForClass(student.licenseClass, kind);
    setDraft({ ...emptyEvent, licenseClass:kind==="theorie_grundstoff"&&studentClasses(student).length>1?"gemeinsam":studentClasses(student).length===1?student.licenseClass:"", durationMinutes: kind === "pruefung_theorie" ? "0" : kind.startsWith("theorie_") ? "90" : kind.startsWith("pruefung_") ? "0" : "45", instructor: kind === "pruefung_theorie" ? "" : (staff.find((p) => p.status === "aktiv" && student.assignedInstructorIds?.includes(p.id)) ? ((p) => `${p.firstName} ${p.lastName}`)(staff.find((p) => p.status === "aktiv" && student.assignedInstructorIds?.includes(p.id))!) : ""), topic: lessons[0] ?? "", ...values });
  };

  return <main className="student-detail-page student-record-page"><header className="student-detail-top"><div className="student-detail-brand"><a href={fromMobile ? "/fahrlehrer" : "/"}><ArrowLeft size={17} /> {fromMobile ? "Fahrlehrer-App" : "Fahrschülerübersicht"}</a></div></header>
    <section className="student-profile-head"><div className="student-profile-avatar">{student.data.photoObjectKey ? <img src={`/api/students/${student.id}/photo?v=${student.updatedAt}`} alt="Fahrschülerfoto" style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:"inherit"}} /> : <>{student.firstName[0]}{student.lastName[0]}</>}</div><div className="student-profile-title"><p>Fahrschülerakte <span aria-hidden="true"> / </span>{student.studentNo}</p><h1 className="student-profile-name">{student.firstName} {student.lastName}<span className={`core-status core-status-${student.status}`}>{displayLabel(student.status)}</span></h1><span>Klassen {studentClasses(student).join(', ')} · {student.branch}</span></div><div className="student-profile-actions"><label className="secondary-button">Foto aufnehmen<input type="file" accept="image/jpeg,image/png" capture="user" hidden onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; const form = new FormData(); form.append("photo", file); try { const r = await fetch(`/api/students/${id}/photo`, {method:"POST",body:form}); const j = await r.json() as {error?:string}; if (!r.ok) throw new Error(j.error); await reload(); } catch (error) { setMessage((error as Error).message); } }} /></label><a className="secondary-button student-icon-action" href={`/fahrschueler-app/${student.id}`} target="_blank" rel="noreferrer" title="Portal-Vorschau" aria-label="Portal-Vorschau öffnen"><Smartphone size={18} /></a><a className="secondary-button student-icon-action" href={`/?edit=${encodeURIComponent(student.id)}&editTab=${encodeURIComponent(tab)}${fromMobile ? "&editFrom=mobile" : ""}`} title="Stammdaten bearbeiten" aria-label="Stammdaten bearbeiten"><PenLine size={18} /></a><button className="primary-button" onClick={() => newEvent()}><Plus size={17} /> Eintrag erfassen</button></div></section>
    <RecordPhases data={student.data ?? {}} licenseClass={student.licenseClass} events={events} services={services} onJump={(t) => setTab(t as typeof tab)} />
    {message && <div className={`core-message student-message ${message.includes("nicht") ? "core-message-error" : ""}`}>{message}<button onClick={() => setMessage("")}>×</button></div>}
    {<LegacyWarning data={student.data} studentId={id} context={events.some(e=>e.kind==="pruefung_praxis"&&e.result==="bestanden")?"completion":"record"} onOpen={()=>setTab("transition")}/>}
    <div className="student-scroll-context"><UserRound size={17} aria-hidden="true"/><strong>{student.firstName} {student.lastName}</strong><span>{student.studentNo}</span></div>
    <div className="student-record-workspace"><nav className="student-record-nav" aria-label="Abschnitte der Fahrschülerakte"><span className="student-record-nav-label">Schülerakte</span><span className="record-nav-group">1 · Anmeldung</span><a href="#akte-overview" aria-current={spy==="overview"?"location":undefined} onClick={()=>setTab("overview")}><UserRound size={17} aria-hidden="true"/><span>Stammdaten & Kontakt</span></a><a href="#antragsverfahren" onClick={()=>setTab("overview")}><FileBadge size={17} aria-hidden="true"/><span>Antragsverfahren{student.data?.applicationApprovedAt?" ✓":""}</span></a><a href="#akte-contact" aria-current={spy==="contact"?"location":undefined} onClick={()=>setTab("contact")}><Phone size={17} aria-hidden="true"/><span>App-Zugang</span></a><span className="record-nav-group">2 · Ausbildung</span><a href="#akte-training" aria-current={spy==="training"?"location":undefined} onClick={()=>setTab("training")}><BookOpenCheck size={17} aria-hidden="true"/><span>Ausbildung & Vereinbarungen</span></a><a href="#akte-theory" aria-current={spy==="theory"?"location":undefined} onClick={()=>setTab("theory")}><GraduationCap size={17} aria-hidden="true"/><span>Theorie</span></a><a href="#akte-practice" aria-current={spy==="practice"?"location":undefined} onClick={()=>setTab("practice")}><Car size={17} aria-hidden="true"/><span>Praxis & Diagrammkarte</span></a><span className="record-nav-group">3 · Abrechnung</span><a href="#akte-services" aria-current={spy==="services"?"location":undefined} onClick={()=>setTab("services")}><Euro size={17} aria-hidden="true"/><span>Leistungen</span></a><a href="#akte-invoices" aria-current={spy==="invoices"?"location":undefined} onClick={()=>setTab("invoices")}><ReceiptText size={17} aria-hidden="true"/><span>Rechnungen</span></a><a href="#akte-payments" aria-current={spy==="payments"?"location":undefined} onClick={()=>setTab("payments")}><CreditCard size={17} aria-hidden="true"/><span>Zahlungskonto</span></a><span className="record-nav-group">4 · Prüfung</span><a href="#akte-exams" aria-current={spy==="exams"?"location":undefined} onClick={()=>setTab("exams")}><CheckCircle2 size={17} aria-hidden="true"/><span>Prüfungen</span></a><span className="record-nav-group">Dokumente</span><a href="#akte-documents" aria-current={spy==="documents"?"location":undefined} onClick={()=>setTab("documents")}><FileCheck2 size={17} aria-hidden="true"/><span>Drucken</span></a><a href="#akte-history" aria-current={spy==="history"?"location":undefined} onClick={()=>setTab("history")}><History size={17} aria-hidden="true"/><span>Ausbildungsverlauf</span></a><a href="#akte-timeline" aria-current={spy==="timeline"?"location":undefined} onClick={()=>setTab("timeline")}><ListOrdered size={17} aria-hidden="true"/><span>Chronologie</span></a><a href="#akte-transition" aria-current={spy==="transition"?"location":undefined} onClick={()=>setTab("transition")}><ClipboardList size={17} aria-hidden="true"/><span>Altbestand</span></a></nav><div className="student-record-content"><div className="record-phase-divider" id="phase-anmeldung"><span>1</span><strong>Anmeldung</strong></div>
<section id="akte-overview" className="student-record-section student-record-overview" aria-labelledby="akte-title-overview"><header className="student-record-section-head"><span className="student-record-section-number">01</span><h2 id="akte-title-overview">Stammdaten & Kontakt</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><StudentContract key={student.id} student={student} reload={reload} /><div className="student-record-summary"><StudentRecordBasics student={student}><InstructorAssignment student={student} staff={staff} reload={reload} /></StudentRecordBasics><ContactView student={student}/></div></div></section>
<section id="antragsverfahren" className="student-record-section student-record-application" aria-labelledby="akte-title-application"><header className="student-record-section-head"><span className="student-record-section-number">02</span><h2 id="akte-title-application">Antragsverfahren</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><StudentApplication key={"antrag-"+student.id} student={student} reload={reload} events={events} /></div></section><section id="akte-contact" className="student-record-section student-record-contact" aria-labelledby="akte-title-contact"><header className="student-record-section-head"><span className="student-record-section-number">03</span><h2 id="akte-title-contact">App-Zugang</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><RegistrationExtraSummary data={student.data} classes={studentClasses(student)} birthDate={student.birthDate} /><StudentInvitationPanel student={student} /></div></section>
<div className="record-phase-divider" id="phase-ausbildung"><span>2</span><strong>Ausbildung</strong></div>
<section id="akte-training" className="student-record-section student-record-training" aria-labelledby="akte-title-training"><header className="student-record-section-head"><span className="student-record-section-number">04</span><h2 id="akte-title-training">Ausbildung & Vereinbarungen</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><ClassTrainingOverview student={student} events={events} services={services} reload={reload}/><TrainingOverview student={student} staff={staff} reload={reload} /></div></section>
<section id="akte-theory" className="student-record-section student-record-theory" aria-labelledby="akte-title-theory"><header className="student-record-section-head"><span className="student-record-section-number">05</span><h2 id="akte-title-theory">Theorie</h2><button className="primary-button section-head-action" onClick={() => newEvent({ kind: "theorie_grundstoff" })}><Plus size={16} /> Teilnahme erfassen</button><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><TheoryView showEntries={false} student={student} events={events} onNew={(kind) => newEvent({ kind })} /></div></section>
<section id="akte-practice" className="student-record-section student-record-practice" aria-labelledby="akte-title-practice"><header className="student-record-section-head"><span className="student-record-section-number">06</span><h2 id="akte-title-practice">Praxis & Diagrammkarte</h2><button className="primary-button section-head-action" onClick={() => newEvent({ kind: "uebungsfahrt" })}><Plus size={16} /> Fahrt erfassen</button><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><StudentRideAlongs studentId={id}/><PracticeView expanded showEntries={false} student={student} events={events} onNew={(kind) => newEvent({ kind })} /><details className="detail-card record-disclosure record-adk"><summary>Ausbildungsdiagrammkarte (ADK) anzeigen</summary><TrainingDiagram studentId={id} expanded collapsedAreas/></details></div></section>
<div className="record-phase-divider" id="phase-abrechnung"><span>3</span><strong>Abrechnung</strong></div>
<section id="akte-services" className="student-record-section student-record-services" aria-labelledby="akte-title-services"><header className="student-record-section-head"><span className="student-record-section-number">07</span><h2 id="akte-title-services">Leistungen</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><ServicesView actions={<> <ServiceSale student={student} onSaved={async()=>{await reload();setMessage("Leistung wurde dem Schülerkonto hinzugefügt.");}}/><button className="primary-button" onClick={() => setTuevBookingOpen(true)}><Plus size={16} /> TÜV-Gebühr buchen</button> </>} studentId={student.id} services={services} cutoff={transitionOf(student.data)?.cutoff} selected={selectedServices} setSelected={setSelectedServices} saving={saving} updateService={updateService} cancelServiceInvoice={cancelServiceInvoice} deleteService={deleteService} createInvoice={createInvoiceFromServices} /></div></section>
<section id="akte-invoices" className="student-record-section student-record-invoices" aria-labelledby="akte-title-invoices"><header className="student-record-section-head"><span className="student-record-section-number">08</span><h2 id="akte-title-invoices">Rechnungen</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><StudentAccountRecords studentId={id} mode="invoices"/></div></section>
<section id="akte-payments" className="student-record-section student-record-payments" aria-labelledby="akte-title-payments"><header className="student-record-section-head"><span className="student-record-section-number">09</span><h2 id="akte-title-payments">Zahlungskonto</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><a className="secondary-button" href={`/?bereich=finanzen&ansicht=installments&student=${encodeURIComponent(id)}`}>Ratenzahlung vereinbaren / kontrollieren</a><StudentRecordAccount student={student} events={events} services={services}/><PaymentsView studentId={id} showSummary={false} /></div></section>
<div className="record-phase-divider" id="phase-pruefung"><span>4</span><strong>Prüfung</strong></div>
<section id="akte-exams" className="student-record-section student-record-exams" aria-labelledby="akte-title-exams"><header className="student-record-section-head"><span className="student-record-section-number">10</span><h2 id="akte-title-exams">Prüfungen</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><div className="exam-grid"><ExamCard onResult={updateExamResult} saving={saving} services={services} title="Theorieprüfung" items={theoryTests} onNew={() => newEvent({ kind: "pruefung_theorie", durationMinutes: "0" })} /><ExamCard onResult={updateExamResult} saving={saving} services={services} title="Praktische Prüfung" items={practiceTests} onNew={() => newEvent({ kind: "pruefung_praxis", durationMinutes: "0" })} /></div></div></section>
<div className="record-phase-divider is-extra" id="phase-dokumente"><strong>Dokumente</strong></div>
<section id="akte-documents" className="student-record-section student-record-documents" aria-labelledby="akte-title-documents"><header className="student-record-section-head"><span className="student-record-section-number">11</span><h2 id="akte-title-documents">Drucken</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><PrintDocuments student={student} services={services} events={events} funnelActive={printFunnelActive} closeFunnel={() => setPrintFunnelActive(false)} /></div></section>
<section id="akte-history" className="student-record-section student-record-history" aria-labelledby="akte-title-history"><header className="student-record-section-head"><span className="student-record-section-number">12</span><h2 id="akte-title-history">Ausbildungsverlauf</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><div className="training-toolbar"><p>Alle Ausbildungseinträge in zeitlicher Reihenfolge.</p><button className="secondary-button" onClick={() => newEvent({ kind: "notiz", durationMinutes: "0" })}>Notiz erfassen</button></div><EventTable events={events} onDelete={removeEvent}/></div></section>
<section id="akte-timeline" className="student-record-section student-record-timeline" aria-labelledby="akte-title-timeline"><header className="student-record-section-head"><span className="student-record-section-number">13</span><h2 id="akte-title-timeline">Chronologie</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><p className="record-note">Alles, was bei diesem Fahrschüler passiert ist – Ausbildung, Leistungen, Rechnungen, Zahlungen, E-Mails, Briefe, Mahnungen und Ratenzahlung – mit Datum und Uhrzeit. Bei E-Mails und Briefen zeigt „Nachweis anzeigen“ den Wortlaut, den Empfänger und die Versanddaten.</p><StudentTimeline studentId={student.id} /></div></section>
<section id="akte-transition" className="student-record-section student-record-transition" aria-labelledby="akte-title-transition"><header className="student-record-section-head"><span className="student-record-section-number">14</span><h2 id="akte-title-transition">Altbestand</h2><a href="#akte-overview" className="student-record-back">Nach oben ↑</a></header><div className="student-tab-content"><LegacyTransitionPanel showHistory={false} studentId={id} onSaved={()=>void reload()}/><LegacyHistory studentId={id} expanded/></div></section>
</div></div>
    <EventSheet draft={draft} setDraft={setDraft} saving={saving} onSave={saveEvent} staff={staff.filter((p) => p.status === "aktiv")} vehicles={vehicles} licenseClass={student.licenseClass} classes={studentClasses(student)} />
    <TuevFeeBookingSheet open={tuevBookingOpen} close={() => setTuevBookingOpen(false)} studentId={student.id} defaultClass={student.licenseClass} afterSave={async () => { setTuevBookingOpen(false); setMessage("TÜV-Gebühr wurde als offene Leistung gebucht."); await reload(); }} />
  </main>;
}

function ContactView({ student }: { student: Student }) {
  const [phoneOpen, setPhoneOpen] = useState(false);
  const data = student.data ?? {};
  const street = `${String(data.street || "")} ${String(data.houseNo || "")}`.trim();
  const place = `${String(data.postalCode || "")} ${String(data.city || "")}`.trim();
  const address = [street, place].filter(Boolean).join(", ");
  const phone = student.phone.trim();
  const whatsappNumber = phone.replace(/\D/g, "").replace(/^00/, "").replace(/^0/, "49");
  const mapsUrl = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : "";
  return <div className="student-contact-view">
    <section className="detail-card student-contact-card">
      <div className="student-contact-card-head"><div className="contact-icon"><Phone size={22} /></div><div><span>Telefon</span><strong>{phone || "Nicht hinterlegt"}</strong></div></div>
      {phone && <button className="student-contact-main-action" onClick={() => setPhoneOpen(true)}><Phone size={19} /><span>Kontakt</span></button>}
    </section>
    <section className="detail-card student-contact-card">
      <div className="student-contact-card-head"><div className="contact-icon"><Mail size={22} /></div><div><span>E-Mail</span><strong>{student.email || "Nicht hinterlegt"}</strong></div></div>
      {student.email && <a className="student-contact-main-action" href={`mailto:${student.email}`}><Mail size={19} /><span>E-Mail</span></a>}
    </section>
    <section className="detail-card student-contact-card student-contact-address">
      <div className="student-contact-card-head"><div className="contact-icon"><MapPin size={22} /></div><div><span>Adresse</span><strong>{address || "Nicht hinterlegt"}</strong>{address && <small>{student.branch}</small>}</div></div>
      {mapsUrl && <a className="student-contact-main-action" href={mapsUrl} target="_blank" rel="noreferrer"><Navigation size={19} /><span>Route</span></a>}
    </section>
    <Sheet open={phoneOpen} onOpenChange={setPhoneOpen}><SheetContent className="student-phone-sheet"><SheetHeader><SheetTitle>{student.firstName} {student.lastName} kontaktieren</SheetTitle><SheetDescription>{phone}</SheetDescription></SheetHeader><div className="student-phone-actions"><a href={`tel:${phone}`}><span className="phone-action-icon call"><Phone size={23} /></span><strong>Anrufen</strong><small>Telefon-App öffnen</small></a><a href={`sms:${phone}`}><span className="phone-action-icon sms"><MessageCircle size={23} /></span><strong>SMS senden</strong><small>Nachricht schreiben</small></a><a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer"><span className="phone-action-icon whatsapp"><MessageCircle size={23} /></span><strong>WhatsApp</strong><small>Chat öffnen</small></a></div></SheetContent></Sheet>
  </div>;
}

function PrintDocuments({ student, services, events, funnelActive, closeFunnel }: { student: Student; services: ServiceEntry[]; events: EventItem[]; funnelActive: boolean; closeFunnel: () => void }) {
  const [preparingForm, setPreparingForm] = useState<string | null>(null); const [formMessage, setFormMessage] = useState("");
  const [documentOrder, setDocumentOrder] = useState<string[]>([]); const [draggingDocument, setDraggingDocument] = useState<string | null>(null); const [pickedDocument, setPickedDocument] = useState(""); const [orderMessage, setOrderMessage] = useState("");
  const [outputVisibility, setOutputVisibility] = useState<Record<string, boolean>>({});
  useEffect(() => { let active = true; fetch("/api/settings", { cache: "no-store" }).then((response) => response.json() as Promise<{ documentOrder?: string[]; outputVisibility?: Record<string, boolean> }>).then((result) => { if (!active) return; setOutputVisibility(result.outputVisibility || {}); if (result.documentOrder?.length) { setDocumentOrder(result.documentOrder); window.localStorage.setItem("ftg-document-order:v1", JSON.stringify(result.documentOrder)); return; } try { const saved = JSON.parse(window.localStorage.getItem("ftg-document-order:v1") || "[]"); if (Array.isArray(saved)) setDocumentOrder(saved.filter((item): item is string => typeof item === "string")); } catch { setDocumentOrder([]); } }).catch(() => { try { const saved = JSON.parse(window.localStorage.getItem("ftg-document-order:v1") || "[]"); if (Array.isArray(saved)) setDocumentOrder(saved.filter((item): item is string => typeof item === "string")); } catch { setDocumentOrder([]); } }); return () => { active = false; }; }, []);
  const data = student.data ?? {}; const missingFields = missingApplicationFields(student); const missingApplication = missingFields.length;
  const authorityId = detectDriverAuthority(data.postalCode, data.city); const authority = driverAuthorities[authorityId];
  const practicalPassed = events.some((event) => event.kind === "pruefung_praxis" && event.result === "bestanden"); const signed = Boolean(data.trainingRecordSignedAt);
  const formDate = (value?: string) => value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("de-DE") : "";
  const studentAddress = [`${data.street || ""} ${data.houseNo || ""}`.trim(), `${data.postalCode || ""} ${data.city || ""}`.trim()].filter(Boolean).join(", ");
  type View = { url: string; title: string; kind: "pdf" | "html" | "mappe"; type?: string; types?: string[]; filename?: string; intake?: boolean };
  const [view, setView] = useState<View | null>(null);
  const [flow, setFlow] = useState<{ types: string[]; index: number; intake: boolean } | null>(null);
  const [printed, setPrinted] = useState<string[]>([]);
  const [mappeBusy, setMappeBusy] = useState(""); const [mappeProgress, setMappeProgress] = useState(0); const [frameLoading, setFrameLoading] = useState(false);
  useEffect(() => { setFrameLoading(Boolean(view)); }, [view?.url]); // eslint-disable-line react-hooks/exhaustive-deps
  const [multi, setMulti] = useState<string[]>([]);
  const captureRef = useRef<Uint8Array[] | null>(null);
  const pendingType = useRef<{ type: string; title: string } | null>(null);
  const pdfFrame = useRef<HTMLIFrameElement>(null);
  // Zeigt das ausgefüllte PDF direkt in der App: Felder bleiben bearbeitbar, Drucken ohne Programmwechsel.
  function releaseUrl(current: View | null) { if (current?.url.startsWith("blob:")) URL.revokeObjectURL(current.url); }
  function downloadPdf(bytes: Uint8Array, filename: string) {
    if (captureRef.current) { captureRef.current.push(new Uint8Array(bytes)); return; }
    const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" }); const url = URL.createObjectURL(blob); const pending = pendingType.current;
    setView((current) => { releaseUrl(current); return { url, filename, kind: "pdf", title: pending?.title ?? filename.replace(/\.pdf$/i, "").replaceAll("-", " "), type: pending?.type }; });
  }
  function closePdfView() { setView((current) => { releaseUrl(current); return null; }); setFlow(null); setFormMessage(""); }
  async function loadPdfTemplate(path: string) { const response = await fetch(path); if (!response.ok) throw new Error("Vorlage fehlt"); return response.arrayBuffer(); }
  async function fillPdfForm(path: string, values: Record<string, string>, filename: string, checks: string[] = []) {
    const { PDFDocument } = await import("pdf-lib"); const pdf = await PDFDocument.load(await loadPdfTemplate(path)); const form = pdf.getForm();
    form.getFields().forEach((field) => { try { if ("setFontSize" in field) (field as unknown as { setFontSize: (size: number) => void }).setFontSize(10); } catch { /* Feld ohne Schriftgröße */ } }); Object.entries(values).forEach(([name, value]) => form.getTextField(name).setText(value)); checks.forEach((name) => form.getCheckBox(name).check()); form.updateFieldAppearances(); downloadPdf(await pdf.save(), filename);
  }
  async function prepareForm(key: string, task: () => Promise<void>, success: string) {
    setPreparingForm(key); setFormMessage("");
    try { await task(); void success; return true; } catch { setFormMessage("Die Originalvorlage konnte nicht vorausgefüllt werden. Bitte erneut versuchen."); return false; }
    finally { setPreparingForm(null); }
  }
  // Prüft über Gemeindeverzeichnis bzw. OpenStreetMap, ob der Geburtsort eine Stadt/Gemeinde in Deutschland ist (nur der Ortsname wird gesendet).
  async function birthPlaceInGermany(place: string) {
    const name = place.trim(); if (!name) return false;
    const cacheKey = `ftg-birthplace-de:${name.toLocaleLowerCase("de-DE")}`;
    try { const cached = window.sessionStorage.getItem(cacheKey); if (cached) return cached === "1"; } catch { /* ohne Zwischenspeicher */ }
    // 1. Amtliches Gemeindeverzeichnis (alle Städte/Gemeinden in Deutschland, liegt in der App)
    try {
      const norm = (v: string) => v.toLocaleLowerCase("de-DE").replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue").replaceAll("ß", "ss").replace(/\s+/g, " ").trim();
      const list = new Set(await (await fetch("/gemeinden-de.json")).json() as string[]);
      const full = norm(name.split(",")[0]); const base = full.split(/\s*\(|\//)[0].trim();
      if (list.has(full) || list.has(base)) { try { window.sessionStorage.setItem(cacheKey, "1"); } catch { /* ohne Zwischenspeicher */ } return true; }
    } catch { /* Liste nicht verfügbar */ }
    // 2. Ortsteile (z. B. Darme) über OpenStreetMap prüfen
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=de&featureType=settlement&accept-language=de&q=${encodeURIComponent(name)}`, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) return false; const result = await response.json() as unknown[]; const found = Array.isArray(result) && result.length > 0;
      try { window.sessionStorage.setItem(cacheKey, found ? "1" : "0"); } catch { /* ohne Zwischenspeicher */ }
      return found;
    } catch { return false; }
  }
  async function downloadApplication() {
    return prepareForm("fahrerlaubnisantrag", async () => {
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib"); const pdf = await PDFDocument.load(await loadPdfTemplate("/forms/fahrerlaubnisantrag-landkreis-emsland-2019.pdf")); const font = await pdf.embedFont(StandardFonts.Helvetica); const [page1, page2] = pdf.getPages(); const white = rgb(1, 1, 1); const black = rgb(0, 0, 0);
      const clear = (page: typeof page1, x: number, y: number, width: number, height = 13) => page.drawRectangle({ x, y, width, height, color: white });

      const form = pdf.getForm(); const scale = 120 / 72;
      const rectFromPixels = (x: number, y: number, width: number, height: number) => ({ x: x / scale, y: 842 - (y + height) / scale, width: width / scale, height: height / scale });
      const addText = (name: string, page: typeof page1, x: number, y: number, width: number, height: number, value = "", fontSize = 8, multiline = false) => {
        const field = form.createTextField(name); if (multiline) field.enableMultiline(); field.addToPage(page, { ...rectFromPixels(x, y, width, height), font, backgroundColor: undefined, borderColor: undefined, borderWidth: 0, textColor: black }); field.setFontSize(fontSize); if (value) field.setText(value);
      };
      const bornInGermany = await birthPlaceInGermany(String(data.birthPlace || ""));
      const selected = new Set<string>(); selected.add(hasExistingLicense(data.existingLicense) ? "application_extension" : "application_first_issue"); if (hasExistingLicense(data.existingLicense)) selected.add("has_license");
      selected.add("exam_lingen"); /* Prüfort ist beim Fahrschulteam immer Lingen */
      if (bornInGermany) selected.add("residence_since_birth"); /* Geburtsort in Deutschland → Wohnsitz seit Geburt */
      selected.add("eu_license_none"); /* EU-Antrag standardmäßig „keine“ */
      { const languageBoxes: Record<string, string> = { englisch: "language_english", "französisch": "language_french", italienisch: "language_italian", polnisch: "language_polish", russisch: "language_russian", "türkisch": "language_turkish", griechisch: "language_greek", "rumänisch": "language_romanian", kroatisch: "language_croatian", spanisch: "language_spanish", portugiesisch: "language_portuguese", hocharabisch: "language_arabic", arabisch: "language_arabic" }; const box = languageBoxes[String(data.examLanguage || "").trim().toLocaleLowerCase("de-DE")]; if (box) selected.add(box); }
      if (/automatik/i.test(String(data.transmission || ""))) selected.add("exam_automatic");
      if (Array.isArray(data.startCharges) && (data.startCharges as { description?: string; selected?: boolean }[]).some((c) => c.selected !== false && /zusendung\s+f(ü|ue)hrerschein|direktversand/i.test(String(c.description || "")))) selected.add("delivery_direct");
      const requested = new Set(studentClasses(student).map((item) => item.toUpperCase()));
      requested.forEach((item) => { selected.add(`class_${item}`); if (/^B(?:78|96|197|F17)$/.test(item)) selected.add("class_B"); });
      const key = String(data.keyNumber || "").toUpperCase();
      if (requested.has("B96") || key.includes("96")) selected.add("application_code_b96_b");
      if (requested.has("B197") || key.includes("197")) selected.add("application_code_b197");
      if (data.bf17Companion1 || data.guardianName) { selected.add("attachment_bf17_guardian"); selected.add("attachment_bf17_companion"); }
      const addCheck = (name: string, page: typeof page1, x: number, y: number, width = 17, height = 17) => { const field = form.createCheckBox(name); field.addToPage(page, { ...rectFromPixels(x, y, width, height), borderColor: black, borderWidth: 0.7 }); if (selected.has(name)) field.check(); };

      addText("doctor_title", page1, 808, 183, 150, 18);
      addText("family_name", page1, 582, 222, 376, 19, student.lastName, 9);
      addText("given_names", page1, 582, 259, 376, 19, student.firstName, 9);
      addText("birth_name", page1, 582, 332, 376, 20);
      addText("former_names", page1, 582, 367, 376, 20);
      addText("birth_date", page1, 582, 404, 168, 18, formDate(student.birthDate), 9);
      addText("birth_place", page1, 760, 404, 198, 18, String(data.birthPlace || ""), 9);
      addText("street_house_no", page1, 582, 439, 376, 18, `${data.street || ""} ${data.houseNo || ""}`.trim(), 9);
      addText("postal_code_city", page1, 582, 474, 376, 18, `${data.postalCode || ""} ${data.city || ""}`.trim(), 9);
      addText("nationality", page1, 582, 521, 190, 18, String(data.nationality || ""), 8);
      addText("residence_since", page1, 864, 533, 92, 18);
      addText("driving_school_name", page1, 123, 470, 255, 26, "Fahrschulteam Thorsten Gels", 8);
      addText("driving_school_number", page1, 385, 470, 170, 26);
      addText("other_exam_location", page1, 226, 550, 330, 18);
      addText("identity_document_number", page1, 837, 632, 120, 18);
      addText("phone_daytime", page1, 582, 670, 376, 18, student.phone || "", 9);

      const page1Checks: Array<[string, number, number, number?, number?]> = [
        ["application_first_issue",122,177],["application_extension",246,177],["application_replacement",352,177],["gender_male",553,182],["gender_female",640,185,12,13],["gender_diverse",718,185,12,13],["application_renewal",125,210],["application_code_b96_b",254,210],["application_code_b197",423,210],["application_conversion",125,247],
        ["class_AM",125,300],["class_A1",190,300],["class_A2",272,300],["class_A",367,300],["class_B",125,334],["class_BE",190,334],["class_B96",272,334],["class_L",367,334],["class_T",455,334],["class_C",125,369],["class_CE",190,369],["class_CE79",272,369],["class_C1",367,369],["class_C1E",455,369],["class_D",125,404],["class_DE",190,404],["class_DE79",272,404],["class_D1",367,404],["class_D1E",455,404],
        ["exam_lingen",206,526,12,12],["exam_meppen",272,526,12,12],["exam_papenburg",347,526,12,12],["residence_since_birth",784,530],["residence_since_date",852,533,12,12],["exam_other",206,556,12,12],
        ["identity_card",585,596],["passport",585,615],["other_identity_document",585,634],["exam_hearing_impaired",125,603],["exam_audio",125,622],["exam_automatic",125,641],["language_other",125,674],
        ["language_english",125,694],["language_french",264,694],["language_italian",430,694],["language_polish",569,694],["language_russian",707,694],["language_turkish",846,694],["language_greek",125,714],["language_romanian",264,714],["language_croatian",430,714],["language_spanish",569,714],["language_portuguese",707,714],["language_arabic",846,714],
        ["attachment_identity",122,770],["attachment_eyesight",423,800],["attachment_service_license",707,800],["attachment_photo",122,804],["attachment_service_certificate",707,820],["attachment_first_aid",423,835],["attachment_health",122,854],["attachment_previous_license",122,873],["attachment_foreign_residence",707,915,12,13],["attachment_bf17_guardian",122,923],["attachment_large_classes_eye",423,931],["attachment_bf17_companion",122,942],["attachment_foreign_license",707,946,12,12],["attachment_large_classes_medical",423,965],["attachment_b96",122,992],["attachment_large_classes_first_aid",423,1015],["attachment_foreign_translation",707,1023,12,12],["attachment_b196",122,1027],["attachment_b197",122,1061],["attachment_large_classes_doctor",423,1080],["delivery_direct",122,1223],["delivery_pickup",122,1293],
      ]; page1Checks.forEach(([name, x, y, width, height]) => addCheck(name, page1, x, y, width, height));

      addText("existing_license_classes", page2, 48, 116, 121, 19, hasExistingLicense(data.existingLicense) ? String(data.existingLicense) : ""); addText("existing_license_issue_date", page2, 171, 116, 104, 19, hasExistingLicense(data.existingLicense) && data.licenseIssued ? formDate(String(data.licenseIssued)) : "", 8); addText("existing_license_issuer", page2, 278, 116, 316, 19); addText("existing_license_list_no", page2, 598, 116, 150, 19); addText("existing_license_print_no", page2, 751, 116, 211, 19);
      addText("eu_license_classes", page2, 48, 213, 121, 18); addText("eu_license_authority", page2, 171, 213, 381, 18); addText("eu_license_country", page2, 555, 213, 407, 18);
      clear(page2, 31, 538, 220, 17); addText("applicant_place_date", page2, 53, 482, 365, 35, `${data.city || "Lingen"}, den ${new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" })}`, 9); addText("applicant_signature", page2, 425, 482, 535, 35);
      addText("fee_amount", page2, 425, 658, 145, 18); addText("fee_date_signature", page2, 510, 684, 260, 18);
      const page2Checks: Array<[string, number, number, number?, number?]> = [["has_license",131,59,12,12],["had_license",255,59,13,12],["eu_license_none",147,165,12,12],["eu_license_yes",235,165,12,12],["first_aid_returned",56,607],["previous_license_invalidated",56,636]]; page2Checks.forEach(([name, x, y, width, height]) => addCheck(name, page2, x, y, width, height));
      form.updateFieldAppearances(font);
      downloadPdf(await pdf.save(), `Fahrerlaubnisantrag-${student.lastName}-${student.firstName}.pdf`);
    }, `Fahrerlaubnisantrag wurde vorausgefüllt. Alle Textfelder und Auswahlkästchen können im PDF weiter bearbeitet werden.${missingApplication ? ` ${missingApplication} Stammdaten bleiben noch offen.` : ""}`);
  }
  async function downloadAuthorityApplication(authority: "stadt-os" | "lk-os" | "steinfurt" | "grafschaft", title: string) {
    return prepareForm(`fahrerlaubnisantrag-${authority}`, async () => {
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const templates: Record<string, string> = {
        grafschaft: "/forms/fahrerlaubnisantrag-grafschaft-bentheim.pdf",
        "stadt-os": "/forms/fahrerlaubnisantrag-stadt-osnabrueck.pdf",
        "lk-os": "/forms/fahrerlaubnisantrag-landkreis-osnabrueck.pdf",
      };
      if (authority === "steinfurt") throw new Error("Vorlage nicht geprüft");
      const pdf = await PDFDocument.load(await loadPdfTemplate(templates[authority]));
      const form = pdf.getForm(); const font = await pdf.embedFont(StandardFonts.Helvetica);
      const page = pdf.getPages()[0]; const { width, height } = page.getSize();
      const pxWidth = authority === "grafschaft" ? 707 : 708;
      const rect = (x: number, top: number, w: number, h: number) => ({ x: x * width / pxWidth, y: height - (top + h) * height / 1000, width: w * width / pxWidth, height: h * height / 1000 });
      const add = (name: string, x: number, top: number, w: number, value: string, h = 17, size = 8) => {
        const field = form.createTextField(`${authority}_${name}`);
        field.addToPage(page, { ...rect(x, top, w, h), font, borderWidth: 0, textColor: rgb(0, 0, 0) });
        field.setFontSize(size); if (value) field.setText(value);
      };
      const tick = (name: string, x: number, top: number, checked: boolean) => {
        const field = form.createCheckBox(`${authority}_${name}`);
        field.addToPage(page, { ...rect(x, top, 10, 10), borderWidth: 0 });
        if (checked) field.check();
      };
      const requested = new Set(studentClasses(student).map((item) => item.toUpperCase()));
      const key = String(data.keyNumber || "").toUpperCase();
      const hasKey = (n: string) => requested.has(`B${n}`) || key.includes(n);
      const classes = new Set(requested);
      if (["78", "96", "197", "F17"].some(hasKey)) classes.add("B");
      const applicationType = String(data.applicationType || data.applicationKind || "").toLowerCase();
      const isConversion = applicationType.includes("umschreib");
      const isNew = applicationType.includes("neuerteilung");
      const isExtension = !isConversion && !isNew && hasExistingLicense(data.existingLicense);
      const first = !isConversion && !isNew && !isExtension;
      const street = `${data.street || ""} ${data.houseNo || ""}`.trim();
      const place = `${data.postalCode || ""} ${data.city || ""}`.trim();
      const checks = (positions: Array<[string, number, number]>) => positions.forEach(([c, x, y]) => tick(`class_${c}`, x, y, classes.has(c)));
      if (authority === "grafschaft") {
        add("last", 426, 174, 243, student.lastName); add("first", 426, 210, 243, student.firstName);
        add("birthname", 426, 245, 243, String(data.birthName || ""));
        add("birthdate", 426, 278, 101, formDate(student.birthDate)); add("birthplace", 533, 278, 135, String(data.birthPlace || ""));
        add("street", 426, 312, 243, street); add("city", 426, 345, 243, place);
        add("email", 426, 408, 243, student.email || "", 17, 7);
        add("phone", 426, 504, 243, student.phone || "", 17, 7);
        tick("firstissue", 81, 133, first); tick("extension", 189, 133, isExtension); tick("conversion", 309, 133, isConversion);
        tick("newissue", 189, 156, isNew);
        checks([["AM",81,208],["A1",135,208],["C1",189,208],["C1E",237,208],["A2",81,245],["A",135,245],["C",189,245],["CE",237,245],["L",81,278],["T",135,278],["D1",189,278],["D1E",237,278],["B",81,312],["BE",135,312],["D",189,312],["DE",237,312]]);
        tick("bf17", 81, 346, requested.has("BF17") || Boolean(data.bf17Companion1));
        tick("b78", 309, 245, hasKey("78") || String(data.transmission || "").toLowerCase() === "automatik");
        tick("b96", 309, 278, hasKey("96")); tick("b196", 309, 312, hasKey("196")); tick("b197", 309, 346, hasKey("197"));
        if (String(data.nationality || "").toLowerCase().startsWith("deutsch")) tick("german", 427, 373, true);
      } else if (authority === "stadt-os") {
        add("last", 359, 131, 287, student.lastName); add("first", 359, 161, 287, student.firstName);
        add("birthname", 359, 188, 287, String(data.birthName || ""));
        add("birthdate", 359, 217, 79, formDate(student.birthDate)); add("birthplace", 444, 217, 200, String(data.birthPlace || ""));
        add("street", 359, 245, 287, street); add("city", 359, 272, 287, place);
        add("nationality", 447, 299, 195, String(data.nationality || ""));
        add("phone", 360, 388, 282, student.phone || ""); add("email", 360, 411, 282, student.email || "");
        tick("firstissue", 73, 99, first); tick("extension", 73, 134, isExtension);
        tick("newissue", 73, 163, isNew); tick("conversion", 73, 193, isConversion);
        tick("bf17", 216, 99, requested.has("BF17") || Boolean(data.bf17Companion1));
        tick("b96", 233, 138, hasKey("96")); tick("b196", 259, 138, hasKey("196")); tick("b197", 290, 138, hasKey("197"));
        checks([["A",70,285],["A2",140,285],["A1",224,285],["AM",300,285],["B",70,312],["BE",140,312],["L",224,312],["T",300,312],["C1",70,340],["C1E",140,340],["C",224,340],["CE",300,340],["D1",70,370],["D1E",140,370],["D",224,370],["DE",300,370]]);
      } else {
        add("last", 289, 280, 380, student.lastName); add("first", 289, 302, 380, student.firstName);
        add("birthname", 289, 324, 380, String(data.birthName || "")); add("birthplace", 289, 346, 380, String(data.birthPlace || ""));
        add("birthdate", 289, 368, 380, formDate(student.birthDate)); add("address", 289, 396, 380, [street, place].filter(Boolean).join(", "), 27);
        add("phone", 289, 436, 380, student.phone || ""); add("email", 289, 458, 380, student.email || "");
        add("nationality", 289, 501, 380, String(data.nationality || ""));
        tick("firstissue", 69, 95, first); tick("extension", 208, 95, isExtension);
        tick("newissue", 343, 95, isNew); tick("conversion", 69, 115, isConversion);
        checks([["A",43,158],["A80",127,158],["A2",212,158],["A1",295,158],["AM",380,158],["L",464,158],["T",548,158],["B",43,190],["BE",127,190],["C",212,222],["CE",127,222],["C1",212,222],["C1E",295,222],["D",380,222],["DE",464,222],["D1",548,222],["D1E",632,222]]);
        tick("b96", 212, 190, hasKey("96")); tick("b196", 295, 190, hasKey("196"));
        tick("b197", 380, 190, hasKey("197")); tick("b78", 464, 190, hasKey("78") || String(data.transmission || "").toLowerCase() === "automatik");
      }
      form.updateFieldAppearances(font);
      downloadPdf(await pdf.save(), `Fahrerlaubnisantrag-${title.replace(/\s+/g, "-")}-${student.lastName}.pdf`);
    }, `${title} wurde in der Behördenvorlage vorausgefüllt. Bitte Angaben und Markierungen vor der Unterschrift prüfen.`);
  }
  async function downloadBf17One() {
    return prepareForm("bf17-anlage-1", () => fillPdfForm("/forms/bf17-anlage-1-landkreis-emsland.pdf", {
      text01: `${student.lastName}, ${student.firstName}`, text02: formDate(student.birthDate), text03: String(data.birthPlace || ""), text04: studentAddress, text05: student.phone || "", text06: student.email || "", text07: String(data.bf17Companion1 || ""), text08: String(data.bf17Companion2 || ""), text09: String(data.bf17Companion3 || ""), text10: String(data.guardianName || ""), text11: String(data.guardianName2 || ""),
    }, `BF17-Anlage-1-${student.lastName}-${student.firstName}.pdf`), "BF17 Anlage 1 wurde vorausgefüllt. Fehlende Angaben bleiben im PDF bearbeitbar.");
  }
  async function downloadBf17Two() {
    return prepareForm("bf17-anlage-2", async () => {
      const { bf17CompanionFiles } = await import("@/lib/bf17-companions");
      const files = await bf17CompanionFiles(await loadPdfTemplate("/forms/bf17-anlage-2-landkreis-emsland.pdf"),student);
      if (files.length===1) downloadPdf(files[0].bytes,files[0].name);
      else {
        const {exportZip}=await import("@/lib/export-zip");
        const url=URL.createObjectURL(new Blob([new Uint8Array(exportZip(files))],{type:"application/zip"}));
        const link=document.createElement("a"); link.href=url;link.download=`BF17-Begleitpersonen-${student.lastName}.zip`;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
      }
    }, "BF17 Anlage 2 wurde für jede eingetragene Begleitperson erstellt. Bei mehreren Personen die ZIP-Datei entpacken. Alle PDFs bleiben bearbeitbar.");
  }

  async function downloadBf17Three() {
    return prepareForm("bf17-anlage-3", () => fillPdfForm("/forms/bf17-anlage-3-landkreis-emsland.pdf", { text01: `${student.lastName}, ${student.firstName}`, text02: formDate(student.birthDate), text03: student.licenseClass, text04: `${String(data.city || "Lingen (Ems)")}, ${new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" })}` }, `BF17-Anlage-3-${student.lastName}-${student.firstName}.pdf`), "BF17 Anlage 3 wurde vorausgefüllt. Die gewünschte Versandoption wird vor der Unterschrift direkt im PDF ausgewählt.");
  }
  const documents: Array<{ type: string; title: string; text: string; ready: boolean; href?: string; disabled?: boolean; action?: () => Promise<boolean>; buttonLabel?: string }> = [
    { type: "leistungen", title: "Leistungs- und Zahlungsübersicht", text: `${services.length} Leistungen mit Rechnungen, Zahlungseingängen und offenem Saldo`, ready: true },
    { type: "theorie", title: "Theoretische Unterrichte", text: `${events.filter((event) => ["theorie_grundstoff", "theorie_zusatzstoff"].includes(event.kind)).length} Unterrichtseinträge mit Thema, Einheiten und Dozent`, ready: true },
    { type: "praxis", title: "Praktische Ausbildung", text: `${events.filter((event) => ["b197_schaltung", "b197_test", "uebungsfahrt", "grundfahraufgabe", "ueberland", "autobahn", "dunkelheit", "unterweisung", "pruefungsfahrt", "testfahrt", "perfektionsfahrt"].includes(event.kind)).length} Fahrten mit Art, Dauer, Fahrlehrer und Fahrzeug`, ready: true },
    { type: "ausbildungsnachweis", title: "Ausbildungsnachweis", text: `${events.filter((event) => ["theorie_grundstoff", "theorie_zusatzstoff", "uebungsfahrt", "ueberland", "autobahn", "dunkelheit", "pruefungsfahrt"].includes(event.kind)).length} Ausbildungsleistungen im gesetzlichen Muster`, ready: events.length > 0 },
    ...Object.entries(trainingDocumentTitles).filter(([type])=>documentApplies(type,student)).map(([type,title])=>({type,title,text:"FTG-Druckfassung · Angaben übernehmen, ergänzen und speichern",ready:true,buttonLabel:"Öffnen"})),
    { type: "ausbildungsvertrag", title: "Ausbildungsvertrag mit Preisen und AGB", text: "Vertragsentwurf im FTG-Stil mit AGB und freiwilliger TÜV-Einwilligung", ready: true },
    { type: "preisvereinbarung", title: "Preisänderungsangebot", text: "Separates Angebot mit neuen Fahrstundenpreisen, Stichtag und Unterschriften", ready: true, href: `/preisvereinbarung?studentId=${encodeURIComponent(student.id)}`, buttonLabel: "Angebot öffnen" },
    { type: "kostenuebernahme", title: "Kostenübernahmeerklärung", text: "Kostenträger, Leistungsumfang und Höchstbetrag prüfen und bearbeiten", ready: true },
    { type: "ratenzahlung", title: "Ratenzahlungsvereinbarung", text: "Gespeicherten Ratenplan öffnen oder Aufnahmevereinbarung vorbereiten", ready: true },
    { type: "kooperation-anzeige", title: "Anzeige Fahrschulkooperation", text: "Ausfüllbares PDF für die Anzeige mit Erlaubnissen und Ausbildungsteilen", ready: true, href: "/forms/FTG_Anzeige_Fahrschulkooperation_ausfuellbar.pdf", buttonLabel: "PDF ausfüllen" },
    { type: "kooperation-vertrag", title: "Kooperationsvertrag", text: "Ausfüllbarer Vertrag mit Partner, Leistungen und interner Vergütung", ready: true, href: "/forms/FTG_Kooperationsvertrag_Fahrschulen_ausfuellbar.pdf", buttonLabel: "PDF ausfüllen" },
    { type: "tuev-einwilligung", title: "Einwilligung zum TÜV-Datenabruf", text: "Freiwillige Erklärung mit Schülerdaten, Datenumfang und eigener Unterschrift", ready: true },
    { type: "fahrerlaubnisantrag-emsland", title: "Fahrerlaubnisantrag Landkreis Emsland", text: `Originalvorlage; vorhandene Schülerdaten werden eingetragen${missingApplication ? `, ${missingApplication} Stammdaten fehlen noch` : ""}`, ready: true, action: () => downloadApplication(), buttonLabel: preparingForm === "fahrerlaubnisantrag" ? "Wird erstellt …" : "Öffnen" },
    { type: "fahrerlaubnisantrag-grafschaft", title: "Fahrerlaubnisantrag Grafschaft Bentheim", text: "Originalvorlage der Grafschaft Bentheim; gespeicherte Schülerdaten werden eingetragen", ready: true, action: () => downloadAuthorityApplication("grafschaft", "Grafschaft Bentheim"), buttonLabel: preparingForm === "fahrerlaubnisantrag-grafschaft" ? "Wird erstellt …" : "Öffnen" },
    { type: "fahrerlaubnisantrag-stadt-os", title: "Fahrerlaubnisantrag Stadt Osnabrück", text: "Offizielle Behördenvorlage; gespeicherte Schülerdaten werden eingetragen", ready: true, action: () => downloadAuthorityApplication("stadt-os", "Stadt Osnabrück"), buttonLabel: preparingForm === "fahrerlaubnisantrag-stadt-os" ? "Wird erstellt …" : "Öffnen" },
    { type: "fahrerlaubnisantrag-lk-os", title: "Fahrerlaubnisantrag Landkreis Osnabrück", text: "Offizielle Behördenvorlage, Stand 01.01.2025; gespeicherte Schülerdaten werden eingetragen", ready: true, action: () => downloadAuthorityApplication("lk-os", "Landkreis Osnabrück"), buttonLabel: preparingForm === "fahrerlaubnisantrag-lk-os" ? "Wird erstellt …" : "Öffnen" },
    { type: "fahrerlaubnisantrag-steinfurt", title: "Fahrerlaubnisantrag Kreis Steinfurt", text: "Die Behördenvorlage ist derzeit nicht abrufbar; bitte direkt bei der Führerscheinstelle beziehen", ready: true, href: "https://www.kreis-steinfurt.de/kv_steinfurt/Kreisverwaltung/%C3%84mter/Stra%C3%9Fenverkehrsamt/F%C3%BChrerscheinstelle/Antrag%20Begleitetes%20Fahren%20mit%2017,%20Erweiterung,%20Verl%C3%A4ngerung.pdf", buttonLabel: "Behördenvorlage öffnen" },
    { type: "bf17-anlage-1", title: "BF17 · Anlage 1", text: "Antrag, Zustimmung, gesetzliche Vertretung und Begleitpersonen", ready: true, action: () => downloadBf17One(), buttonLabel: preparingForm === "bf17-anlage-1" ? "Wird erstellt …" : "Öffnen" },
    { type: "bf17-anlage-2", title: "BF17 · Anlage 2", text: "Eine eigene vorausgefüllte Anlage je eingetragener Begleitperson", ready: true, action: () => downloadBf17Two(), buttonLabel: preparingForm === "bf17-anlage-2" ? "Wird erstellt …" : "Öffnen" },
    { type: "bf17-anlage-3", title: "BF17 · Anlage 3", text: "Antragsteller, Geburtsdatum, Fahrerlaubnisklasse und Ort", ready: true, action: () => downloadBf17Three(), buttonLabel: preparingForm === "bf17-anlage-3" ? "Wird erstellt …" : "Öffnen" },
    { type: "bf17-info", title: "BF17 · Informationsblatt Direktversand", text: "Unverändertes Informationsblatt aus der bisherigen Software", ready: true, href: "/forms/bf17-informationsblatt-direktversand-landkreis-emsland.pdf", buttonLabel: "Original öffnen" },
    { type: "entschuldigung", title: "Bescheinigung für Arbeitgeber / Schule", text: "Theorie- oder Praxisprüfung ankreuzen und Zeitraum eintragen", ready: true },
  ];
  const visibleDocuments = documents.filter((item) => outputVisibility[item.type] !== false);
  const order = [...documentOrder, ...visibleDocuments.map((item) => item.type).filter((type) => !documentOrder.includes(type))];
  const sortedDocuments = order.map((type) => visibleDocuments.find((item) => item.type === type)).filter((item): item is (typeof documents)[number] => Boolean(item));
  function moveDocument(source: string, target: string) { if (source === target) return; const current = [...order]; const from = current.indexOf(source); const to = current.indexOf(target); if (from < 0 || to < 0) return; current.splice(from, 1); current.splice(to, 0, source); setDocumentOrder(current); window.localStorage.setItem("ftg-document-order:v1", JSON.stringify(current)); setOrderMessage("Wird gespeichert …"); void fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ documentOrder: current }) }).then((response) => { if (!response.ok) throw new Error(); setOrderMessage("Reihenfolge gespeichert"); window.setTimeout(() => setOrderMessage(""), 1800); }).catch(() => setOrderMessage("Speichern nicht möglich – bitte erneut verschieben.")); }
  function pointerMove(event: React.PointerEvent<HTMLButtonElement>) { if (!draggingDocument) return; const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-document-type]")?.dataset.documentType; if (target) moveDocument(draggingDocument, target); }
  function finishDrag(event: React.PointerEvent<HTMLButtonElement>) { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); setDraggingDocument(null); }
  type Doc = (typeof documents)[number];
  const isExternal = (doc: Doc) => Boolean(doc.href && /^https?:/i.test(doc.href) && !doc.href.startsWith(window.location.origin));
  async function openDoc(doc: Doc) {
    setFormMessage("");
    if (doc.action) { pendingType.current = { type: doc.type, title: doc.title }; try { await doc.action(); } finally { pendingType.current = null; } return; }
    if (isExternal(doc)) { window.open(doc.href, "_blank", "noopener"); return; }
    const url = doc.href ?? `/fahrschueler/${student.id}/dokumente/${doc.type}?embed=1`;
    setView((current) => { releaseUrl(current); return { url, title: doc.title, kind: /\.pdf($|\?)/i.test(url) ? "pdf" : "html", type: doc.type }; });
  }
  function startFlow(types: string[], index = 0, intake = false) { const list = types.filter((type) => documents.some((d) => d.type === type)); if (!list.length) return; const i = Math.min(Math.max(index, 0), list.length - 1); setFlow({ types: list, index: i, intake }); const doc = documents.find((d) => d.type === list[i]); if (doc) void openDoc(doc); }
  function step(delta: number) { if (!flow) return; const index = flow.index + delta; const type = flow.types[index]; const doc = documents.find((d) => d.type === type); if (!doc) return; setFlow({ ...flow, index }); void openDoc(doc); }
  function markPrinted(types: string[], intake: boolean) {
    setPrinted((current) => [...current, ...types.filter((t) => !current.includes(t))]);
    if (!intake) return;
    void Promise.all(types.map((type) => fetch(`/api/students/${student.id}/intake`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "done", type, done: true }) }).catch(() => null))).then(() => window.dispatchEvent(new Event("ftg-intake-refresh")));
  }
  function printView() {
    if (!view) return; const intake = Boolean(flow?.intake || view.intake);
    if (view.kind !== "pdf") { try { const doc = pdfFrame.current?.contentDocument; const open = doc ? Array.from(doc.querySelectorAll<HTMLElement>(".contract-preparation form, .training-form-editor, .intake-agreement-controls")).find((el) => el.offsetParent !== null && !(el.classList.contains("intake-agreement-controls") && !el.closest(".print-mappe-doc,.print-sheet-wrap")?.querySelector(".intake-draft"))) : undefined; if (open) { open.scrollIntoView({ behavior: "smooth", block: "start" }); open.classList.add("print-needs-input"); setFormMessage("Bitte zuerst die markierten Angaben ausfüllen und speichern (z. B. beim Ausbildungsvertrag „Speichern“ klicken). Danach erneut drucken."); return; } } catch { /* fremde Seite */ } }
    try { pdfFrame.current?.contentWindow?.focus(); pdfFrame.current?.contentWindow?.print(); } catch { window.open(view.url, "_blank"); }
    markPrinted(view.kind === "mappe" ? view.types ?? [] : view.type ? [view.type] : [], intake);
  }
  function watchFramePrint() {
    if (!view || view.kind === "pdf") return; const types = view.kind === "mappe" ? view.types ?? [] : view.type ? [view.type] : []; const intake = Boolean(flow?.intake || view.intake);
    try { pdfFrame.current?.contentWindow?.addEventListener("afterprint", () => markPrinted(types, intake)); } catch { /* fremde Seite */ }
  }
  async function pdfToImages(bytes: Uint8Array) {
    try { const { PDFDocument } = await import("pdf-lib"); const doc = await PDFDocument.load(bytes); try { doc.getForm().flatten(); } catch { /* ohne Formularfelder */ } bytes = await doc.save(); } catch { /* Original verwenden */ }
    const pdfjs = await import("pdfjs-dist"); pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs"; // Kopie aus pdfjs-dist 4.10.38 (Version muss passen)
    const pdf = await pdfjs.getDocument({ data: bytes }).promise; const images: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) { const page = await pdf.getPage(n); const viewport = page.getViewport({ scale: 2.2 }); const canvas = document.createElement("canvas"); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height); const context = canvas.getContext("2d"); if (!context) continue; context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height); await page.render({ canvasContext: context, viewport, annotationMode: pdfjs.AnnotationMode.ENABLE_STORAGE }).promise; images.push(canvas.toDataURL("image/jpeg", 0.92)); }
    return images;
  }
  async function buildMappe(types: string[], intake = false) {
    if (!types.length || mappeBusy) return; setFlow(null); const pages: Record<string, string[]> = {}; const skipped: string[] = []; const list: string[] = [];
    try {
      for (const [i, type] of types.entries()) {
        const doc = documents.find((d) => d.type === type); if (!doc) continue; setMappeBusy(`Druckmappe wird zusammengestellt … ${i + 1} von ${types.length}: ${doc.title}`); setMappeProgress(i / types.length);
        try {
          if (doc.action) { captureRef.current = []; await doc.action(); const captured = captureRef.current ?? []; captureRef.current = null; if (!captured.length) { skipped.push(doc.title); continue; } pages[type] = (await Promise.all(captured.map(pdfToImages))).flat(); }
          else if (doc.href && /\.pdf($|\?)/i.test(doc.href) && !isExternal(doc)) { const response = await fetch(doc.href); if (!response.ok) { skipped.push(doc.title); continue; } pages[type] = await pdfToImages(new Uint8Array(await response.arrayBuffer())); }
          else if (doc.href) { skipped.push(doc.title); continue; }
          list.push(type);
        } catch (error) { console.error("Druckmappe", doc.type, error); captureRef.current = null; skipped.push(doc.title); }
      }
      setMappeProgress(1); (window as unknown as { __ftgMappePdfPages?: Record<string, string[]> }).__ftgMappePdfPages = pages;
      if (!list.length) { setFormMessage("Für die Druckmappe konnte kein Dokument vorbereitet werden."); return; }
      setView((current) => { releaseUrl(current); return { kind: "mappe", url: `/fahrschueler/${student.id}/dokumente/mappe?embed=1&types=${encodeURIComponent(list.join(","))}&t=${Date.now()}`, title: `Druckmappe · ${list.length} Dokument${list.length === 1 ? "" : "e"}`, types: list, intake }; });
      if (skipped.length) setFormMessage(`Nicht in der Druckmappe enthalten (bitte einzeln öffnen): ${skipped.join(", ")}`);
    } finally { captureRef.current = null; setMappeBusy(""); setMappeProgress(0); }
  }
  const docStatus = (document: Doc) => (document.type === authority.documentType ? "Automatisch gewählt" : document.ready ? (document.href ? "Original-PDF" : "Bereit") : document.disabled ? "Gesperrt" : "Vorlage ergänzen");
  const docAction = (document: Doc) => document.disabled ? <button className="secondary-button" disabled><Printer size={16} /> {document.buttonLabel}</button> : <button className="secondary-button" disabled={Boolean(preparingForm) || Boolean(mappeBusy)} onClick={() => { setFlow(null); void openDoc(document); }}><Printer size={16} /> {document.buttonLabel ?? "Öffnen"}</button>;
  return <section className="detail-card print-documents-card">{view && <div className={`pdf-inline-viewer is-${view.kind}`} role="dialog" aria-modal="true" aria-label={view.title}><div className="pdf-inline-bar"><div><strong>{view.title}{view.type && printed.includes(view.type) ? <span className="pdf-inline-printed"><Check size={14} /> gedruckt</span> : null}</strong><span>{view.kind === "mappe" ? "Alle Dokumente untereinander – mit einem Druckbefehl drucken. Bitte warten, bis alle Seiten angezeigt werden." : flow ? `Dokument ${flow.index + 1} von ${flow.types.length}${flow.index < flow.types.length - 1 ? ` · danach: ${documents.find((d) => d.type === flow.types[flow.index + 1])?.title ?? ""}` : " · letztes Dokument"}` : view.kind === "pdf" ? "Felder anklicken und ergänzen · danach drucken" : "Angaben prüfen · danach drucken"}</span></div>{flow && flow.index > 0 && <button className="secondary-button" onClick={() => step(-1)}><ChevronLeft size={16} /> Zurück</button>}<button className="primary-button" onClick={printView}><Printer size={16} /> {view.kind === "mappe" ? "Alle drucken" : "Drucken"}</button>{flow && flow.index < flow.types.length - 1 && <button className="secondary-button pdf-inline-next" onClick={() => step(1)}>Weiter <ChevronRight size={16} /></button>}{flow && flow.index === flow.types.length - 1 && <button className="secondary-button pdf-inline-next" onClick={closePdfView}><Check size={16} /> Fertig</button>}{view.kind === "pdf" && view.url.startsWith("blob:") && <a className="secondary-button" href={view.url} download={view.filename}>Speichern</a>}<button className="secondary-button" onClick={closePdfView}><X size={16} /> Schließen</button></div>{frameLoading && <div className="pdf-inline-loading" role="progressbar" aria-label="Dokument wird geladen"><span /></div>}{formMessage && <div className="pdf-inline-notice" role="alert">{formMessage}<button onClick={() => setFormMessage("")} aria-label="Hinweis schließen">×</button></div>}<iframe key={view.url} ref={pdfFrame} src={view.kind === "pdf" ? view.url + "#toolbar=1&view=FitH" : view.url} title={view.title} onLoad={() => { setFrameLoading(false); watchFramePrint(); }} /></div>}{mappeBusy && <div className="print-mappe-busy" role="status"><div className="print-mappe-busy-text"><Layers size={18} /> {mappeBusy}</div><div className="print-mappe-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(mappeProgress * 100)}><span style={{ width: `${Math.max(4, Math.round(mappeProgress * 100))}%` }} /></div></div>}<IntakeFlow id={student.id} documents={documents} services={services} active={funnelActive} close={closeFunnel} openFlow={(types, index) => startFlow(types, index, true)} printAll={(types) => void buildMappe(types, true)} busy={Boolean(mappeBusy)} />{formMessage && <div className="core-message">{formMessage}<button onClick={() => setFormMessage("")}>×</button></div>}<div className="training-record-workflow"><div><PenLine size={21} /><div><strong>Ausbildungsnachweis elektronisch unterschreiben</strong><span>{signed ? `Unterschrieben am ${new Date(String(data.trainingRecordSignedAt)).toLocaleString("de-DE")}` : practicalPassed ? "Praktische Prüfung bestanden – Unterschrift ist freigegeben" : "Wird nach bestandener praktischer Prüfung freigeschaltet"}</span></div></div><div><a className={`secondary-button ${!practicalPassed && !signed ? "button-disabled" : ""}`} href={practicalPassed || signed ? `/fahrschueler/${student.id}/ausbildungsnachweis/signieren` : undefined} aria-disabled={!practicalPassed && !signed}><PenLine size={16} /> {signed ? "Unterschrift ansehen" : "Jetzt unterschreiben"}</a><a className="secondary-button" href={`/fahrschueler/${student.id}/portal`} target="_blank" rel="noreferrer"><Smartphone size={16} /> Schüler-App</a></div></div>{(() => { const current = sortedDocuments.find((d) => d.type === pickedDocument) ?? sortedDocuments.find((d) => d.type === authority.documentType) ?? sortedDocuments[0]; return current ? <div className="print-doc-picker"><FileText size={22} className="print-doc-picker-icon" /><label className="print-doc-picker-select"><span className="print-doc-picker-label">Dokument auswählen</span><SearchableSelect aria-label="Dokument auswählen" value={current.type} onChange={(e) => setPickedDocument(e.target.value)}>{sortedDocuments.map((d) => <option key={d.type} value={d.type}>{d.title}</option>)}</SearchableSelect><small>{current.text} · <b className={current.ready ? "doc-ready" : "doc-incomplete"}>{docStatus(current)}</b></small></label>{docAction(current)}</div> : null; })()}<details className="print-doc-multi"><summary><Layers size={17} /> Mehrere Dokumente auf einmal drucken</summary><div className="print-doc-multi-list">{sortedDocuments.filter((d) => !d.disabled && !(d.href && /^https?:/i.test(d.href))).map((d) => <label key={d.type}><input type="checkbox" checked={multi.includes(d.type)} onChange={(e) => setMulti((v) => e.target.checked ? [...v, d.type] : v.filter((t) => t !== d.type))} /><span>{d.title}</span></label>)}</div><div className="print-doc-multi-actions"><button className="primary-button" disabled={!multi.length || Boolean(mappeBusy)} onClick={() => void buildMappe(sortedDocuments.map((d) => d.type).filter((t) => multi.includes(t)))}><Printer size={16} /> Druckmappe erstellen ({multi.length})</button><button className="secondary-button" disabled={!multi.length} onClick={() => startFlow(sortedDocuments.map((d) => d.type).filter((t) => multi.includes(t)))}><ChevronRight size={16} /> Nacheinander öffnen</button>{multi.length > 0 && <button className="secondary-button" onClick={() => setMulti([])}>Auswahl leeren</button>}</div></details><details className="print-doc-all"><summary>Alle {sortedDocuments.length} Dokumente als Kacheln anzeigen · Reihenfolge ändern</summary><div className="print-document-grid">{sortedDocuments.map((document) => <article key={document.type} data-document-type={document.type} className={`print-document-tile ${draggingDocument === document.type ? "is-dragging" : ""} ${document.type === authority.documentType ? "is-recommended" : ""}`}><button type="button" className="document-drag-handle" aria-label={`${document.title} verschieben`} title="Verschieben" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setDraggingDocument(document.type); }} onPointerMove={pointerMove} onPointerUp={finishDrag} onPointerCancel={finishDrag} onKeyDown={(event) => { const index = order.indexOf(document.type); if (event.key === "ArrowUp" || event.key === "ArrowLeft") { event.preventDefault(); const target = order[index - 1]; if (target) moveDocument(document.type, target); } if (event.key === "ArrowDown" || event.key === "ArrowRight") { event.preventDefault(); const target = order[index + 1]; if (target) moveDocument(document.type, target); } }}><GripVertical size={20} /></button><div className="print-document-icon"><FileText size={22} /></div><div><h3>{document.title}</h3><p>{document.text}</p><span className={document.ready ? "doc-ready" : "doc-incomplete"}>{docStatus(document)}</span></div>{docAction(document)}</article>)}</div></details></section>;
}

function TuevFeeBookingSheet({ open, close, studentId, defaultClass, afterSave }: { open: boolean; close: () => void; studentId: string; defaultClass: string; afterSave: () => Promise<void> }) {
  const initialClass = tuevClassFeeRows.some((row) => row.licenseClass === defaultClass) ? defaultClass : "B";
  const [licenseClass, setLicenseClass] = useState(initialClass);
  const [feeId, setFeeId] = useState("");
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState("");
  const [taxRate, setTaxRate] = useState("0");
  const [confirmed, setConfirmed] = useState(false);
  const [savingFee, setSavingFee] = useState(false);
  const [error, setError] = useState("");
  const classFees = tuevFeesForClass(licenseClass);
  const fees = [...classFees, ...tuevAdditionalFees];
  const selectedFee = fees.find((fee) => fee.id === feeId);
  useEffect(() => {
    if (!open) return;
    const nextClass = tuevClassFeeRows.some((row) => row.licenseClass === defaultClass) ? defaultClass : "B";
    const firstFee = tuevFeesForClass(nextClass)[0];
    setLicenseClass(nextClass);
    setFeeId(firstFee?.id || tuevAdditionalFees[0]?.id || "");
    setServiceDate(new Date().toISOString().slice(0, 10));
    setReference("");
    setTaxRate("0");
    setConfirmed(false);
    setError("");
  }, [open, defaultClass]);
  function selectClass(value: string) {
    setLicenseClass(value);
    setFeeId(tuevFeesForClass(value)[0]?.id || tuevAdditionalFees[0]?.id || "");
  }
  async function saveFee() {
    if (!selectedFee || !confirmed) return;
    setSavingFee(true); setError("");
    const rate = Number(taxRate);
    const unitPriceCents = rate ? selectedFee.grossAmountCents / (1 + rate / 100) : selectedFee.grossAmountCents;
    const classSuffix = selectedFee.licenseClass === "Allgemein" ? "" : ` · Klasse ${selectedFee.licenseClass}`;
    const response = await fetch(`/api/students/${studentId}/services`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: `tuev_${selectedFee.category}`, description: `TÜV-Gebühr · ${selectedFee.description}${classSuffix}`, serviceDate, quantity: 1, unitPriceCents, taxRate: rate, source: tuevFeeSource, note: [`Gebühr laut ${tuevFeeSource}, Stand ${new Date(`${tuevFeeEffectiveFrom}T12:00:00`).toLocaleDateString("de-DE")}.`, "Von der Fahrschule im Einzelfall übernommen / verauslagt.", reference ? `TÜV-Rechnung / Beleg: ${reference}` : ""].filter(Boolean).join(" ") }) });
    const result = await response.json() as { error?: string };
    setSavingFee(false);
    if (!response.ok) setError(result.error || "TÜV-Gebühr konnte nicht gebucht werden."); else await afterSave();
  }
  return <Sheet open={open} onOpenChange={(value) => { if (!value) close(); }}><SheetContent className="registration-sheet tuev-booking-sheet">
    <SheetHeader className="sheet-title-block"><SheetTitle>TÜV-Gebühr buchen</SheetTitle><SheetDescription>Nur verwenden, wenn die Fahrschule die externe Prüfgebühr tatsächlich übernommen oder verauslagt hat.</SheetDescription></SheetHeader>
    <div className="simple-form">
      <div className="form-grid"><label className="field-label">Fahrerlaubnisklasse<SearchableSelect className="form-control" value={licenseClass} onChange={(event) => selectClass(event.target.value)}>{tuevClassFeeRows.map((row) => <option key={row.licenseClass} value={row.licenseClass}>{row.licenseClass}</option>)}</SearchableSelect></label><Field label="Leistungsdatum" type="date" value={serviceDate} set={setServiceDate} /></div>
      <label className="field-label">TÜV-Position<SearchableSelect className="form-control" value={feeId} onChange={(event) => setFeeId(event.target.value)}><optgroup label={`Klasse ${licenseClass}`}>{classFees.map((fee) => <option key={fee.id} value={fee.id}>{fee.description} · {money(fee.grossAmountCents)}</option>)}</optgroup><optgroup label="Zusätzliche Prüfungen und Gebühren">{tuevAdditionalFees.map((fee) => <option key={fee.id} value={fee.id}>{fee.description} · {money(fee.grossAmountCents)}</option>)}</optgroup></SearchableSelect></label>
      {selectedFee && <div className="tuev-booking-total"><span>Zu buchender Endbetrag</span><strong>{money(selectedFee.grossAmountCents)}</strong><small>{tuevFeeSource} · gültiger Stand der hinterlegten Liste: 31.01.2024</small></div>}
      <Field label="TÜV-Rechnungsnummer / Beleg (optional)" value={reference} set={setReference} />
      <label className="field-label">Steuerliche Behandlung<SearchableSelect className="form-control" value={taxRate} onChange={(event) => setTaxRate(event.target.value)}><option value="0">0 % · durchlaufender Posten</option><option value="19">19 % · steuerpflichtige Weiterberechnung</option></SearchableSelect></label>
      <div className="activity-help"><CircleAlert size={17} /><span>0 % nur wählen, wenn die Gebühr im Namen und für Rechnung des Fahrschülers verauslagt wurde. Lautet die TÜV-Rechnung auf die Fahrschule, bitte die steuerliche Behandlung prüfen.</span></div>
      <label className="tuev-booking-confirm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>Ich bestätige, dass die Fahrschule diese TÜV-Gebühr übernommen oder verauslagt hat. Die Position soll dem Fahrschüler belastet werden.</span></label>
      {error && <div className="core-message core-message-error">{error}</div>}
    </div>
    <div className="sheet-footer"><button className="secondary-button" onClick={close}>Abbrechen</button><button className="primary-button" disabled={savingFee || !selectedFee || !confirmed || !serviceDate} onClick={() => void saveFee()}>{savingFee ? "Wird gebucht …" : "Als offene Leistung buchen"}</button></div>
  </SheetContent></Sheet>;
}

function ServicesView({ actions, studentId, services, cutoff, selected, setSelected, saving, updateService, deleteService, cancelServiceInvoice, createInvoice }: { actions: React.ReactNode; studentId: string; services: ServiceEntry[]; cutoff?:string; selected: string[]; setSelected: (ids: string[]) => void; saving: boolean; updateService: (entry: ServiceEntry, values: { description: string; serviceDate: string; quantity: string; price: string; taxRate: string; reason: string }) => Promise<boolean | undefined>; deleteService: (entry: ServiceEntry) => Promise<void>; cancelServiceInvoice: (entry: ServiceEntry) => Promise<void>; createInvoice: () => Promise<void> }) {
  const legacyServices=services.filter(e=>cutoff&&e.serviceDate<cutoff&&!e.invoiceId); services=services.filter(e=>!legacyServices.includes(e));
  const open = services.filter((entry) => entry.status === "offen"); const invoiced = services.filter((entry) => entry.status === "in_rechnung_gestellt"); const paid = services.filter((entry) => entry.status === "bezahlt");
  const gross = (entries: ServiceEntry[]) => entries.reduce((sum, entry) => sum + Math.round(entry.quantity * entry.unitPriceCents * (1 + entry.taxRate / 100)), 0);
  return <>{legacyServices.length>0&&<p className="record-note">{legacyServices.length} Leistungen vor dem Stichtag gehören zur alten Abrechnung und sind hier ausgeblendet. Sie bleiben in der Historie unten erhalten.</p>}<div className="service-action-bar">{actions}<button className="primary-button" disabled={!selected.length || saving} onClick={() => void createInvoice()}><ReceiptText size={17} /> Rechnung aus Auswahl ({selected.length})</button></div><dl className="service-status-strip">{[{label:'Offen',rows:open},{label:'Abgerechnet',rows:invoiced},{label:'Bezahlt',rows:paid}].map(({label,rows})=><div key={label}><dt>{label} <span>({rows.length})</span></dt><dd>{money(gross(rows))}</dd></div>)}<div className={open.some(e=>e.unitPriceCents<=0)?'needs-price':''}><dt>Preis fehlt</dt><dd>{open.filter(e=>e.unitPriceCents<=0).length}</dd></div></dl><section className="detail-card mt-card"><div className="service-table-head"><span /><span>Leistung</span><span>Datum</span><span>Einzelpreis brutto</span><span>Gesamt brutto</span><span>Status</span></div><div className="service-list">{services.map((entry) => <ServiceRow key={entry.id} entry={entry} checked={selected.includes(entry.id)} disabled={saving} toggle={(checked) => setSelected(checked ? [...selected, entry.id] : selected.filter((id) => id !== entry.id))} updateService={updateService} deleteService={deleteService} cancelServiceInvoice={cancelServiceInvoice} />)}{!services.length && <div className="timeline-empty">Noch keine Leistungen vorhanden.</div>}</div></section>{legacyServices.length>0&&<details className="detail-card record-disclosure"><summary>Leistungen vor dem Umstellungsstichtag ({legacyServices.length})</summary><table className="core-table"><thead><tr><th>Datum</th><th>Leistung</th><th>Alte Abrechnung</th></tr></thead><tbody>{legacyServices.map(e=><tr key={e.id}><td>{e.serviceDate}</td><td>{e.description}</td><td>{money(Math.round(e.quantity*e.unitPriceCents*(1+e.taxRate/100)))}</td></tr>)}</tbody></table></details>}</>;
}

function ServiceRow({ entry, checked, disabled, toggle, updateService, deleteService, cancelServiceInvoice }: { entry: ServiceEntry; checked: boolean; disabled: boolean; toggle: (value: boolean) => void; updateService: (entry: ServiceEntry, values: { description: string; serviceDate: string; quantity: string; price: string; taxRate: string; reason: string }) => Promise<boolean | undefined>; deleteService: (entry: ServiceEntry) => Promise<void>; cancelServiceInvoice: (entry: ServiceEntry) => Promise<void> }) {
  const entryGrossCents = Math.round(entry.unitPriceCents * (1 + entry.taxRate / 100));
  const [price, setPrice] = useState(entry.unitPriceCents ? (entryGrossCents / 100).toFixed(2).replace(".", ",") : ""); const [taxRate, setTaxRate] = useState(String(entry.taxRate)); const [editing, setEditing] = useState(false); const [reason,setReason]=useState(""); const [description, setDescription] = useState(entry.description); const [serviceDate, setServiceDate] = useState(entry.serviceDate); const [quantity, setQuantity] = useState(String(entry.quantity));
  useEffect(() => { setPrice(entry.unitPriceCents ? (Math.round(entry.unitPriceCents * (1 + entry.taxRate / 100)) / 100).toFixed(2).replace(".", ",") : ""); setTaxRate(String(entry.taxRate)); setDescription(entry.description); setServiceDate(entry.serviceDate); setQuantity(String(entry.quantity)); }, [entry]);
  const editable = entry.status === "offen";
  const enteredGrossCents = Math.round(Number(price.replace(",", ".")) * 100);
  const lineTotalCents = editing
    ? Math.round((Number(quantity.replace(",", ".")) || 0) * enteredGrossCents)
    : Math.round(entry.quantity * entryGrossCents);
  return <div className={`service-row ${checked ? "service-row-selected" : ""}`}><label className="service-select"><input type="checkbox" checked={checked} disabled={!editable || entry.unitPriceCents <= 0} onChange={(event) => toggle(event.target.checked)} /><span /></label><div className="service-main">{editing ? <><input className="form-control" aria-label="Leistungsbezeichnung" value={description} onChange={e=>setDescription(e.target.value)}/><div className="service-edit-fields"><label>Datum<input className="form-control" type="date" value={serviceDate} onChange={e=>setServiceDate(e.target.value)}/></label><label>Menge<input className="form-control" type="number" min="0.01" step="any" readOnly={isTimedLesson(entry.kind) && Boolean(entry.durationMinutes)} value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><label>Korrekturgrund<input className="form-control" value={reason} onChange={e=>setReason(e.target.value)} required minLength={3}/></label></div></> : <strong>{descriptionName(entry.description)}</strong>}<span>{isTimedLesson(entry.kind) && entry.durationMinutes ? `${entry.quantity.toLocaleString("de-DE",{maximumFractionDigits:2})} × 45 Min. · ${entry.durationMinutes} Min.` : `${entry.quantity} ×`}</span>{isTimedLesson(entry.kind) && (entry.durationMinutes ?? 0) > 0 && Math.abs(entry.quantity - (entry.durationMinutes ?? 0) / 45) > 0.01 && <span className="service-unit-warning" title="Abgerechnete Einheiten passen nicht zur gefahrenen Dauer">⚠ Abgerechnet {entry.quantity.toLocaleString("de-DE",{maximumFractionDigits:2})} Einheit(en), gefahren {((entry.durationMinutes ?? 0) / 45).toLocaleString("de-DE",{maximumFractionDigits:2})}{editable && <button type="button" className="service-unit-fix" disabled={disabled} onClick={() => { if (confirm(`Leistung „${entry.description}“ auf ${((entry.durationMinutes ?? 0) / 45).toLocaleString("de-DE",{maximumFractionDigits:2})} Einheit(en) laut gefahrener Dauer korrigieren?`)) void updateService(entry, { description: entry.description, serviceDate: entry.serviceDate, quantity: String((entry.durationMinutes ?? 0) / 45), price: (entry.unitPriceCents * (1 + entry.taxRate / 100) / 100).toFixed(2), taxRate: String(entry.taxRate), reason: "Einheiten an gefahrene Dauer angepasst" }); }}>Jetzt korrigieren</button>}</span>}<span>{[entry.instructor, entry.vehicle, entry.vehicle && (entry.endOdometer || entry.startOdometer) ? `${entry.startOdometer}–${entry.endOdometer} km · ${(entry.endOdometer || 0) - (entry.startOdometer || 0)} km gefahren` : ""].filter(Boolean).join(" · ")}</span><span>{entry.source}{(() => { const kindLabel = displayLabel(entry.kind); const base = kindLabel.split(" · ")[0].toLocaleLowerCase("de-DE"); return kindLabel && !descriptionName(entry.description).toLocaleLowerCase("de-DE").includes(base) ? ` · ${kindLabel}` : ""; })()}{entry.note && entry.unitPriceCents <= 0 ? ` · ${entry.note}` : ""}</span><div className="service-row-actions">{editable ? <>{!editing && <button type="button" className="service-icon-button" aria-label="Bearbeiten" title="Bearbeiten" onClick={()=>{setReason("");setEditing(true);}}><PenLine size={18} aria-hidden="true"/></button>}<button type="button" className="service-icon-button" aria-label="Löschen" title="Löschen" disabled={disabled} onClick={()=>void deleteService(entry)}><Trash2 size={18} aria-hidden="true"/></button></> : <button type="button" className="service-icon-button" aria-label="Rechnung stornieren" title="Rechnung stornieren" disabled={disabled || !entry.invoiceId} onClick={()=>void cancelServiceInvoice(entry)}><FileX2 size={18} aria-hidden="true"/></button>}</div></div><time>{new Date(`${entry.serviceDate}T12:00:00`).toLocaleDateString("de-DE")}</time><div className="service-price">{editable ? <><input aria-label={`Bruttopreis für ${entry.description}`} inputMode="decimal" placeholder="0,00" value={price} onChange={(event) => setPrice(event.target.value)} /><SearchableSelect aria-label="Steuersatz" value={taxRate} onChange={(event) => setTaxRate(event.target.value)}><option value="19">19 %</option><option value="7">7 %</option><option value="0">0 %</option></SearchableSelect>{editing && <><button type="button" className="service-icon-button" aria-label="Änderungen speichern" title="Änderungen speichern" disabled={disabled || !price || !description.trim() || !serviceDate || reason.trim().length<3 || Number(quantity)<=0} onClick={async()=>{if(await updateService(entry,{description,serviceDate,quantity,price,taxRate,reason}))setEditing(false);}}><Check size={18} aria-hidden="true"/></button><button type="button" className="service-icon-button" aria-label="Abbrechen" title="Abbrechen" onClick={()=>setEditing(false)}><X size={18} aria-hidden="true"/></button></>}</> : <strong>{(entryGrossCents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}</strong>}</div><strong className="service-line-total">{money(lineTotalCents)}</strong><span className={`service-status service-status-${entry.status}`}>{entry.unitPriceCents <= 0 && entry.status === "offen" ? "Preis prüfen" : displayLabel(entry.status)}</span></div>;
}

function SummaryCard({ icon, title, value, percent, note, onClick, active }: { icon: React.ReactNode; title: string; value: string; percent?: number; note?: string; onClick?: () => void; active?: boolean }) {
  const content = <><div className="student-summary-icon">{icon}</div><div><p>{title}</p><strong>{value}</strong>{percent !== undefined ? <Progress value={Math.min(100, percent)} className="student-progress" /> : <span>{note}</span>}</div></>;
  if (onClick) return <button type="button" className={`student-summary-card student-summary-button ${active ? "student-summary-active" : ""}`} onClick={onClick} aria-pressed={active}>{content}</button>;
  return <article className="student-summary-card">{content}</article>;
}
function trainingCategoryLabel(category: TrainingCategory) { return { grundstoff: "Grundstoff", zusatzstoff: "Zusatzstoff", uebungsfahrten: "Übungsfahrten", sonderfahrten: "Sonderfahrten" }[category]; }
function CardTitle({ icon, title }: { icon: React.ReactNode; title: string }) { return <header className="detail-card-title">{icon}<h2>{title}</h2></header>; }
function ProgressLine({ label, value, total }: { label: string; value: number; total: number }) { return <div className="progress-line"><div><span>{label}</span><strong>{value} / {total}</strong></div><Progress value={Math.min(100, value / total * 100)} /></div>; }
function InfoRow({ label, value }: { label: string; value: unknown }) { return <div className="info-row"><span>{label}</span><strong>{displayLabel(String(value || "Nicht hinterlegt"))}</strong></div>; }
function DocStatus({ value }: { value: string }) { const good = value === "akzeptiert" || value === "vorhanden" || value === "nicht_erforderlich"; return <span className={`document-status ${good ? "doc-good" : value === "fehlt" || value === "abgelaufen" ? "doc-bad" : "doc-review"}`}>{displayLabel(value)}</span>; }
function displayLabel(value: string) {
  const labels: Record<string, string> = { nicht_begonnen: "Nicht begonnen", nicht_erforderlich: "Nicht erforderlich", wird_geprüft: "Wird geprüft", pruefung: "Prüfung" };
  if (labels[value]) return labels[value];
  const text = displayName(value);
  return text ? text.charAt(0).toLocaleUpperCase("de-DE") + text.slice(1) : text;
}
function Timeline({ events, onDelete, compact }: { events: EventItem[]; onDelete: (id: string) => void; compact?: boolean }) { return <div className="student-timeline">{events.map((event) => { const distance = event.endOdometer > event.startOdometer ? `${event.startOdometer.toLocaleString("de-DE")}–${event.endOdometer.toLocaleString("de-DE")} km · ${event.endOdometer - event.startOdometer} km gefahren` : ""; return <div key={event.id}><div className="timeline-dot" /><div className="timeline-main"><p><strong>{eventTypes.find(([key]) => key === event.kind)?.[1] ?? event.kind}</strong><span>{new Date(event.eventDate).toLocaleDateString("de-DE")} · {trainingUnits(event).toLocaleString("de-DE",{maximumFractionDigits:2})} Einheit(en){event.durationMinutes ? ` · ${event.durationMinutes} Min.` : ""}</span></p>{!compact && <small>{[event.topic, event.instructor, event.vehicle, distance, event.result, event.note].filter(Boolean).join(" · ") || "Keine Zusatzangaben"}</small>}</div>{!event.appointmentId && !event.id.startsWith("legacy:") && <button className="timeline-delete" aria-label="Eintrag löschen" onClick={() => onDelete(event.id)}><Trash2 size={15} /></button>}</div>; })}{!events.length && <div className="timeline-empty">Noch keine Einträge vorhanden.</div>}</div>; }
function ExamCard({ title, items, onNew, services, onResult, saving }: { onResult: (id: string, result: string) => Promise<void>; saving: boolean; services: ServiceEntry[]; title: string; items: EventItem[]; onNew: () => void }) { return <section className="detail-card exam-card"><header><div><h2>{title}</h2></div><button className="secondary-button" onClick={onNew}><Plus size={16} /> Termin/Ergebnis</button></header>{items.toSorted((a, b) => a.eventDate.localeCompare(b.eventDate)).map((item, index) => <div className="exam-item" key={item.id}><CalendarDays size={19} /><div><strong>{new Date(item.eventDate).toLocaleDateString("de-DE")}</strong><span>Versuch {index + 1} · {item.result || "Ergebnis noch offen"} · {(() => { const fee = services.find((s) => s.appointmentId === (item.appointmentId || item.id)); return fee ? `Gebühr: ${money(Math.round(fee.quantity * fee.unitPriceCents * (1 + fee.taxRate / 100)))}` : "Gebühr nicht hinterlegt"; })()}{item.note ? ` · ${item.note}` : ""}</span></div><SearchableSelect className="form-control" aria-label={`Ergebnis vom ${item.eventDate}`} value={item.result} disabled={saving || item.id.startsWith("legacy:")} onChange={(e) => void onResult(item.id, e.target.value)}><option value="">Ausstehend</option><option value="bestanden">Bestanden</option><option value="nicht bestanden">Nicht bestanden</option></SearchableSelect></div>)}{!items.length && <div className="exam-empty">Noch kein Prüfungstermin erfasst.</div>}</section>; }

function EventSheet({ draft, setDraft, saving, onSave, staff, vehicles, licenseClass, classes }: { draft: EventDraft | null; setDraft: (value: EventDraft | null) => void; saving: boolean; onSave: () => void; staff: StaffMember[]; vehicles: Vehicle[]; licenseClass: string; classes:string[] }) {
  if (!draft) return null;
  const set = (key: keyof EventDraft, value: string) => setDraft({ ...draft, [key]: value });
  const lessons = lessonsForClass(draft.licenseClass||licenseClass, draft.kind); const isExam = draft.kind.startsWith("pruefung"); const isTheoryExam = draft.kind === "pruefung_theorie";
  const usesVehicle = ["b197_schaltung", "b197_test", "uebungsfahrt", "ueberland", "autobahn", "dunkelheit", "pruefungsfahrt", "pruefung_praxis"].includes(draft.kind);
  const durationOptions = Array.from({ length: 40 }, (_, index) => String((index + 1) * 15));
  const changeKind = (kind: string) => {
    const nextLessons = lessonsForClass(draft.licenseClass||licenseClass, kind); const theoryExam = kind === "pruefung_theorie";
    setDraft({ ...draft, kind, licenseClass:kind==="theorie_grundstoff"&&classes.length>1?"gemeinsam":draft.licenseClass==="gemeinsam"?(classes.length===1?classes[0]:""):draft.licenseClass, topic: nextLessons[0] ?? "", durationMinutes: kind.startsWith("theorie_") ? "90" : kind.startsWith("pruefung_") ? "0" : "45", ...(theoryExam ? { instructor: "", vehicle: "", startOdometer: "", endOdometer: "" } : {}) });
  };
  const selectVehicle = (plate: string) => { const selected = vehicles.find((vehicle) => vehicle.plate === plate); setDraft({ ...draft, vehicle: plate, startOdometer: selected?.odometer ? String(selected.odometer) : "", endOdometer: "" }); };
  return <Sheet open onOpenChange={(open) => { if (!open) setDraft(null); }}><SheetContent className="registration-sheet">
    <SheetHeader className="sheet-title-block"><SheetTitle>Ausbildungseintrag erfassen</SheetTitle><SheetDescription>Theorie, Fahrstunden, Sonderfahrten und Prüfungen dokumentieren.</SheetDescription></SheetHeader>
    <div className="simple-form"><label className="field-label">Fahrerlaubnisklasse *<SearchableSelect className="form-control" value={draft.licenseClass} onChange={e=>setDraft({...draft,licenseClass:e.target.value,topic:lessonsForClass(e.target.value,draft.kind)[0]||""})}><option value="">Bitte auswählen</option>{classes.map(c=><option key={c}>{c}</option>)}{draft.kind==="theorie_grundstoff"&&<option value="gemeinsam">Gemeinsamer Grundstoff</option>}</SearchableSelect></label><label className="field-label">Art<SearchableSelect className="form-control" value={draft.kind} onChange={(event) => changeKind(event.target.value)}>{eventTypes.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</SearchableSelect></label>
      <div className="form-grid"><Field label="Datum" type="date" value={draft.eventDate} set={(value) => set("eventDate", value)} />{isTimedLesson(draft.kind) ? <label className="field-label">Einheiten à 45 Minuten<output>{(Number(draft.durationMinutes)/45).toLocaleString("de-DE",{maximumFractionDigits:2})}</output></label> : <Field label="Anzahl Einheiten" type="number" value={draft.quantity} set={(value) => set("quantity", value)} />}
        {!isTheoryExam && <label className="field-label">Dauer<SearchableSelect className="form-control" value={draft.durationMinutes} onChange={(event) => set("durationMinutes", event.target.value)}>{isExam && <option value="0">Ohne Zeitvorgabe</option>}{durationOptions.map((minutes) => <option key={minutes} value={minutes}>{minutes} Minuten</option>)}</SearchableSelect></label>}
        {lessons.length ? <label className="field-label field-wide">Thema / Lektion · Klasse {licenseClass}<SearchableSelect className="form-control" value={draft.topic} onChange={(event) => set("topic", event.target.value)}>{lessons.map((lesson) => <option key={lesson} value={lesson}>{lesson}</option>)}</SearchableSelect></label> : !isExam && <Field label="Thema / Inhalt" value={draft.topic} set={(value) => set("topic", value)} />}
        {!isTheoryExam && <label className="field-label">Fahrlehrer / Dozent<SearchableSelect className="form-control" value={draft.instructor} onChange={(event) => set("instructor", event.target.value)}><option value="">Bitte auswählen</option>{staff.map((person) => <option key={person.id} value={`${person.firstName} ${person.lastName}`}>{person.lastName}, {person.firstName} · {person.role}</option>)}</SearchableSelect></label>}
        {usesVehicle && <><label className="field-label">Fahrzeug<SearchableSelect className="form-control" value={draft.vehicle} onChange={(event) => selectVehicle(event.target.value)}><option value="">Bitte auswählen</option>{vehicles.filter((vehicle) => vehicle.status === "aktiv" || vehicle.plate === draft.vehicle).map((vehicle) => <option key={vehicle.id} value={vehicle.plate}>{vehicle.plate} · {vehicle.brand} {vehicle.model} · {vehicle.odometer.toLocaleString("de-DE")} km</option>)}</SearchableSelect></label>{draft.vehicle && <><Field label="Kilometerstand Beginn" type="number" value={draft.startOdometer} set={(value) => set("startOdometer", value)} /><Field label="Kilometerstand Ende" type="number" value={draft.endOdometer} set={(value) => set("endOdometer", value)} /></>}</>}
        {(isExam || draft.kind === "b197_test") && <label className="field-label">Ergebnis<SearchableSelect className="form-control" value={draft.result} onChange={(event) => set("result", event.target.value)}><option value="">Ausstehend</option><option value="bestanden">Bestanden</option><option value="nicht bestanden">Nicht bestanden</option></SearchableSelect></label>}
      </div>
      {isTheoryExam && <div className="activity-help"><CircleAlert size={17} /><span>Für die Theorieprüfung werden nur Datum, Fahrerlaubnisklasse und Ergebnis benötigt. Die Prüfungsleistung wird beim Speichern automatisch vorgemerkt.</span></div>}
      <label className="field-label">Notiz<textarea className="form-control min-h-28 py-3" value={draft.note} onChange={(event) => set("note", event.target.value)} /></label>
    </div>
    <div className="sheet-footer"><button className="secondary-button" onClick={() => setDraft(null)}>Abbrechen</button><button className="primary-button" disabled={saving || !draft.licenseClass || !draft.eventDate || (!isTheoryExam && !["notiz", "unterlage", "beratung"].includes(draft.kind) && !draft.instructor)} onClick={() => void onSave()}>{saving ? "Wird gespeichert …" : "Eintrag speichern"}</button></div>
  </SheetContent></Sheet>;
}
function Field({ label, value, set, type = "text" }: { label: string; value: string; set: (value: string) => void; type?: string }) { return <label className="field-label">{label}<input className="form-control" type={type} value={value} onChange={(event) => set(event.target.value)} /></label>; }

function DiagramDisclosure({studentId}:{studentId:string}) { const [opened,setOpened]=useState(false); return <details className="detail-card record-disclosure mt-card" onToggle={e=>{if(e.currentTarget.open)setOpened(true);}}><summary>Ausbildungsdiagrammkarte · ADK Lingen</summary>{opened&&<TrainingDiagram key={studentId} studentId={studentId}/>}</details>; }

// „keine“, „nein“, „-“ oder leer bedeutet: noch keine Fahrerlaubnis vorhanden.
function hasExistingLicense(value: unknown) { const v = String(value ?? "").trim(); return Boolean(v) && !/^(keine?|nein|ohne|-|–|—)\b/i.test(v); }
