import {officeRequest} from '@/lib/portal-auth';
import {driverExamPlans,bookTheory,bookExam,examOrderReceived,examFailure} from '@/lib/exam-booking';
import {resolvePrice} from "@/lib/pricing";
import {serviceCategory} from "@/lib/student-record";
import {readStudentAccess,sendStudentAccess} from '@/lib/student-app-access';
import {theoryQr} from '@/lib/theory-qr';
import { GET as getRideAlongs, POST as postRideAlong, PUT as putRideAlong, DELETE as deleteRideAlong } from "../../ride-alongs/route";
import { rideAlongAppointment } from "@/lib/ride-alongs";
import { GET as getVehicleCalendar, POST as postVehicleCalendar, PUT as putVehicleCalendar, DELETE as deleteVehicleCalendar } from "../../vehicle-calendar/route";
import { GET as getVehicleDocument } from "../../vehicle-calendar/documents/route";
import { bookingOwner } from "@/lib/vehicle-calendar";
import { deleteSignedLesson } from "@/lib/signed-lesson-delete";
import { deleteTheoryLesson } from "@/lib/theory-lesson-delete";
import { missingLessonSignatures, signExam } from "@/lib/exam-sign";
import { installmentAlertsEnabled, installmentArrears } from "@/lib/installment-arrears";
import { contractWarningEnabled } from "@/lib/contract-warning";
import { notifyArrival } from "@/lib/arrival-sms";
import { notifyNewDrivingAppointment } from "@/lib/appointment-sms";
import {diagramShares,writeDiagramShare,diagramDayOverview,writeDiagramContact} from '@/lib/diagram-sharing';
import {rawDb} from '@/db';
import {vapidKeys} from '@/lib/web-push';
import {testExamRequestPush} from '@/lib/exam-request-push';
import {writeDiagramMaterial} from '@/lib/diagram-material-server';
import {diagramReport,emailDiagramReport} from '@/lib/diagram-report';
import { diagramFailure, readDiagram, writeDiagram } from '@/lib/diagram-server';
import { readLogbook, writeLogbook } from '@/lib/logbook-server';
import { logbookPreferences } from '@/lib/logbook-policy';
import { GET as getEvents } from "../../students/[id]/events/route";
import { classProgress, studentClasses, type ClassEvent } from "@/lib/class-training";
import { transitionOf } from "@/lib/legacy-transition";
import { and, asc, eq, gte, inArray, like, lte, ne, notInArray, or } from "drizzle-orm";
import { getDb } from "../../../../db";
import { appointments, mobileAttendance, staffActivities, staffMembers, studentInstructors, students, vehicles } from "../../../../db/schema";
import { deviceFromRequest } from "../../../../lib/mobile-device-auth";
import { GET as getTemplates } from "../../activity-templates/route";
import { GET as getPreferences, PUT as putPreferences } from "../preferences/route";
import { GET as getAttendance, PUT as putAttendance, recordAttendance as postAttendance } from "../attendance/route";
import { GET as getPayments } from "../../students/[id]/payments/route";
import { POST as createAppointment } from "../../appointments/route";
import { PUT as updateAppointment, DELETE as deleteAppointment } from "../../appointments/[id]/route";
import { POST as createActivity } from "../../staff-activities/route";
import { PUT as updateActivity, DELETE as deleteActivity } from "../../staff-activities/[id]/route";
import { POST as assignStudent, DELETE as unassignStudent } from "../../student-instructors/route";

const denied = (message = "Zugriff nicht erlaubt.", status = 403) => Response.json({ error: message }, { status });
const context = (id: string) => ({ params: Promise.resolve({ id }) });

