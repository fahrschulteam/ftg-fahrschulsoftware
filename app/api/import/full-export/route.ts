import {exportStudentFields} from '@/lib/full-export';
import { and, eq, count } from 'drizzle-orm';
import { getDb } from '@/db';
import { importRuns, legacyInvoices, legacyMetrics, legacyPayments, legacySnapshots, legacyTrainings, legacyVehiclePrices, staffMembers, students, vehicles } from '@/db/schema';
import { cents, iso, key, list, obj, str, trainingSummary, type LegacyRecord } from '@/lib/full-export';
import { buildLegacyMetrics } from '@/lib/legacy-metrics';

const source = 'DEGENER Vollauszug 2.1';
const now = () => new Date().toISOString();
const limit = (v: unknown, max = 250) => str(v).slice(0, max);
const same = (a: string, b: string) => a.trim().toLocaleLowerCase('de-DE').replace(/\s+/g,' ') === b.trim().toLocaleLowerCase('de-DE').replace(/\s+/g,' ');

async function snapshot(runId: string, kind: string, sourceId: unknown, payload: LegacyRecord, linkedId = '') {
  await getDb().insert(legacySnapshots).values({ id: key(kind, sourceId), runId, kind, sourceKey: str(sourceId), linkedId, payload: JSON.stringify(payload), createdAt: now() }).onConflictDoNothing();
}

async function storeMetrics(runId:string,kind:string,raw:LegacyRecord,branch='') {
  const rows=buildLegacyMetrics(runId,kind,raw,branch),db=getDb();
  // D1 limits bound values per statement; each metric has 15 columns.
  for(let index=0;index<rows.length;index+=5)await db.insert(legacyMetrics).values(rows.slice(index,index+5)).onConflictDoNothing();
}

