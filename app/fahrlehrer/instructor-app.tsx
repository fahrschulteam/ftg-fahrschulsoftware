"use client";
import InstallBanner from "./install-banner";
import KeyboardDismiss from "@/components/keyboard-dismiss";
import { isSuccessNotice } from "@/lib/success-notice";
import MobileAppNavigation from "@/components/mobile-app-navigation";
import VehicleCalendar from "@/components/vehicle-calendar";
import DriverExamBookings from "./exam-bookings";
import {useVisibleRefresh} from "@/components/use-visible-refresh";
import {loadDriverWorkspace,loadDriverDetails,loadDriverHelp,loadDriverBkf,loadDriverReceipts,loadDriverLessonPlan,loadDriverShared} from "@/lib/driver-features";
import {normalizeMobilePreferences, type MobilePreferences} from "@/lib/mobile-preferences";
import StudentAppAccess from "@/components/student-app-access";
const ReceiptMobile=lazy(loadDriverReceipts);
import OfflineStatus from "./offline-status";
import {driverOfflineFetch} from "@/lib/driver-offline";
import "./mobile.css";
import "./dark.css";
const DiagramSharedList=lazy(loadDriverShared);

import { Fragment,Suspense,lazy,useEffect,useState } from "react";
import { BookOpen, Camera, CircleHelp, Calculator, Scale, CalendarDays, CheckCircle2, ClipboardList, Clock3, ListChecks, LoaderCircle, Search, Settings2, Smartphone, UserMinus, UserPlus, UsersRound, Car } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

const StudentDetails=lazy(loadDriverDetails);
import type {TheoryBooking} from "@/lib/lesson-booking";
const DriverHelpCenter=lazy(loadDriverHelp);
const MobileWorkspace=lazy(loadDriverWorkspace);
const BkfCalculator=lazy(loadDriverBkf);
const StudentLessonPlan=lazy(loadDriverLessonPlan);
import { initialBkfState } from "@/lib/bkf-calculator";

type Staff = { dailyTargetMinutes?: number; id: string; firstName: string; lastName: string; role: string; status: string; branches: string[] };
type Student = { id: string; studentNo: string; firstName: string; lastName: string; phone: string; email: string; branch: string; licenseClass: string; status: string; data: Record<string, unknown>; assignedInstructorIds: string[] };

function classes(student: Student) {
  const saved = Array.isArray(student.data?.licenseClasses) ? student.data.licenseClasses.filter((item): item is string => typeof item === "string") : [];
  return saved.length ? saved.join(", ") : student.licenseClass;
}

async function driverFetch(path: string, init: RequestInit = {}) {
  const token = window.localStorage.getItem("ftg-mobile-device-token") || "";
  return driverOfflineFetch(`/api/mobile/driver?path=${encodeURIComponent(path)}`, { ...init, headers: { ...init.headers, authorization: `Bearer ${token}` } });
}

