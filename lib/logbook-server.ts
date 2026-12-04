import { and, asc, desc, eq, like, or, sql } from 'drizzle-orm';
import { getDb, rawDb } from '@/db';
import { logbookDays, logbookCheckpoints, logbookCorrections, vehicleTrips, vehicles } from '@/db/schema';
import { logbookPreferences } from './logbook-policy';
import { checkDay, effectiveTrips } from './logbook-check';

const clean = (v: unknown, max=240) => typeof v === 'string' ? v.trim().slice(0,max) : '';
const categories = new Set(['betrieblich','anfahrt_fahrstunde','rueckfahrt_fahrstunde','wohnung_betrieb','privat','lehrfahrt']);
const datePattern = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
function odometer(value: unknown) { if(value === '' || value == null || !Number.isSafeInteger(Number(value)) || Number(value)<0) throw Error('Bitte einen gültigen tatsächlichen Kilometerstand eintragen.'); return Number(value); }
const berlinDate = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'});
const berlinTime = () => new Date().toLocaleTimeString('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'});

export async function readLogbook(month: string, staff?: {id:string;name:string}) {
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error('Bitte einen gültigen Monat wählen.');
  const db=getDb();
  const days=await db.select().from(logbookDays).where(and(staff?eq(logbookDays.staffId,staff.id):undefined,or(like(logbookDays.tripDate,`${month}-%`),eq(logbookDays.closedAt,'')))).orderBy(asc(logbookDays.tripDate));
  const trips=await db.select().from(vehicleTrips).where(and(staff?or(eq(vehicleTrips.staffId,staff.id),and(eq(vehicleTrips.staffId,''),eq(vehicleTrips.driver,staff.name))):undefined,or(like(vehicleTrips.tripDate,`${month}-%`),sql`EXISTS (SELECT 1 FROM logbook_days d WHERE d.vehicle=${vehicleTrips.vehicle} AND d.trip_date=${vehicleTrips.tripDate} AND d.closed_at='')`))).orderBy(asc(vehicleTrips.tripDate),asc(vehicleTrips.startOdometer));
  const checkpointRows=await db.select({point:logbookCheckpoints}).from(logbookCheckpoints).innerJoin(logbookDays,eq(logbookCheckpoints.dayId,logbookDays.id)).where(and(staff?eq(logbookDays.staffId,staff.id):undefined,or(like(logbookDays.tripDate,`${month}-%`),eq(logbookDays.closedAt,'')))).orderBy(asc(logbookCheckpoints.recordedAt));
  const checkpoints=checkpointRows.map(r=>r.point);
  // Join avoids D1 parameter limits for large monthly exports.
  const revisions=await db.select({correction:logbookCorrections}).from(logbookCorrections).innerJoin(vehicleTrips,eq(logbookCorrections.tripId,vehicleTrips.id)).where(and(staff?or(eq(vehicleTrips.staffId,staff.id),and(eq(vehicleTrips.staffId,''),eq(vehicleTrips.driver,staff.name))):undefined,or(like(vehicleTrips.tripDate,`${month}-%`),sql`EXISTS (SELECT 1 FROM logbook_days d WHERE d.vehicle=${vehicleTrips.vehicle} AND d.trip_date=${vehicleTrips.tripDate} AND d.closed_at='')`))).orderBy(asc(logbookCorrections.createdAt));
  const corrections=revisions.map(r=>r.correction);
  return { days,trips,checkpoints,corrections, effectiveTrips:effectiveTrips(trips,corrections) };
}