async function studentRecord(runId: string, entry: LegacyRecord) {
  const raw = obj(entry.student), branch = limit(entry.branch, 120), sourceId = str(raw.Id);
  if (!/^\d+$/.test(sourceId) || !str(raw.Name) || !str(raw.Vorname) || !iso(raw.Geburtstag)) { await snapshot(runId,'invalidStudent',sourceId || crypto.randomUUID(),raw); return 'invalid'; }
  const db = getDb(), snapshotId = key('student', sourceId);
  const [existingSnapshot] = await db.select({linkedId:legacySnapshots.linkedId}).from(legacySnapshots).where(eq(legacySnapshots.id,snapshotId)).limit(1);
  if (existingSnapshot) return 'already';
  const birthDate = iso(raw.Geburtstag), firstName = limit(raw.Vorname,120), lastName = limit(raw.Name,120);
  const possible = await db.select({id:students.id,firstName:students.firstName,lastName:students.lastName,data:students.data,licenseClass:students.licenseClass}).from(students).where(eq(students.birthDate,birthDate));
  const matches = possible.filter(p => same(p.firstName,firstName) && same(p.lastName,lastName));
  if (matches.length > 1) { await snapshot(runId,'student',sourceId,raw); return 'conflict'; }
  const id = matches[0]?.id ?? key('student',sourceId);
  if (!matches.length) {
    const {current,classes,byClass} = trainingSummary(raw), address = obj(raw.Adresse);
    const data = { ...exportStudentFields(raw), street:limit(address.Strasse,180), postalCode:limit(address.PLZ,20), city:limit(address.Ort,120), birthPlace:limit(raw.Geburtsort,120), salutation:limit(raw.Anrede,40), driverLicenseNo:limit(raw.Fuehrerscheinnummer,100), legacyStudentNo:limit(raw.Schuelernummer,80), legacySourceId:sourceId, importSource:source, importRunId:runId,
      licenseClasses: classes.length ? [str(current?.Klasse), ...classes.filter(c => c !== str(current?.Klasse))].filter(Boolean) : ['B'], trainingStart:iso(current?.Beginn), contractSignedAt:iso(current?.Vertragsabschluss), contractDateSource:'DEGENER-Export', classTraining:byClass,
      priorLicenses:list(raw.Vorbesitz).map(v => ({licenseClass:str(v.Klasse),acquiredAt:iso(v.Erworben)})) };
    await db.insert(students).values({id, studentNo:`ALT-${sourceId}`, firstName,lastName,birthDate,email:limit(raw.Email,180).toLowerCase(),phone:limit(raw.Telefon,60),branch,licenseClass:str(current?.Klasse)||classes[0]||'B',status:raw.Aktiv===true?'aktiv':'archiviert',source,data:JSON.stringify(data),createdAt:now(),updatedAt:now()}).onConflictDoNothing();
  }
  if (matches.length === 1) {
    const {current,classes,byClass}=trainingSummary(raw), previous=JSON.parse(matches[0].data || '{}') as Record<string,unknown>;
    const currentClasses=Array.isArray(previous.licenseClasses)?previous.licenseClasses.filter((item):item is string=>typeof item==='string'): [matches[0].licenseClass];
    const merged={...previous,...exportStudentFields(raw,previous),licenseClasses:[...new Set([...currentClasses,...classes])],classTraining:exportStudentFields(raw,previous).classTraining||previous.classTraining||byClass,contractSignedAt:previous.contractSignedAt||iso(current?.Vertragsabschluss),legacySourceId:sourceId};
    await db.update(students).set({data:JSON.stringify(merged),updatedAt:now()}).where(eq(students.id,id));
  }
  // Every source item has a stable key; a retry completes an interrupted student.
  const trainings = list(raw.Ausbildungen);
  for (let i=0;i<trainings.length;i++) {
    const t=trainings[i], price=obj(t.AusbildungsPreise), tid=key('training',`${sourceId}:${i}`);
    await db.insert(legacyTrainings).values({id:tid,studentId:id,sourceStudentId:sourceId,licenseClass:limit(t.Klasse,30),trainingType:limit(t.Typ,100),keyNumber:limit(t.Schluesselzahl,80),taxRate:limit(t.Umsatzsteuer,20),applicationType:limit(t.AntragTyp,120),hasPhoto:t.HatBiometrischesPassbild===true,hasFirstAid:t.HatErsteHilfe===true,hasImmediateAid:t.HatSofortmassnahme===true,blocked:t.IstGesperrt===true,startDate:iso(t.Beginn),endDate:iso(t.Ende),contractDate:iso(t.Vertragsabschluss),invoiceRecipient:limit(t.Rechnungsempfaenger,250),priceListName:limit(price.PreislisteBezeichnung,120),basePrice:JSON.stringify(obj(price.Grundbetrag)),trainingProgress:JSON.stringify(obj(t.Ausbildungsstand)),billingProgress:JSON.stringify(obj(t.Abrechnungsstand))}).onConflictDoNothing();
    const vehiclePrices=list(price.Fahrzeugpreise);
    for(let n=0;n<vehiclePrices.length;n++) {const row=vehiclePrices[n];await db.insert(legacyVehiclePrices).values({id:key('vehiclePrice',`${sourceId}:${i}:${n}`),trainingId:tid,studentId:id,vehicleSourceId:str(row.FahrzeugId),licenseClass:limit(row.Klasse,30),prices:JSON.stringify(row)}).onConflictDoNothing();}
  }
  const invoices=list(raw.Rechnungen);
  for(let i=0;i<invoices.length;i++) {const bill=invoices[i];await db.insert(legacyInvoices).values({id:key('invoice',`${sourceId}:${i}`),studentId:id,invoiceNo:limit(bill.Rechnungsnummer,80),issueDate:iso(bill.Rechnungsdatum),amountCents:cents(bill.Betrag),openCents:cents(bill.OffenerBetrag),paid:bill.Bezahlt===true,cancelled:bill.Storniert===true,cancellationReason:limit(bill.Stornogrund,500),correctionNo:limit(bill.Korrekturnummer,80),correctionDate:iso(bill.Korrekturdatum)}).onConflictDoNothing();}
  const payments=list(raw.Zahlungen);
  for(let i=0;i<payments.length;i++) {const p=payments[i];await db.insert(legacyPayments).values({id:key('payment',`${sourceId}:${i}`),studentId:id,bookingDate:iso(p.Datum),amountCents:cents(p.Betrag),description:limit(p.Bezeichnung,300)}).onConflictDoNothing();}
  await storeMetrics(runId,'student',raw,branch);
  await snapshot(runId,'student',sourceId,raw,id);
  return matches.length ? 'matched' : 'created';
}