export async function serveDriverRequest(request: Request, capturedAt?: string, expectedVersion?:string, previewStaffId?:string) {
  if(previewStaffId && (!officeRequest(request) || request.method !== "GET"))return denied("Vorschau erlaubt nur lesenden Verwaltungszugriff.");
  const device = previewStaffId ? {staffId:previewStaffId} : await deviceFromRequest(request);
  if (!device) return denied("Gerät nicht verbunden oder Zuordnung widerrufen.", 401);
  const db = getDb();
  const [staff] = await db.select().from(staffMembers).where(eq(staffMembers.id, device.staffId)).limit(1);
  if (!staff || staff.status !== "aktiv" || staff.role !== "Fahrlehrer") return denied("Fahrlehrer-Zuordnung nicht mehr gültig.");
  const path = new URL(request.url).searchParams.get("path") || "";
  const target = new URL(path, request.url);
  if (!path.startsWith("/api/") || target.origin !== new URL(request.url).origin) return denied();
  const method = request.method;
  const name = `${staff.firstName} ${staff.lastName}`;
  const assigned = (await db.select({ studentId: studentInstructors.studentId }).from(studentInstructors).where(eq(studentInstructors.staffId, staff.id))).map((r) => r.studentId);
  const ownsStudent = (id: unknown) => typeof id === "string" && assigned.includes(id);
  const ownAppointment = async (id: string) => {
    const [row] = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
    return row && (row.instructor === name || (row.examKind === "theoretisch" && row.instructor === "" && ownsStudent(row.studentId))) ? row : null;
  };
  const forward = (body: unknown) => new Request(target, { method, headers: { "content-type": "application/json",...(expectedVersion?{"x-ftg-expected-version":expectedVersion}:{}) }, body: JSON.stringify(body) });

  // Fahrzeugkalender: alle dürfen sehen und tanken; buchen nur für sich selbst, ändern/löschen nur eigene Buchungen; Sperrzeiten und Dokument-Upload nur im Büro.
  if (target.pathname === '/api/vehicle-calendar/documents') return method === 'GET' ? getVehicleDocument(new Request(target)) : denied('Dokumente werden im Büro gepflegt.');
  if (target.pathname === '/api/vehicle-calendar') {
    const fwd = (body?: unknown) => new Request(target, { method, headers: { 'content-type': 'application/json', 'x-ftg-actor': `Fahrlehrer-App · ${name}` }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (method === 'GET') return getVehicleCalendar(fwd());
    if (method === 'DELETE') {
      if (target.searchParams.get('kind') === 'block') return denied('Sperrzeiten werden im Büro gepflegt.');
      const owner = await bookingOwner(target.searchParams.get('id') || '');
      return owner && (owner.staffId === staff.id || owner.staffName === name) ? deleteVehicleCalendar(fwd()) : denied('Nur eigene Fahrzeugbuchungen können gelöscht werden.');
    }
    const body = await request.clone().json().catch(() => ({})) as Record<string, unknown>;
    if (body.kind === 'block') return denied('Sperrzeiten werden im Büro gepflegt.');
    if (method === 'PUT') { const owner = await bookingOwner(String(body.id || '')); if (!owner || (owner.staffId !== staff.id && owner.staffName !== name)) return denied('Nur eigene Fahrzeugbuchungen können geändert werden.'); }
    const own = { ...body, staffId: staff.id };
    return method === 'POST' ? postVehicleCalendar(fwd(own)) : method === 'PUT' ? putVehicleCalendar(fwd(own)) : denied();
  }
  // Beifahrten: nur bei eigenen Fahrstunden; Teilnehmersuche liefert nur Name und Schülernummer.
  if (target.pathname === '/api/ride-alongs') {
    const fwd = (body?: unknown) => new Request(target, { method, headers: { 'content-type': 'application/json', 'x-ftg-actor': `Fahrlehrer-App · ${name}` }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (method === 'GET') {
      if (target.searchParams.has('settings') || target.searchParams.has('candidates')) return getRideAlongs(fwd());
      const own = await ownAppointment(target.searchParams.get('appointmentId') || '');
      return own ? getRideAlongs(fwd()) : denied();
    }
    const body = await request.clone().json().catch(() => ({})) as { id?: string; appointmentId?: string; enabled?: unknown };
    if (body.enabled !== undefined) return denied();
    const appointmentId = body.id ? await rideAlongAppointment(String(body.id)) : String(body.appointmentId || '');
    if (!(await ownAppointment(appointmentId))) return denied();
    return method === 'POST' ? postRideAlong(fwd(body)) : method === 'PUT' ? putRideAlong(fwd(body)) : method === 'DELETE' ? deleteRideAlong(fwd(body)) : denied();
  }
  if(target.pathname==='/api/exam-plans'){
    if(method!=='GET')return denied('Prüfungsplanungen werden nur in der Verwaltung geändert.');
    return Response.json(await driverExamPlans({id:staff.id,name}),{headers:{'Cache-Control':'no-store'}});
  }
  if(target.pathname.startsWith('/api/exam-plans/'))return denied('Praktische Prüflisten sind schreibgeschützt.');
  if(target.pathname==='/api/mobile/push'){
    // Push-Benachrichtigungen (z. B. Montags-Erinnerung Prüfungsanforderung) für dieses Gerät.
    const raw=rawDb(),deviceId=(device as {id?:string}).id||'';
    if(!deviceId)return denied('Nur auf dem verbundenen Gerät möglich.');
    if(method==='GET'){const {publicKey}=await vapidKeys(raw);const n=await raw.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE device_id=?').bind(deviceId).first<{n:number}>();return Response.json({publicKey,subscribed:(n?.n||0)>0},{headers:{'Cache-Control':'no-store'}});}
    const body=await request.clone().json().catch(()=>({})) as {action?:string;subscription?:{endpoint?:string;keys?:{p256dh?:string;auth?:string}}};
    if(body.action==='subscribe'){
      const sub=body.subscription,endpoint=String(sub?.endpoint||''),p256dh=String(sub?.keys?.p256dh||''),auth=String(sub?.keys?.auth||'');
      if(!/^https:\/\/[^\s]{10,1000}$/.test(endpoint)||!/^[A-Za-z0-9_-]{80,100}$/.test(p256dh)||!/^[A-Za-z0-9_-]{16,30}$/.test(auth))return denied('Ungültige Push-Anmeldung.',400);
      await raw.batch([raw.prepare('DELETE FROM push_subscriptions WHERE device_id=? AND endpoint<>?').bind(deviceId,endpoint),raw.prepare('INSERT INTO push_subscriptions(endpoint,staff_id,device_id,p256dh,auth,user_agent,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET staff_id=excluded.staff_id,device_id=excluded.device_id,p256dh=excluded.p256dh,auth=excluded.auth').bind(endpoint,staff.id,deviceId,p256dh,auth,(request.headers.get('user-agent')||'').slice(0,300),new Date().toISOString())]);
      return Response.json({ok:true,subscribed:true});
    }
    if(body.action==='unsubscribe'){await raw.prepare('DELETE FROM push_subscriptions WHERE device_id=?').bind(deviceId).run();return Response.json({ok:true,subscribed:false});}
    if(body.action==='test'){const r=await testExamRequestPush(raw,staff.id);return Response.json({ok:r.sent>0,...r});}
    return denied('Unbekannte Aktion.',400);
  }

  // Theorieprüfung: Fahrlehrer suchen Schüler (alle Standorte) und tragen sie in freie Plätze ein.
  if(target.pathname==='/api/mobile/theory-exam-students'&&method==='GET'){
    const query=(target.searchParams.get('query')||'').trim().slice(0,120);
    if(query.length<2)return Response.json({students:[]});
    const search=query.split(/\s+/).filter(Boolean).map(part=>or(like(students.firstName,`%${part}%`),like(students.lastName,`%${part}%`),like(students.studentNo,`%${part}%`))!);
    const rows=await db.select({id:students.id,firstName:students.firstName,lastName:students.lastName,studentNo:students.studentNo,licenseClass:students.licenseClass,branch:students.branch,data:students.data}).from(students).where(and(notInArray(students.status,['archiviert']),...search)).orderBy(students.lastName,students.firstName).limit(30);
    return Response.json({students:rows.map(({data,...r})=>{let d:unknown={};try{d=JSON.parse(data||'{}')}catch{}return {...r,examOrderReceived:examOrderReceived(d)};})},{headers:{'Cache-Control':'no-store'}});
  }
  // Praktische Prüfung: Fahrlehrer trägt seinen Fahrschüler auf einem ihm vorgesehenen Platz ein (bzw. wieder aus)
  if(target.pathname==='/api/mobile/practical-exam-booking'&&(method==='POST'||method==='DELETE')){
    try{
      const input=await request.json().catch(()=>({})) as {planId?:unknown;slotId?:unknown;studentId?:unknown;candidateId?:unknown};
      const planId=typeof input.planId==='string'?input.planId:'';
      const plan=await rawDb().prepare('SELECT * FROM exam_plans WHERE id=?').bind(planId).first<any>();
      if(!plan||plan.exam_type!=='praktisch')return denied('Praktische Prüfung nicht gefunden.',404);
      if(plan.status==='abgeschlossen')return denied('Diese Prüfung ist abgeschlossen.',409);
      if(method==='POST'){
        const slotId=typeof input.slotId==='string'?input.slotId:'',studentId=typeof input.studentId==='string'?input.studentId:'';
        let slots:Array<{id:string;instructor?:string}>=[];try{slots=JSON.parse(plan.slots||'[]')}catch{}
        const slot=slots.find(s=>s.id===slotId);
        if(!slot||(slot.instructor||'')!==name)return denied('Auf diesem Platz bist du nicht als Fahrlehrer vorgesehen.');
        const student=await rawDb().prepare('SELECT data FROM students WHERE id=?').bind(studentId).first<{data:string}>();
        let d:unknown={};try{d=JSON.parse(student?.data||'{}')}catch{}
        if(!student||!examOrderReceived(d))return denied('Für diesen Fahrschüler liegt noch kein Prüfauftrag vor.',409);
        const result=await bookExam(planId,[studentId],slotId);
        if(!result.assigned)return denied('Dieser Fahrschüler ist für diesen Prüfungstag schon eingetragen.',409);
        return Response.json({ok:true});
      }
      const candidateId=typeof input.candidateId==='string'?input.candidateId:'';
      const c=await rawDb().prepare('SELECT * FROM exam_plan_candidates WHERE id=? AND plan_id=?').bind(candidateId,planId).first<any>();
      if(!c||c.instructor!==name)return denied('Nur eigene Eintragungen können entfernt werden.');
      if(c.appointment_id)return denied('Der Termin ist schon im Kalender. Bitte das Büro ansprechen.',409);
      const fee=await rawDb().prepare('SELECT status,invoice_id FROM service_entries WHERE id=?').bind('exam-fee-'+candidateId).first<any>();
      if(fee&&(fee.status!=='offen'||fee.invoice_id))return denied('Das Prüfungsentgelt ist schon abgerechnet. Bitte das Büro ansprechen.',409);
      await rawDb().batch([rawDb().prepare('DELETE FROM service_entries WHERE id=?').bind('exam-fee-'+candidateId),rawDb().prepare('DELETE FROM exam_plan_candidates WHERE id=?').bind(candidateId)]);
      return Response.json({ok:true});
    }catch(e){return examFailure(e);}
  }
  if(target.pathname==='/api/mobile/theory-exam-booking'&&(method==='POST'||method==='DELETE')){
    try{
      const input=await request.json().catch(()=>({})) as {planId?:unknown;studentId?:unknown;candidateId?:unknown};
      const planId=typeof input.planId==='string'?input.planId:'';
      const plan=await rawDb().prepare('SELECT * FROM exam_plans WHERE id=?').bind(planId).first<any>();
      if(!plan||plan.exam_type!=='theoretisch')return denied('Theorieprüfung nicht gefunden.',404);
      if(plan.status==='abgeschlossen')return denied('Diese Theorieprüfung ist abgeschlossen.',409);
      if(method==='POST'){
        const studentId=typeof input.studentId==='string'?input.studentId:'';
        const result=await bookTheory(plan,[studentId],{requireExamOrder:true,bookedBy:name});
        if(!result.assigned)return denied('Dieser Schüler ist für diesen Termin schon eingetragen.',409);
        return Response.json(result);
      }
      // Eigene Eintragung wieder entfernen, solange sie nicht in den Kalender übernommen oder abgerechnet ist.
      const candidateId=typeof input.candidateId==='string'?input.candidateId:'';
      const c=await rawDb().prepare('SELECT * FROM exam_plan_candidates WHERE id=? AND plan_id=?').bind(candidateId,planId).first<any>();
      if(!c||c.instructor!==name)return denied('Nur eigene Eintragungen können entfernt werden.');
      if(c.appointment_id)return denied('Der Termin ist schon im Kalender. Bitte das Büro ansprechen.',409);
      const fee=await rawDb().prepare('SELECT status,invoice_id FROM service_entries WHERE id=?').bind('exam-fee-'+candidateId).first<any>();
      if(fee&&(fee.status!=='offen'||fee.invoice_id))return denied('Das Prüfungsentgelt ist schon abgerechnet. Bitte das Büro ansprechen.',409);
      await rawDb().batch([rawDb().prepare('DELETE FROM service_entries WHERE id=?').bind('exam-fee-'+candidateId),rawDb().prepare('DELETE FROM exam_plan_candidates WHERE id=?').bind(candidateId)]);
      return Response.json({ok:true});
    }catch(e){return examFailure(e);}
  }

  if(target.pathname==='/api/mobile/student-access'){
    try {
      if(method==='GET')return Response.json(await readStudentAccess(target.searchParams.get('studentId')||''),{headers:{'Cache-Control':'no-store'}});
      if(method==='POST'){const body=await request.json() as Record<string,unknown>;return Response.json(await sendStudentAccess(String(body.studentId||''),body,name),{headers:{'Cache-Control':'no-store'}});}
      return denied();
    }catch(e){return denied((e as Error).message,409);}
  }
  if(target.pathname === '/api/mobile/theory-qr') {
    const body=method==='GET'?{appointmentId:target.searchParams.get('appointmentId'),action:'list'}:await request.json() as Record<string,unknown>;
    const own=await ownAppointment(String(body.appointmentId||''));
    if(!own||own.type!=='theorie'||!['GET','POST'].includes(method))return denied();
    try{return Response.json(await theoryQr(own.id,String(body.action||'list'),typeof body.studentId==='string'?body.studentId:undefined),{headers:{'Cache-Control':'no-store'}});}catch(e){return denied((e as Error).message,409);}
  }
  const diagramSegment=target.pathname.match(/^\/api\/students\/([^/]+)\/diagram$/)?.[1];
  if(diagramSegment) {
    const id=decodeURIComponent(diagramSegment);
    const grant=ownsStudent(id)?false:Boolean(await rawDb().prepare('SELECT id FROM diagram_grants WHERE student_id=? AND staff_id=?').bind(id,staff.id).first());
    if(!ownsStudent(id)&&!grant)return denied();
    try {
      if(method==='GET') {
        if(target.searchParams.has('shares')){if(grant)return denied();return Response.json(await diagramShares(id));}if(target.searchParams.has('days'))return Response.json(await diagramDayOverview(id));
        const raw=target.searchParams.get('before');let before:{createdAt:string;id:string}|undefined;
        if(raw){const value=JSON.parse(raw);if(typeof value.createdAt!=='string'||typeof value.id!=='string'||value.createdAt.length>40||value.id.length>80)return denied('Ungültige Verlaufsseite.',400);before=value;}
        return Response.json(await readDiagram(id,before),{headers:{'cache-control':'no-store'}});
      }
      if(method==='POST'){const body=await request.json();if(!body||typeof body!=='object'||Array.isArray(body))return denied('Ungültige Eingabe.',400);if((body as Record<string,unknown>).action==='share'){if(grant)return denied();return Response.json(await writeDiagramShare(id,body as Record<string,unknown>,name));}if(grant&&['contact','position'].includes(String((body as Record<string,unknown>).action)))return denied();if((body as Record<string,unknown>).action==='contact')return Response.json(await writeDiagramContact(id,body as Record<string,unknown>));if(['material','material-image','material-remove-image','position'].includes(String((body as Record<string,unknown>).action)))return Response.json(await writeDiagramMaterial(body as Record<string,unknown>,name));if((body as Record<string,unknown>).action==='email-report')return Response.json(await emailDiagramReport(id,body as Record<string,unknown>));if((body as Record<string,unknown>).action==='report')return Response.json(await diagramReport(id,body as Record<string,unknown>,new URL(request.url).origin));return Response.json(await writeDiagram(id,body as Record<string,unknown>,{name,staffId:staff.id,capturedAt}));}
      return denied();
    }catch(e){return diagramFailure(e);}
  }
  if (target.pathname === "/api/logbook") {
    const ownStaff = {id:staff.id,name};
    try {
      if (method === "GET") return Response.json(await readLogbook(target.searchParams.get("month") || new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Berlin"}).slice(0,7),ownStaff));
      if (method === "POST") return await writeLogbook(await request.json(),ownStaff,capturedAt);
      return denied();
    } catch(e) { return Response.json({error:String(e).includes("logbook_conflict") || String(e).includes("UNIQUE") ? "Die Fahrzeugdaten wurden inzwischen geändert. Bitte aktualisieren." : String(e).includes("logbook_disabled") ? "Das Fahrtenbuch wurde ausgeschaltet." : String(e).includes("Failed query") ? "Fahrtenbuch konnte nicht gespeichert werden. Bitte aktualisieren und erneut versuchen." : (e as Error).message},{status:400}); }
  }
  if (method === "GET") {
    if (target.pathname === "/api/mobile/bkf-course-dates") {
      const from = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
      const untilDate = new Date(`${from}T12:00:00Z`); untilDate.setUTCFullYear(untilDate.getUTCFullYear() + 2);
      const to = untilDate.toISOString().slice(0, 10);
      const courses = await db.select({ id: appointments.id, title: appointments.title, appointmentDate: appointments.appointmentDate, startTime: appointments.startTime, endTime: appointments.endTime, branch: appointments.branch, status: appointments.status }).from(appointments).where(and(eq(appointments.type, "kurs"), gte(appointments.appointmentDate, from), lte(appointments.appointmentDate, to), ne(appointments.status, "abgesagt"))).orderBy(asc(appointments.appointmentDate), asc(appointments.startTime));
      return Response.json({ courses }, { headers: { "Cache-Control": "no-store" } });
    }
    if(target.pathname==='/api/diagram-shared'){const rows=await rawDb().prepare("SELECT DISTINCT s.id,s.first_name AS firstName,s.last_name AS lastName,s.student_no AS studentNo FROM diagram_grants g JOIN students s ON s.id=g.student_id WHERE g.staff_id=? AND s.status!='archiviert'").bind(staff.id).all();return Response.json({students:rows.results});}
    if (target.pathname === "/api/mobile/theory-students") {
      const query = (target.searchParams.get("query") || "").trim().slice(0,120);
      const ids = (target.searchParams.get("ids") || "").split(",").filter(Boolean);
      if (ids.length > 100) return denied();
      if (!ids.length && query.length < 2) return Response.json({students:[]});
      const search = query.split(/\s+/).filter(Boolean).map(part => or(like(students.firstName,`%${part}%`),like(students.lastName,`%${part}%`),like(students.studentNo,`%${part}%`))!);
      const rows = await db.select({id:students.id,firstName:students.firstName,lastName:students.lastName,studentNo:students.studentNo,licenseClass:students.licenseClass}).from(students).where(and(notInArray(students.status,["archiviert"]),...(ids.length?[inArray(students.id,ids)]:search))).orderBy(students.lastName,students.firstName).limit(ids.length?100:30);
      return Response.json({students:rows});
    }
    // Prüfungsfahrt: fehlende Fahrstunden-Unterschriften des Schülers bis zum Prüfungstag
    if (target.pathname === "/api/mobile/exam-check") {
      const exam = await ownAppointment(target.searchParams.get("appointmentId") || "");
      if (!exam || exam.type !== "pruefung" || !exam.studentId) return denied();
      return Response.json({ missing: await missingLessonSignatures(exam.studentId, exam.appointmentDate, name) }, { headers: { "Cache-Control": "no-store" } });
    }
    // Hinweis „Ausbildungsvertrag fehlt“ beim Planen einer Fahrstunde (Schalter im Büro)
    if (target.pathname === "/api/mobile/contract-warning") return Response.json({ enabled: await contractWarningEnabled() }, { headers: { "Cache-Control": "no-store" } });
    // Hinweis „Raten ausgeblieben“: eigene Schüler und Schüler aus eigenen Terminen, nur Anzahl und Datum (keine Beträge)
    if (target.pathname === "/api/mobile/installment-arrears") {
      if (!(await installmentAlertsEnabled())) return Response.json({ enabled: false, arrears: [] }, { headers: { "Cache-Control": "no-store" } });
      const own = await db.select({ studentId: appointments.studentId }).from(appointments).where(eq(appointments.instructor, name));
      const ids = [...new Set([...assigned, ...own.map((row) => row.studentId).filter((id): id is string => Boolean(id))])];
      return Response.json({ enabled: true, arrears: await installmentArrears(ids) }, { headers: { "Cache-Control": "no-store" } });
    }
    if (target.pathname === "/api/students") {
      const search = (target.searchParams.get("query") || "").trim().slice(0, 120);
      const adding = target.searchParams.has("excludeInstructorId");
      if (adding && search.length < 2) return Response.json({ students: [] });
      const conditions = adding ? [or(like(students.firstName, `%${search}%`), like(students.lastName, `%${search}%`), like(students.studentNo, `%${search}%`), like(students.phone, `%${search}%`))!, ...(assigned.length ? [notInArray(students.id, assigned)] : [])] : assigned.length ? [inArray(students.id, assigned)] : [];
      if (!adding && !assigned.length) return Response.json({ students: [] });
      const rows = await db.select().from(students).where(and(...conditions, notInArray(students.status, ["archiviert"]))).limit(adding ? 30 : 1000);
      return Response.json({ students: rows.map((s) => ({ id: s.id, studentNo: s.studentNo, firstName: s.firstName, lastName: s.lastName, phone: adding ? "" : s.phone, email: adding ? "" : s.email, branch: s.branch, licenseClass: s.licenseClass, status: s.status, data: (() => { try { const data = JSON.parse(s.data || "{}"); return { licenseClasses: data.licenseClasses || [], contractSignedAt: data.contractSignedAt || "" }; } catch { return { licenseClasses: [], contractSignedAt: "" }; } })(), assignedInstructorIds: adding ? [] : [staff.id] })) });
    }
    if (target.pathname === "/api/appointments") {
      const rows = await db.select().from(appointments).where(eq(appointments.instructor, name));
      const theory = assigned.length ? await db.select().from(appointments).where(and(eq(appointments.examKind, "theoretisch"), inArray(appointments.studentId, assigned))) : [];
      const combined = [...new Map([...rows, ...theory].map((r) => [r.id, r])).values()];
      const attendance: Array<{ appointmentId: string; studentId: string; status: string; signedAt: string }> = [];
      for (let index = 0; index < combined.length; index += 500) attendance.push(...await db.select({ appointmentId: mobileAttendance.appointmentId, studentId: mobileAttendance.studentId, status: mobileAttendance.status, signedAt: mobileAttendance.signedAt }).from(mobileAttendance).where(inArray(mobileAttendance.appointmentId, combined.slice(index, index + 500).map(row => row.id))));
      const attendanceByAppointment = new Map(attendance.map(entry => [`${entry.appointmentId}:${entry.studentId}`, entry]));
      const theoryParticipants = new Map<string, string[]>();
      for (const entry of attendance) if (entry.status === "durchgeführt") theoryParticipants.set(entry.appointmentId, [...(theoryParticipants.get(entry.appointmentId) || []), entry.studentId]);
      return Response.json({ appointments: combined.map(row => {
        // Theorie: Teilnehmer (nur IDs) für „Unterricht nachtragen“ in der Schülerkartei
        if (row.type === "theorie") return { ...row, signatureStatus: "not_required", signedAt: "", participantIds: theoryParticipants.get(row.id) || [] };
        if (row.type !== "fahrstunde") return { ...row, signatureStatus: "not_required", signedAt: "" };
        const record = row.studentId ? attendanceByAppointment.get(`${row.id}:${row.studentId}`) : undefined;
        const notRequired = ["abgesagt", "nicht_erschienen"].includes(row.status) || record?.status === "versäumt";
        return { ...row, signatureStatus: record?.signedAt ? "signed" : notRequired ? "not_required" : "missing", signedAt: record?.signedAt || "" };
      }) });
    }
    if (target.pathname === "/api/staff-activities") return Response.json({ activities: await db.select().from(staffActivities).where(eq(staffActivities.staffId, staff.id)) });
    if (target.pathname === "/api/vehicles") return Response.json({ vehicles: await db.select({ id: vehicles.id, plate: vehicles.plate, status: vehicles.status, transmission: vehicles.transmission, odometer: vehicles.odometer }).from(vehicles) });
    if (target.pathname === "/api/activity-templates") return getTemplates();
    if (target.pathname === "/api/mobile/preferences") return getPreferences(new Request(new URL(`/api/mobile/preferences?staffId=${encodeURIComponent(staff.id)}`, request.url)));
    if (target.pathname === "/api/mobile/attendance") {
      const appointmentId = target.searchParams.get("appointmentId") || "";
      const own = appointmentId ? await ownAppointment(appointmentId) : null;
      if (!own) return denied();
      const result = await getAttendance(new Request(target));
      if (!result.ok) return result;
      const data = await result.json() as { attendance: Array<{ studentId: string }> };
      const attendance = data.attendance.filter((row) => own.type === "theorie" || ownsStudent(row.studentId));
      const participantIds = attendance.map(row=>row.studentId);
      const participants = own.type === "theorie" && participantIds.length ? await db.select({id:students.id,firstName:students.firstName,lastName:students.lastName}).from(students).where(inArray(students.id,participantIds)) : [];
      let priceCents: number | null = null;
      if(own.type === "fahrstunde" && own.studentId) {
        const [student] = await db.select().from(students).where(eq(students.id,own.studentId));
        const price = await resolvePrice(student?.licenseClass || own.licenseClass, serviceCategory(own.lessonKind)||"uebungsfahrt",own.studentId,own.appointmentDate,own.vehicle);
        const minute = (time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));
        const duration = Math.max(0,minute(own.endTime)-minute(own.startTime));
        priceCents = Math.round(price.unitPriceCents*(1+price.taxRate/100)*duration/45);
      }
      return Response.json({attendance,participants,priceCents});
    }
    const detailSegment = target.pathname.match(/^\/api\/students\/([^/]+)\/mobile-summary$/)?.[1];
    if (detailSegment) {
      const id = decodeURIComponent(detailSegment);
      if (!ownsStudent(id)) return denied();
      const [row] = await db.select().from(students).where(eq(students.id, id)).limit(1);
      if (!row) return denied("Fahrschüler nicht gefunden.", 404);
      const data = JSON.parse(row.data || "{}");
      const student = { licenseClass: row.licenseClass, data };
      const [eventResponse, paymentResponse] = await Promise.all([getEvents(new Request(target), context(id)), getPayments(new Request(target), context(id))]);
      const eventData = await eventResponse.json() as { events: ClassEvent[]; unavailable?: boolean };
      if (!paymentResponse.ok || eventData.unavailable) return denied("Schülerübersicht konnte nicht vollständig geladen werden.", 503);
      const account = await paymentResponse.json() as { balanceCents: number; openCents: number; creditCents: number };
      const legacy = transitionOf(data);
      return Response.json({
        contact: { phone: row.phone, email: row.email, address: [data.street, [data.postalCode, data.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") },
        application: {
          trainingType: String(data.trainingType || "").toLocaleLowerCase("de-DE"),
          isConversion: String(data.trainingType || "").toLocaleLowerCase("de-DE") === "umschreibung",
          examOrderReceived: Boolean(String(data.applicationNo || "").trim()),
          examOrderNo: String(data.applicationNo || "").trim(),
        },
        training: studentClasses(student).map(licenseClass => ({ licenseClass, ...classProgress(student, licenseClass, eventData.events) })),
        account: { balanceCents: account.balanceCents, openCents: account.openCents, creditCents: account.creditCents },
        legacy: legacy?.balanceImportId ? { balanceCents: legacy.balanceCents, asOf: legacy.balanceAsOf, closed: legacy.closed } : null
      });
    }
    const paymentSegment = target.pathname.match(/^\/api\/students\/([^/]+)\/payments$/)?.[1];
    const paymentId = paymentSegment ? decodeURIComponent(paymentSegment) : undefined;
    if (paymentId && ownsStudent(paymentId)) {
      const result = await getPayments(new Request(target), context(paymentId));
      if (!result.ok) return result;
      const data = await result.json() as { balanceCents: number; openCents: number; creditCents: number };
      return Response.json({ balanceCents: data.balanceCents, openCents: data.openCents, creditCents: data.creditCents });
    }
    return denied();
  }

  if (!["POST", "PUT", "DELETE"].includes(method)) return denied();
  let body: Record<string, unknown> = {};
  if (method !== "DELETE" || target.pathname === "/api/student-instructors") {
    try { body = await request.json() as Record<string, unknown>; } catch { return denied("Ungültige Eingabe.", 400); }
  }
  if (target.pathname === "/api/student-instructors") {
    const ids = Array.isArray(body.studentIds) ? body.studentIds : [body.studentId];
    if (body.staffId !== staff.id || ids.length > 250 || ids.some((id) => typeof id !== "string" || (method === "DELETE" && !ownsStudent(id)))) return denied();
    return method === "POST" ? assignStudent(forward(body)) : method === "DELETE" ? unassignStudent(forward(body)) : denied();
  }
  if (target.pathname === "/api/mobile/arrival-notification" && method === "POST") {
    if (!['early','here','late'].includes(String(body.kind)) || typeof body.appointmentId !== 'string') return denied('Bitte eine gültige Benachrichtigung wählen.',400);
    const appointment = await ownAppointment(body.appointmentId);
    if (!appointment || !ownsStudent(appointment.studentId)) return denied();
    const notice = await notifyArrival(appointment,staff.id,body.kind as 'early'|'here'|'late');
    return Response.json(notice,{headers:{'Cache-Control':'no-store'}});
  }
  if (target.pathname === "/api/mobile/preferences" && method === "PUT") return body.staffId === staff.id ? putPreferences(forward(body)) : denied();
  if (!(await logbookPreferences(staff.id)).enabled && ("startOdometer" in body || "endOdometer" in body)) { body.startOdometer=0; body.endOdometer=0; }
  const appointmentId = target.pathname.match(/^\/api\/appointments\/([A-Za-z0-9_-]+)$/)?.[1];
  if (target.pathname === "/api/appointments" && method === "POST" || appointmentId && ["PUT", "DELETE"].includes(method)) {
    if (appointmentId) { const existing=await ownAppointment(appointmentId);if(!existing)return denied();if(existing.type==='pruefung')return denied('Prüfungstermine können nur in der Verwaltung geändert oder gelöscht werden.'); }
    if(method==='POST'&&body.type==='pruefung')return denied('Prüfungstermine werden nur in der Verwaltung angelegt.');
    if (method !== "DELETE") {
      if (body.instructor !== undefined && body.instructor !== name && !(body.type === "pruefung" && body.examKind === "theoretisch" && body.instructor === "")) return denied();
      if (body.studentId && !ownsStudent(body.studentId)) return denied();
      if (appointmentId && !body.type && !body.appointmentDate && !body.startTime && !body.endTime) {
        if (Object.keys(body).some((key) => key !== "status")) return denied();
      } else body.instructor = body.type === "pruefung" && body.examKind === "theoretisch" ? "" : name;
    }
    if (method === "POST") {
      const result = await createAppointment(forward(body));
      if (!result.ok || body.type !== "fahrstunde") return result;
      const payload = await result.json() as {ok:boolean;id:string};
      const smsNotification = await notifyNewDrivingAppointment(payload.id, staff.id);
      return Response.json({...payload,smsNotification},{status:result.status});
    }
    return method === "PUT" ? updateAppointment(forward(body), context(appointmentId!)) : deleteAppointment(request, context(appointmentId!));
  }
  const activityId = target.pathname.match(/^\/api\/staff-activities\/([A-Za-z0-9_-]+)$/)?.[1];
  if (target.pathname === "/api/staff-activities" && method === "POST" || activityId && ["PUT", "DELETE"].includes(method)) {
    if (activityId) { const [own] = await db.select({ staffId: staffActivities.staffId }).from(staffActivities).where(eq(staffActivities.id, activityId)).limit(1); if (own?.staffId !== staff.id) return denied(); }
    if (method !== "DELETE" && body.staffId !== staff.id) return denied();
    return method === "POST" ? createActivity(forward(body)) : method === "PUT" ? updateActivity(forward(body), context(activityId!)) : deleteActivity(request, context(activityId!));
  }
  // Praktische Prüfung: Ergebnis + Unterschrift des Schülers (nur eigene Prüfungen)
  if (target.pathname === "/api/mobile/exam-sign" && method === "POST") {
    const own = await ownAppointment(String(body.appointmentId || ""));
    if (!own) return denied();
    const result = await signExam({ appointmentId: own.id, result: String(body.result || ""), studentSignature: String(body.studentSignature || "") }, name);
    return result.ok ? Response.json({ ok: true }) : Response.json({ error: result.error }, { status: result.status });
  }
  // Unterschriebene Fahrstunde löschen: nur eigene, nur mit Begründung, nur solange nicht berechnet.
  // Theorieunterricht löschen: nur eigener; mit Teilnehmern nur mit Begründung (Anrechnungen werden entfernt).
  if (target.pathname === "/api/mobile/lesson-delete-theory" && method === "POST") {
    const own = await ownAppointment(String(body.appointmentId || ""));
    if (!own) return denied();
    const result = await deleteTheoryLesson(own.id, String(body.reason || ""), `Fahrlehrer-App · ${name}`);
    return result.ok ? Response.json({ ok: true }) : Response.json({ error: result.error }, { status: result.status });
  }
  if (target.pathname === "/api/mobile/lesson-delete" && method === "POST") {
    const own = await ownAppointment(String(body.appointmentId || ""));
    if (!own) return denied();
    const result = await deleteSignedLesson(own.id, String(body.reason || ""), `Fahrlehrer-App · ${name}`);
    return result.ok ? Response.json({ ok: true }) : Response.json({ error: result.error }, { status: result.status });
  }
  if (target.pathname === "/api/mobile/attendance") {
    const examRow=await ownAppointment(String(body.appointmentId||''));if(examRow?.type==='pruefung')return denied('Prüfungen werden ausschließlich in der Verwaltung geändert.');
    const appointmentId = String(body.appointmentId || "");
    const own = await ownAppointment(appointmentId);
    if (!own) return denied();
    const ids = method === "PUT" ? body.studentIds : [body.studentId];
    if (!Array.isArray(ids) || ids.length > 100 || ids.some((id) => typeof id !== "string")) return denied();
    if (own.type === "theorie") {
      if (method === "POST" && !ownsStudent(body.studentId)) {
        const [member] = await db.select({id:mobileAttendance.id}).from(mobileAttendance).where(and(eq(mobileAttendance.appointmentId,appointmentId),eq(mobileAttendance.studentId,String(body.studentId)))).limit(1);
        if (!member) return denied();
      }
    } else if (ids.some((id) => !ownsStudent(id))) return denied();
    return method === "PUT" ? putAttendance(forward(body)) : method === "POST" ? postAttendance(forward(body),capturedAt,expectedVersion) : denied();
  }
  return denied();
}

export async function GET(request: Request) { try { return await serveDriverRequest(request); } catch { return denied("Fahrlehrer-Daten nicht verfügbar.", 500); } }
export async function POST(request: Request) { try { return await serveDriverRequest(request); } catch { return denied("Eintrag konnte nicht gespeichert werden.", 500); } }
export async function PUT(request: Request) { try { return await serveDriverRequest(request); } catch { return denied("Eintrag konnte nicht gespeichert werden.", 500); } }
export async function DELETE(request: Request) { try { return await serveDriverRequest(request); } catch { return denied("Eintrag konnte nicht gelöscht werden.", 500); } }