export async function writeLogbook(body: Record<string,unknown>, staff: {id:string;name:string}, capturedAt?:string) {
  if(!(await logbookPreferences(staff.id)).enabled) return Response.json({error:'Das Fahrtenbuch ist für diesen Fahrlehrer ausgeschaltet.'},{status:409});
  const db=getDb(), raw=rawDb(); let now=capturedAt||new Date().toISOString();
  const action=clean(body.action,30), id=clean(body.id,80), vehicle=clean(body.vehicle,120);
  if(!/^[A-Za-z0-9:_-]{8,80}$/.test(id)) throw Error('Anfragekennung fehlt. Bitte erneut öffnen.');
  const [car]=await db.select().from(vehicles).where(eq(vehicles.plate,vehicle)).limit(1);
  if(!car) throw Error('Bitte ein gültiges Fahrzeug wählen.');
  const date=clean(body.tripDate,10) || berlinDate();
  if(!datePattern.test(date) || new Date(`${date}T12:00:00Z`).toISOString().slice(0,10)!==date || date>berlinDate()) throw Error('Bitte ein gültiges Datum bis heute wählen.');
  const data=await readLogbook(date.slice(0,7),staff);
  const day=data.days.find(d=>d.vehicle===vehicle&&d.tripDate===date&&d.staffId===staff.id);
  const location=clean(body.location);
  const points=data.checkpoints.filter(p=>p.dayId===day?.id);
  const assertEnabled=raw.prepare("SELECT CASE WHEN COALESCE((SELECT json_extract(value,'$.logbookEnabled') FROM app_settings WHERE key=?),0)=1 THEN 1 ELSE json('logbook_disabled') END").bind(`mobile:${staff.id}`);
  const success=()=>Response.json({ok:true});
  if(action==='start') {
    if(day) return success();
    if(!location) throw Error('Bitte den tatsächlichen Startort angeben.');
    const value=odometer(body.odometer);
    if(value<car.odometer) throw Error(`Der Tagesbeginn liegt unter dem Fahrzeugstand von ${car.odometer} km. Bitte die Angaben mit der Verwaltung klären.`);
    const [open]=await db.select().from(logbookDays).where(and(eq(logbookDays.vehicle,vehicle),eq(logbookDays.closedAt,''))).limit(1);
    if(open) throw Error(`Für ${vehicle} ist noch ein Tagesabschluss offen (${open.driver}, ${open.tripDate}).`);
    const [previousDay]=await db.select().from(logbookDays).where(eq(logbookDays.vehicle,vehicle)).orderBy(desc(logbookDays.openedAt)).limit(1);
    if(previousDay && previousDay.tripDate>date) throw Error('Ein rückdatierter Tagesbeginn vor einem neueren Fahrzeugtag ist nicht möglich. Bitte mit der Verwaltung klären.');
    const previousOdometer=previousDay?car.odometer:null;
    await raw.batch([assertEnabled, raw.prepare("SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM logbook_days WHERE vehicle=? AND closed_at='') THEN 1 ELSE json('logbook_conflict') END").bind(vehicle),raw.prepare('INSERT INTO logbook_days(id,staff_id,driver,vehicle,trip_date,start_odometer,previous_odometer,start_location,opened_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,staff.id,staff.name,vehicle,date,value,previousOdometer,location,now),raw.prepare('INSERT INTO logbook_checkpoints(id,day_id,type,odometer,location,recorded_at,note) VALUES(?,?,?,?,?,?,?)').bind(`${id}:start`,id,'day_start',value,location,now,`Vorheriger Fahrzeugstand: ${car.odometer} km. Abweichungen sind zu klären.`),raw.prepare('UPDATE vehicles SET odometer=?,updated_at=? WHERE plate=? AND odometer<?').bind(value,now,vehicle,value)]);
    return success();
  }
  if(action==='trip' || action==='correct') {
    const sourceTrip=action==='correct'?data.trips.find(t=>t.id===body.tripId&&(t.staffId===staff.id||!t.staffId&&t.driver===staff.name)):undefined;
    if(action==='correct'&&!sourceTrip) throw Error('Eigener Fahrtenbucheintrag wurde nicht gefunden.');
    const previous=sourceTrip?data.effectiveTrips.find(t=>t.id===sourceTrip.id)!:null;
    if(action==='trip'&&!day) throw Error('Bitte zuerst den Tagesbeginn für dieses Fahrzeug erfassen.');
    const start=odometer(body.startOdometer),end=odometer(body.endOdometer),category=clean(body.category,40);
    const startTime=clean(body.startTime,5),endTime=clean(body.endTime,5);
    if(end<start||!categories.has(category)||!timePattern.test(startTime)||!timePattern.test(endTime)||endTime<startTime) throw Error('Bitte Fahrtart, tatsächliche Uhrzeiten und passende Kilometerstände eintragen.');
    const startLocation=clean(body.startLocation),destination=clean(body.destination);
    const purpose=category==='privat'?'Privatfahrt':category==='wohnung_betrieb'?'Wohnung–erste Tätigkeitsstätte':category==='lehrfahrt'?'Lehrfahrt':clean(body.purpose);
    if(!purpose || (!['lehrfahrt','privat','wohnung_betrieb'].includes(category)&&(!startLocation||!destination))) throw Error('Bitte Fahrtzweck, Startort und Ziel vollständig angeben.');
    const patch={tripDate:date,startTime,endTime,startOdometer:start,endOdometer:end,category,purpose,startLocation,destination,note:clean(body.note,1000)};
    if(action==='correct') {
      const reason=clean(body.reason,1000); if(!reason) throw Error('Bitte den Korrekturgrund angeben.');
      if(previous!.tripDate!==date) throw Error('Das Fahrtdatum kann hier nicht geändert werden.');
      if(data.corrections.some(c=>c.id===id)) return success();
      const previousTimestamp=data.corrections.filter(c=>c.tripId===sourceTrip!.id).map(c=>c.createdAt).sort().at(-1); if(previousTimestamp&&now<=previousTimestamp)now=new Date(Date.parse(previousTimestamp)+1).toISOString();
      const revisionCount=data.corrections.filter(c=>c.tripId===sourceTrip!.id).length;
      if(Number(body.revisionCount)!==revisionCount) throw Error('Dieser Eintrag wurde inzwischen korrigiert. Bitte neu öffnen.');
      await raw.batch([assertEnabled,raw.prepare("SELECT CASE WHEN (SELECT count(*) FROM logbook_corrections WHERE trip_id=?)=? THEN 1 ELSE json('logbook_conflict') END").bind(sourceTrip!.id,revisionCount),raw.prepare('INSERT INTO logbook_corrections(id,trip_id,staff_id,driver,before,after,reason,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id,sourceTrip!.id,staff.id,staff.name,JSON.stringify(previous),JSON.stringify({...previous,...patch}),reason,now)]);
      return success();
    }
    if(data.trips.some(t=>t.id===id)) return success();
    // Delayed entries may fill an actual gap; they must not overwrite another trip.
    const all=await db.select().from(vehicleTrips).where(and(eq(vehicleTrips.vehicle,vehicle),eq(vehicleTrips.tripDate,date)));
    const revisions=await db.select({correction:logbookCorrections}).from(logbookCorrections).innerJoin(vehicleTrips,eq(logbookCorrections.tripId,vehicleTrips.id)).where(and(eq(vehicleTrips.vehicle,vehicle),eq(vehicleTrips.tripDate,date)));
    if(effectiveTrips(all,revisions.map(r=>r.correction)).some(t=>t.startOdometer<end&&t.endOdometer>start)) throw Error('Diese Kilometer überschneiden sich mit einer bereits erfassten Fahrt.');
    await raw.batch([assertEnabled,raw.prepare("SELECT CASE WHEN (SELECT count(*) FROM vehicle_trips WHERE vehicle=? AND trip_date=?)=? AND (SELECT count(*) FROM logbook_corrections c JOIN vehicle_trips t ON c.trip_id=t.id WHERE t.vehicle=? AND t.trip_date=?)=? THEN 1 ELSE json('logbook_conflict') END").bind(vehicle,date,all.length,vehicle,date,revisions.length),raw.prepare('INSERT INTO vehicle_trips(id,vehicle,driver,staff_id,trip_date,start_time,end_time,start_odometer,end_odometer,category,purpose,destination,start_location,source,note,locked_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,vehicle,staff.name,staff.id,date,startTime,endTime,start,end,category,purpose,destination,startLocation,'Fahrlehrer-App',patch.note,now,now),raw.prepare('UPDATE vehicles SET odometer=?,updated_at=? WHERE plate=? AND odometer<?').bind(end,now,vehicle,end)]);
    return success();
  }
  if(!day) throw Error('Bitte zuerst den Tagesbeginn erfassen.');
  if(points.some(p=>p.id===id)) return success();
  if(day.closedAt) throw Error('Dieser Tag ist bereits abgeschlossen. Fahrten können nur als sichtbarer Nachtrag ergänzt oder korrigiert werden.');
  const value=odometer(body.odometer); if(!location) throw Error('Bitte den tatsächlichen Standort eintragen.');
  const previousTimestamp=points.map(p=>p.recordedAt).sort().at(-1);if(previousTimestamp&&now<=previousTimestamp)now=new Date(Date.parse(previousTimestamp)+1).toISOString();
  const lastPause=[...points].reverse().find(p=>['pause_start','pause_end'].includes(p.type));
  if(action==='pause_start'&&lastPause?.type==='pause_start') throw Error('Es läuft bereits eine Pause.');
  if(action==='pause_end'&&lastPause?.type!=='pause_start') throw Error('Es ist keine Pause geöffnet.');
  const guardDay=raw.prepare("SELECT CASE WHEN EXISTS(SELECT 1 FROM logbook_days WHERE id=? AND closed_at='') AND (SELECT count(*) FROM logbook_checkpoints WHERE day_id=?)=? AND (SELECT count(*) FROM vehicle_trips WHERE vehicle=? AND trip_date=? AND driver=?)=? AND (SELECT count(*) FROM logbook_corrections c JOIN vehicle_trips t ON c.trip_id=t.id WHERE t.vehicle=? AND t.trip_date=? AND t.driver=?)=? THEN 1 ELSE json('logbook_conflict') END").bind(day.id,day.id,points.length,vehicle,date,staff.name,data.trips.filter(t=>t.vehicle===vehicle&&t.tripDate===date).length,vehicle,date,staff.name,data.corrections.filter(c=>data.trips.some(t=>t.id===c.tripId&&t.vehicle===vehicle&&t.tripDate===date)).length);
  if(action==='close') {
    const check=checkDay({...day,endOdometer:value},data.effectiveTrips,points);
    if(check.issues.some(issue=>!issue.startsWith('Vor Tagesbeginn:'))) return Response.json({error:'Tagesabschluss noch nicht möglich: '+check.issues.join(' '),issues:check.issues},{status:409});
    await raw.batch([assertEnabled,guardDay,raw.prepare('UPDATE logbook_days SET end_odometer=?,end_location=?,closed_at=? WHERE id=? AND closed_at=\'\'').bind(value,location,now,day.id),raw.prepare('INSERT INTO logbook_checkpoints(id,day_id,type,odometer,location,recorded_at,note) VALUES(?,?,?,?,?,?,?)').bind(id,day.id,'day_end',value,location,now,clean(body.note,1000))]);
    return success();
  }
  if(!['pause_start','pause_end'].includes(action)) throw Error('Ungültige Fahrtenbuchaktion.');
  if(value<day.startOdometer) throw Error('Der Kilometerstand liegt unter dem Tagesbeginn.');
  await raw.batch([assertEnabled,guardDay,raw.prepare('INSERT INTO logbook_checkpoints(id,day_id,type,odometer,location,recorded_at,note) VALUES(?,?,?,?,?,?,?)').bind(id,day.id,action,value,location,now,clean(body.note,1000))]);
  return success();
}