async function vehicleApi<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await driverFetch(path, { method, ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  const data = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Fahrzeugkalender ist gerade nicht erreichbar.");
  return data;
}
async function openVehicleDocument(id: string) {
  const win = window.open("", "_blank");
  const response = await driverFetch(`/api/vehicle-calendar/documents?id=${encodeURIComponent(id)}`);
  if (!response.ok) { win?.close(); alert("Dokument konnte nicht geladen werden."); return; }
  const url = URL.createObjectURL(await response.blob());
  if (win) win.location.href = url; else window.location.href = url;
}

async function loadBkfCourseDates() {
  const response = await driverFetch("/api/mobile/bkf-course-dates");
  if (!response.ok) throw new Error("Kurskalender konnte nicht geladen werden.");
  const data = await response.json() as { courses?: import("@/lib/bkf-calculator").BkfCourseDate[] };
  return Array.isArray(data.courses) ? data.courses : [];
}

const mobileNavigation = [
  { key: "plan", title: "Plan", icon: CalendarDays },
  { key: "exams", title: "Prüfungen", icon: ClipboardList },
  { key: "appointments", title: "Termine", icon: ListChecks },
  { key: "students", title: "Schüler", icon: UsersRound },
  { key: "activities", title: "Tätigkeiten", icon: Clock3 },
  { key: "vehicles", title: "Fahrzeuge", icon: Car },
  { key: "unterricht", title: "Unterrichtsplan", icon: BookOpen },
  { key: "bkf", title: "BKF-Rechner", icon: Calculator },
  { key: "settings", title: "Einstellungen", icon: Settings2 },
  { key: "receipts", title: "Beleg erfassen", icon: Camera },
  { key: "bussgeld", title: "Bußgeldkatalog", icon: Scale },
  { key: "help", title: "Hilfecenter", icon: CircleHelp },
] as const;

// Bußgeldkatalog aus dem FTG Unterrichtsrechner (eine Quelle, wird dort monatlich geprüft)
const BUSSGELD_URL = "https://ftg-rechner.netlify.app/?nur=bussgeld&einbettung=1#bussgeld";

export default function InstructorMobilePage({previewStaffId}:{previewStaffId?:string}={}) {
  const [appearance,setAppearance] = useState("system");
  const [diagramEnabled,setDiagramEnabled] = useState(true);
  const [bookingRequest, setBookingRequest] = useState<{studentId:string;type:"fahrstunde"|"theorie";key:number;prefill?:TheoryBooking}|null>(null);
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);
  const [workspace, setWorkspace] = useState<"students" | "plan" | "appointments" | "activities" | "vehicles" | "settings" | "bkf" | "unterricht" | "help" | "receipts" | "exams" | "bussgeld">("plan");
  const [bkfState, setBkfState] = useState(initialBkfState);
  const [studentSearch, setStudentSearch] = useState("");
  const [staff, setStaff] = useState<Staff[]>([]);
  const [instructorId, setInstructorId] = useState(""); const [receiptsEnabled, setReceiptsEnabled] = useState(false);
  useEffect(() => { if (workspace === "receipts" && instructorId && !receiptsEnabled) setWorkspace("plan"); }, [workspace, instructorId, receiptsEnabled]); // Belegbüro nur mit Freigabe
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<Student[]>([]);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"assigned" | "add">("assigned");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [deviceReady, setDeviceReady] = useState(false);
  const [connectionInput, setConnectionInput] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [installationLink, setInstallationLink] = useState("");

  useEffect(()=>{
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply=()=>document.documentElement.setAttribute("data-ftg-driver-theme",appearance==="system" ? (media.matches?"dark":"light") : appearance);
    apply();media.addEventListener("change",apply);
    return ()=>{media.removeEventListener("change",apply);document.documentElement.removeAttribute("data-ftg-driver-theme");};
  },[appearance]);
  useEffect(()=>{ const saved=(event:Event)=>setAppearance((event as CustomEvent<MobilePreferences>).detail.theme);window.addEventListener("ftg-preferences-saved",saved);return ()=>window.removeEventListener("ftg-preferences-saved",saved);},[]);
  useEffect(() => {
    if(previewStaffId)return;
    const params = new URLSearchParams(window.location.search);
    const standaloneApp = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    // Home-Bildschirm-App, die mit der Browser-Adresse (?install=…) gestartet wurde: Installationscode selbst einlösen
    const install = params.get("install") || "";
    if (standaloneApp && /^[a-f0-9]{64}$/i.test(install) && !window.localStorage.getItem("ftg-mobile-device-token")) { window.location.replace(`/fahrlehrer/verbinden?code=${encodeURIComponent(install)}`); return; }
    const code = params.get("code") || "";
    if (!/^[a-f0-9]{64}$/i.test(code)) return;
    // QR-Code gescannt: sofort einlösen. Die App läuft danach direkt im Browser; die Ablage auf dem Home-Bildschirm wird vorbereitet.
    window.location.replace(`/fahrlehrer/verbinden?code=${encodeURIComponent(code)}`);
  }, []);

  async function connectHere() {
    if(previewStaffId)return;
    const pasted = connectionInput.trim();
    let code = pasted;
    if (pasted.startsWith("http")) {
      try { code = new URL(pasted).searchParams.get("code") || ""; } catch { code = ""; }
    }
    if (!/^(?:ftg-token:)?[a-f0-9]{64}$/i.test(code)) { setMessage("Bitte einen gültigen Verbindungslink oder Zugang aus Safari einfügen."); return; }
    setConnecting(true); setMessage("");
    try {
      let token = code;
      if (code.startsWith("ftg-token:")) token = code.slice(10);
      else {
        const response = await fetch("/api/mobile-device-connect", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, deviceType: /iPad/i.test(navigator.userAgent) ? "Tablet" : "Smartphone", name: "Fahrlehrer-App · Homescreen" }) });
        const result = await response.json() as { token?: string; error?: string };
        if (!response.ok || !result.token) throw new Error(result.error || "Verbindung fehlgeschlagen.");
        token = result.token;
      }
      const session = await driverOfflineFetch("/api/mobile-device-session", { headers: { authorization: `Bearer ${token}` } });
      if (!session.ok) throw new Error("Dieser Zugang ist nicht mehr gültig. Bitte einen neuen QR-Code erzeugen.");
      window.localStorage.setItem("ftg-mobile-device-token", token);
      window.location.reload();
    } catch (error) { setMessage((error as Error).message); setConnecting(false); }
  }

  useVisibleRefresh(async signal=>{
    const token=window.localStorage.getItem('ftg-mobile-device-token')||'';if(!token&&!previewStaffId){setDeviceReady(true);setLoading(false);return;}
    try{const response=await driverOfflineFetch('/api/mobile-device-session',{headers:{authorization:'Bearer '+token},signal});const payload=await response.json() as {instructor?:Staff;error?:string;receiptsEnabled?:boolean};if(response.ok)setReceiptsEnabled(payload.receiptsEnabled===true);if(signal.aborted)return;
      if(!response.ok||!payload.instructor){if(!previewStaffId&&(response.status===401||response.status===403)){localStorage.removeItem('ftg-mobile-device-token');setStaff([]);setInstructorId('');setStudents([]);}setMessage(payload.error||'Dieses Gerät ist nicht mehr zugeordnet.');setLoading(false);}
      else{setStaff(previous=>JSON.stringify(previous[0])===JSON.stringify(payload.instructor)?previous:[payload.instructor!]);setInstructorId(payload.instructor.id);}
    }catch(error){if(!signal.aborted){setMessage((error as Error).message);setLoading(false);}}finally{if(!signal.aborted)setDeviceReady(true);}
  },[],60000);
  useEffect(()=>{if(previewStaffId)return;const lost=()=>{setStaff([]);setInstructorId('');setStudents([]);setDeviceReady(true);setLoading(false);localStorage.removeItem('ftg-mobile-device-token');setMessage('Gerätezugang nicht mehr gültig. Lokal gespeicherte Vorgänge bleiben auf dem Gerät; bitte mit dem Büro klären.');};window.addEventListener('ftg-driver-auth-lost',lost);return()=>window.removeEventListener('ftg-driver-auth-lost',lost);},[]);

  const [initialPreferenceFor,setInitialPreferenceFor]=useState('');
  const [favoriteVehicles,setFavoriteVehicles]=useState<string[]>([]);
  useEffect(()=>{const saved=(event:Event)=>setFavoriteVehicles((event as CustomEvent<MobilePreferences>).detail.favoriteVehicles||[]);window.addEventListener('ftg-preferences-saved',saved);return ()=>window.removeEventListener('ftg-preferences-saved',saved);},[]);
  useVisibleRefresh(async signal=>{
    if(!instructorId)return;const response=await driverFetch(`/api/mobile/preferences?staffId=${encodeURIComponent(instructorId)}`,{signal});if(!response.ok)return;const result=await response.json() as {preferences:Partial<MobilePreferences>};if(signal.aborted)return;
    const preferences=normalizeMobilePreferences(result.preferences);setDiagramEnabled(preferences.diagramEnabled);setFavoriteVehicles(preferences.favoriteVehicles);setAppearance(preferences.theme);
    if(initialPreferenceFor!==instructorId){setWorkspace(preferences.startPage as "plan"|"appointments"|"students"|"activities"|"unterricht");setInitialPreferenceFor(instructorId);}
  },[instructorId],30000,!!instructorId);

  async function loadAssigned(id = instructorId,signal?:AbortSignal) {
    if (!id) { setStudents([]); setLoading(false); return; }
    if(!students.length)setLoading(true);
    try {const response = await driverFetch(`/api/students?instructorId=${encodeURIComponent(id)}&limit=250`,{signal});
    const payload = await response.json() as { students?: Student[];error?:string };
    if(!response.ok)throw Error(payload.error||"Fahrschüler konnten nicht geladen werden.");
    if(signal?.aborted)return;setStudents(previous=>JSON.stringify(previous)===JSON.stringify(payload.students??[])?previous:payload.students??[]);
    }catch(error){if(!signal?.aborted)setMessage((error as Error).message);}finally{if(!signal?.aborted)setLoading(false);}
  }

  const needsStudents=['plan','appointments','students','activities','unterricht'].includes(workspace);
  useVisibleRefresh(signal=>loadAssigned(instructorId,signal),[instructorId],30000,!!instructorId&&needsStudents);

  useEffect(() => {
    if (tab !== "add" || query.trim().length < 2 || !instructorId) { setResults([]); return; }
    const timer = window.setTimeout(() => {
      void driverFetch(`/api/students?query=${encodeURIComponent(query.trim())}&excludeInstructorId=${encodeURIComponent(instructorId)}&limit=30`)
        .then((response) => response.json() as Promise<{ students?: Student[] }>).then((payload) => setResults((payload.students ?? []).filter((student) => student.status !== "archiviert")));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, instructorId, tab]);

  async function changeAssignment(student: Student, method: "POST" | "DELETE") {
    if (!instructorId) return;
    setBusy(student.id); setMessage("");
    const response = await driverFetch("/api/student-instructors", { method, headers: { "content-type": "application/json" }, body: JSON.stringify({ studentId: student.id, staffId: instructorId }) });
    const payload = await response.json() as { error?: string };
    if (response.ok) {
      setMessage(method === "POST" ? `${student.firstName} ${student.lastName} wurde zugeordnet.` : `${student.firstName} ${student.lastName} wurde gelöst.`);
      setQuery(""); setResults([]); await loadAssigned();
    } else setMessage(payload.error ?? "Änderung konnte nicht gespeichert werden.");
    setBusy("");
  }

  async function assignSelected() {
    if (!instructorId || !selectedIds.length) return;
    setBusy("bulk"); setMessage("");
    const response = await driverFetch("/api/student-instructors", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ studentIds: selectedIds, staffId: instructorId }) });
    const payload = await response.json() as { error?: string; assigned?: number };
    if (response.ok) { setMessage(`${payload.assigned ?? selectedIds.length} Fahrschüler wurden zugeordnet.`); setSelectedIds([]); setQuery(""); setResults([]); await loadAssigned(); }
    else setMessage(payload.error ?? "Zuordnungen konnten nicht gespeichert werden.");
    setBusy("");
  }

  function showSignedStudent(studentId: string, offlineQueued=false) {
    const signedStudent = students.find((student) => student.id === studentId);
    setTab("assigned");
    setStudentSearch(signedStudent ? `${signedStudent.firstName} ${signedStudent.lastName}` : "");
    setWorkspace("students");
    setMessage(`${offlineQueued?"Unterschrift auf diesem Gerät gesichert · Übertragung ausstehend":"Unterschrift gespeichert"}${signedStudent ? ` · ${signedStudent.firstName} ${signedStudent.lastName}` : ""}.`);
    void loadAssigned();
  }

  const instructor = staff.find((person) => person.id === instructorId);
  if (installationLink) return <main className="instructor-mobile-app"><header className="instructor-mobile-header"><div><span>Fahrlehrer-App</span><strong>Auf diesem Gerät einrichten</strong></div></header><section className="device-required"><Smartphone size={48} /><h1>Fahrlehrer-App zum Homescreen hinzufügen</h1><p>Du bist über den QR-Code in der Fahrlehrer-App. Installiere jetzt dieses Symbol auf deinem Gerät.</p><p><strong>iPhone oder iPad:</strong> Diese Seite in Safari öffnen, auf „Teilen“ tippen und „Zum Home-Bildschirm“ wählen.</p><p><strong>Android:</strong> Diese Seite in Chrome öffnen, im Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.</p><p>Kopiere vorsorglich den Verbindungslink. Öffne anschließend das neue FTG-Symbol. Falls die Verbindung nicht automatisch startet, füge den Link unter „App verbinden“ ein. Der QR-Code wird nur einmal eingelöst.</p><button className="primary-button" onClick={() => void navigator.clipboard.writeText(installationLink).then(() => setMessage("Verbindungslink kopiert. Nach der Installation in der App unter „App verbinden“ einfügen.")).catch(() => setMessage("Kopieren fehlgeschlagen. Bitte den QR-Code erneut öffnen."))}>Verbindungslink kopieren</button>{message && <p className="core-message" role="status">{message}</p>}</section></main>;
  if (!deviceReady) return <main className="instructor-mobile-app"><section className="device-required"><LoaderCircle className="device-connect-spinner" size={42} /><strong>Gerätezuordnung wird geprüft …</strong></section></main>;
  if(previewStaffId&&!instructor)return <main className="instructor-mobile-app"><p role="alert">{message||"Vorschau konnte nicht geladen werden."}</p><a href="/app-vorschau?typ=fahrlehrer">Fahrlehrer auswählen</a></main>;
  if (!instructor) return <main className="instructor-mobile-app"><header className="instructor-mobile-header"><div><span>Fahrlehrer-App</span><strong>Gerät nicht zugeordnet</strong></div></header><section className="device-required"><Smartphone size={48} /><h1>Diese Homescreen-App verbinden</h1><p>So geht es: Dieses Symbol vom Home-Bildschirm löschen und den QR-Code aus der Verwaltung mit der Handykamera scannen. Die App öffnet sich sofort einsatzbereit im Browser. Dort dem Hinweis „App auf dem Home-Bildschirm ablegen“ folgen – das neue Symbol ist dann automatisch verbunden.</p><form className="device-connect-form" onSubmit={(event) => { event.preventDefault(); void connectHere(); }}><label htmlFor="device-link">Verbindungslink oder Zugang</label><input id="device-link" className="form-control" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={connectionInput} onChange={(event) => setConnectionInput(event.target.value)} placeholder="Hier einfügen" /><button className="primary-button" type="submit" disabled={connecting || !connectionInput.trim()}>{connecting ? "Wird verbunden …" : "App verbinden"}</button></form>{message && <p className="core-message" role="alert">{message}</p>}</section></main>;
  return <main className="instructor-mobile-app"><KeyboardDismiss />
    <header className="instructor-mobile-header"><div><span>Fahrlehrer-App</span><strong>{workspace === "exams" ? "Prüfungen" : workspace === "receipts" ? "Beleg erfassen" : workspace === "help" ? "Hilfecenter" : workspace === "unterricht" ? "Unterrichtsplan" : workspace === "bkf" ? "BKF-Rechner" : workspace === "bussgeld" ? "Bußgeldkatalog" : workspace === "plan" ? "Mein Kalender" : workspace === "appointments" ? "Meine Termine" : workspace === "activities" ? "Meine Arbeitszeit" : workspace === "vehicles" ? "Fahrzeugkalender" : workspace === "settings" ? "Einstellungen" : "Meine Fahrschüler"}</strong></div></header>
    <section className="instructor-mobile-control instructor-mobile-identity"><div><strong>{instructor.firstName} {instructor.lastName}</strong></div><p>{instructor.branches.join(" · ") || "Alle Standorte"}</p></section>
    {!previewStaffId&&<OfflineStatus />}
    {!previewStaffId&&<InstallBanner />}
    {!previewStaffId&&workspace==="students"&&<div className="student-access-shortcut"><StudentAppAccess /></div>}
    <MobileAppNavigation active={workspace} primary={["plan","students","exams","activities"]} items={mobileNavigation.filter(item=>item.key!=="receipts"||(!previewStaffId&&receiptsEnabled)).map(({key,title,icon:Icon})=>({key,label:key === "plan" ? "Kalender" : key === "activities" ? "Arbeitszeit" : title,icon:<Icon aria-hidden="true"/>}))} onChange={key=>setWorkspace(key as typeof workspace)}/>

    {message && !isSuccessNotice(message) && <div className="instructor-mobile-message" role="status"><CheckCircle2 size={17} /> {message}</div>}

    <Suspense fallback={<section className="instructor-mobile-empty" role="status">Bereich wird geladen …</section>}>{workspace === "vehicles" ? <section className="instructor-vehicles" aria-label="Fahrzeugkalender"><VehicleCalendar api={vehicleApi} mode="driver" favorites={favoriteVehicles} me={{ id: instructor.id, name: `${instructor.firstName} ${instructor.lastName}` }} documentUrl={() => "#"} openDocument={(id) => void openVehicleDocument(id)} /></section> : workspace === "exams" ? <DriverExamBookings api={driverFetch}/> : workspace === "receipts" ? <ReceiptMobile embedded key={instructor.id}/> : workspace === "help" ? <DriverHelpCenter onSettings={()=>setWorkspace("settings")} onPlan={()=>setWorkspace("plan")}/> : workspace === "unterricht" ? <section className="instructor-lesson-plan" aria-label="Unterrichtsplan"><StudentLessonPlan compactHeader branch={instructor.branches[0] || ""} onBook={prefill=>{setBookingRequest({studentId:"",type:"theorie",key:Date.now(),prefill});setWorkspace("plan");}} /></section> : workspace === "bkf" ? <BkfCalculator state={bkfState} onChange={setBkfState} loadCourseDates={loadBkfCourseDates} /> : workspace === "bussgeld" ? <section className="instructor-bussgeld" aria-label="Bußgeldkatalog"><iframe src={BUSSGELD_URL} title="Bußgeldkatalog – Autofahrer, Berufskraftfahrer, Unternehmer" loading="lazy" referrerPolicy="no-referrer" /><p className="instructor-bussgeld-note">Regelsätze aus dem FTG Unterrichtsrechner · Internetverbindung nötig · <a href="https://ftg-rechner.netlify.app/?nur=bussgeld#bussgeld" target="_blank" rel="noopener noreferrer">im Browser öffnen</a></p></section> : workspace !== "students" && instructor ? <MobileWorkspace onDiagramPreference={setDiagramEnabled} instructor={instructor} students={students} view={workspace} bookingRequest={bookingRequest} onBookingOpened={() => setBookingRequest(null)} onSigned={showSignedStudent} /> : <>
    <nav className="instructor-mobile-tabs" aria-label="Fahrschülerzuordnung"><button className={tab === "assigned" ? "active" : ""} onClick={() => setTab("assigned")}><UsersRound size={18} /> Zugeordnet <b>{students.length}</b></button><button className={tab === "add" ? "active" : ""} onClick={() => setTab("add")}><UserPlus size={18} /> Zuordnen</button></nav>
    {tab === "assigned" ? <section className="instructor-mobile-list"><label className="mobile-assigned-search"><span>Meine Fahrschüler suchen</span><div><Search size={18} aria-hidden="true"/><input className="form-control" value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} placeholder="Name oder Schülernummer" /></div></label>
      {loading ? <p className="instructor-mobile-empty">Zugeordnete Fahrschüler werden geladen …</p> : students.filter((s) => `${s.firstName} ${s.lastName} ${s.studentNo}`.toLocaleLowerCase("de-DE").includes(studentSearch.toLocaleLowerCase("de-DE"))).toSorted((a, b) => a.lastName.localeCompare(b.lastName, "de", { sensitivity: "base" }) || a.firstName.localeCompare(b.firstName, "de", { sensitivity: "base" })).map((student, index, array) => <Fragment key={student.id}>{(index === 0 || array[index - 1].lastName.charAt(0).toLocaleUpperCase("de-DE") !== student.lastName.charAt(0).toLocaleUpperCase("de-DE")) && <h2 className="mobile-alpha-divider">{student.lastName.charAt(0).toLocaleUpperCase("de-DE") || "#"}</h2>}<article className="instructor-mobile-student"><button type="button" className="mobile-student-summary" onClick={() => setDetailStudent(student)} aria-label={`Ausbildungsstand, Salden und Kontakt von ${student.firstName} ${student.lastName} öffnen`}><div className="resource-avatar">{student.firstName[0]}{student.lastName[0]}</div><div><strong>{student.lastName}, {student.firstName}</strong><span>{student.studentNo} · {classes(student).includes(",") ? "Klassen" : "Klasse"} {classes(student)}</span><small>{student.branch} · {student.phone || student.email || "Kein Kontakt"}</small><small>{student.data?.contractSignedAt ? `Ausbildungsvertrag unterschrieben am ${String(student.data.contractSignedAt).slice(0,10).split("-").reverse().join(".")}` : "Ausbildungsvertrag fehlt: Fahrbeginn gesperrt"}</small></div></button><AlertDialog><AlertDialogTrigger asChild><button className="mobile-unassign-button" aria-label={`Zuordnung von ${student.firstName} ${student.lastName} lösen`}><UserMinus size={18} /></button></AlertDialogTrigger><AlertDialogContent size="sm"><AlertDialogHeader><AlertDialogTitle>Zuordnung lösen?</AlertDialogTitle><AlertDialogDescription>Der Fahrschüler bleibt vollständig erhalten und wird nur aus deiner persönlichen Liste entfernt.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Abbrechen</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void changeAssignment(student, "DELETE")}>Zuordnung lösen</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></article></Fragment>)}
      {!loading && !students.length && <div className="instructor-mobile-empty"><UsersRound size={28} /><strong>Noch keine Fahrschüler zugeordnet</strong><span>Über „Zuordnen“ kannst du Fahrschüler in deine Liste aufnehmen.</span></div>}
    </section> : <section className="instructor-mobile-search"><label><Search size={18} /><input aria-label="Fahrschüler zum Zuordnen suchen" value={query} onChange={(event) => { setQuery(event.target.value); setSelectedIds([]); }} placeholder="Name, Schülernummer oder Telefon" /></label><div className="instructor-mobile-list">{results.toSorted((a, b) => a.lastName.localeCompare(b.lastName, "de", { sensitivity: "base" }) || a.firstName.localeCompare(b.firstName, "de", { sensitivity: "base" })).map((student) => <label key={student.id} className={`instructor-mobile-result instructor-mobile-selectable ${selectedIds.includes(student.id) ? "selected" : ""}`}><input type="checkbox" checked={selectedIds.includes(student.id)} onChange={(event) => setSelectedIds(event.target.checked ? [...selectedIds, student.id] : selectedIds.filter((id) => id !== student.id))} /><div className="resource-avatar">{student.firstName[0]}{student.lastName[0]}</div><div><strong>{student.lastName}, {student.firstName}</strong><span>{student.studentNo} · {classes(student).includes(",") ? "Klassen" : "Klasse"} {classes(student)}</span><small>{student.branch}</small></div></label>)}{query.trim().length >= 2 && !results.length && <p className="instructor-mobile-empty">Keine passenden, noch nicht zugeordneten Fahrschüler gefunden.</p>}</div>{selectedIds.length > 0 && <>{previewStaffId ? <p className="instructor-mobile-preview-hint" role="note">Vorschau zum Ansehen: Zuordnen funktioniert hier nicht. Bitte in der Fahrlehrer-App auf dem Handy oder in der Schülerakte unter „Persönliche Angaben → Fahrlehrer“ zuordnen.</p> : message && !isSuccessNotice(message) && <p className="instructor-mobile-inline-message" role="status">{message}</p>}<button className="instructor-mobile-bulk-button" disabled={busy === "bulk" || Boolean(previewStaffId)} onClick={() => void assignSelected()}><UserPlus size={18} /> {busy === "bulk" ? "Wird zugeordnet …" : `${selectedIds.length} Fahrschüler zuordnen`}</button></>}</section>}
    </>}
    {diagramEnabled && workspace !== "receipts" && <DiagramSharedList />}
    {detailStudent&&<StudentDetails diagramEnabled={diagramEnabled} key={detailStudent?.id || "closed"} student={detailStudent} onBook={(type,prefill) => { if (!detailStudent) return; setBookingRequest({studentId:detailStudent.id,type,key:Date.now(),prefill}); setDetailStudent(null); setWorkspace("plan"); }} onClose={() => setDetailStudent(null)} />}</Suspense>
  </main>;
}