async function otherRecord(runId: string, kind: string, raw: LegacyRecord) {
  const sourceId=str(raw.Id || raw.Fahrschulnummer || raw.Name);
  if (!sourceId) return 'invalid';
  const db=getDb(), sid=key(kind,sourceId);
  const [prior]=await db.select({id:legacySnapshots.id}).from(legacySnapshots).where(eq(legacySnapshots.id,sid)).limit(1);
  if(prior)return 'already';
  let linked='';
  if(kind==='staff' && raw.Aktiv===true) {
    const existingStaff=await db.select({id:staffMembers.id,firstName:staffMembers.firstName,lastName:staffMembers.lastName}).from(staffMembers).where(eq(staffMembers.lastName,limit(raw.Name,120)));
    linked=existingStaff.find(person=>same(person.firstName,limit(raw.Vorname,120)))?.id||key('staff',sourceId);
    if (!existingStaff.some(person=>person.id===linked)) await db.insert(staffMembers).values({id:linked,employeeNo:`ALT-${sourceId}`,firstName:limit(raw.Vorname,120),lastName:limit(raw.Name,120),role:'Fahrlehrer',email:limit(raw.Email,180),phone:limit(raw.Telefon,60),licenseClasses:JSON.stringify(Array.isArray(raw.Klassen)?raw.Klassen:[]),status:'aktiv',note:`Historischer Datensatz ${sourceId}`,createdAt:now(),updatedAt:now()}).onConflictDoNothing();
  }
  if(kind==='vehicle' && raw.Aktiv===true && str(raw.Kennzeichen)) {
    const [existing]=await db.select({id:vehicles.id}).from(vehicles).where(eq(vehicles.plate,str(raw.Kennzeichen))).limit(1);
    linked=existing?.id||key('vehicle',sourceId);
    if(!existing)await db.insert(vehicles).values({id:linked,plate:limit(raw.Kennzeichen,40),brand:limit(raw.Bezeichnung,120),vehicleType:limit(raw.FahrzeugArt,80)||'Pkw',licenseClasses:JSON.stringify(Array.isArray(raw.Klassen)?raw.Klassen:[]),status:'aktiv',createdAt:now(),updatedAt:now()}).onConflictDoNothing();
  }
  await storeMetrics(runId,kind,raw);
  await snapshot(runId,kind,sourceId,raw,linked);
  return linked?'created':'archived';
}

export async function POST(request:Request) {
  try {
    const input=await request.json() as Record<string,unknown>,mode=str(input.mode),db=getDb();
    if(mode==='start') {
      const meta=obj(input.meta),counts=obj(input.counts);
      if(str(meta.FormatVersion)!=='2.1' || str(input.school)!=='Fahrschulteam Thorsten Gels' || Number(counts.students)<1 || Number(counts.students)>20000) return Response.json({error:'Dieser Export passt nicht zum erwarteten FTG-Format 2.1.'},{status:400});
      const id=crypto.randomUUID();await db.insert(importRuns).values({id,type:'full_export',source,fileName:limit(input.fileName,180),status:'running',totalRows:Number(counts.students),summary:JSON.stringify({meta,counts,created:0,matched:0,conflict:0,invalid:0,already:0,archived:0}),createdAt:now()});return Response.json({runId:id});
    }
    const runId=str(input.runId),[run]=await db.select().from(importRuns).where(eq(importRuns.id,runId)).limit(1);
    if(!run||run.type!=='full_export'||run.status!=='running')return Response.json({error:'Importlauf fehlt oder ist abgeschlossen.'},{status:409});
    if(mode==='finish') {
      const summary=JSON.parse(run.summary||'{}'),expected=obj(summary.counts);
      const actual:Record<string,number>={};
      for(const [kind,field] of [['student','students'],['staff','staff'],['vehicle','vehicles'],['branch','branches']] as const){
        const [record]=await db.select({value:count()}).from(legacySnapshots).where(and(eq(legacySnapshots.runId,runId),eq(legacySnapshots.kind,kind)));
        actual[kind]=record?.value||0;
        if(actual[kind]!==Number(expected[field]))return Response.json({error:`${kind}: ${actual[kind]} von ${expected[field]} Datensätzen übernommen. Bitte Import fortsetzen oder prüfen.`,actual},{status:409});
      }
      await db.update(importRuns).set({status:'completed',completedAt:now(),summary:JSON.stringify({...summary,actual})}).where(eq(importRuns.id,runId));
      return Response.json({ok:true,actual});
    }
    if(mode!=='batch')return Response.json({error:'Unbekannter Importschritt.'},{status:400});
    const kind=str(input.kind),items=list(input.records);
    if(!['student','staff','vehicle','branch'].includes(kind)||items.length<1||items.length>20)return Response.json({error:'Ungültige Teilmenge (maximal 20 Datensätze).'},{status:400});
    const result:Record<string,number>={created:0,matched:0,conflict:0,invalid:0,already:0,archived:0};
    for(const item of items){const outcome=kind==='student'?await studentRecord(runId,item):await otherRecord(runId,kind,item);result[outcome]++;}
    const updated={...JSON.parse(run.summary||'{}')} as Record<string,unknown>;
    for(const [k,n] of Object.entries(result))updated[k]=Number(updated[k]||0)+n;
    await db.update(importRuns).set({summary:JSON.stringify(updated),createdCount:Number(updated.created||0),duplicateCount:Number(updated.matched||0)+Number(updated.conflict||0),invalidCount:Number(updated.invalid||0)}).where(eq(importRuns.id,runId));
    return Response.json({ok:true,result});
  } catch(error){console.error('full-export import',error);return Response.json({error:'Dieser Importabschnitt konnte nicht verarbeitet werden. Er kann erneut versucht werden.'},{status:500});}
}
