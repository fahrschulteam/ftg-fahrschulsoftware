import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { rawDb } from '@/db';
import { auditActor } from '@/lib/audit-log';
import { isOfficeIdentity, sameOriginMutation } from '@/lib/access-policy';

const normalize = (plate: string) => plate.trim().toUpperCase().replace(/[ .-]+/g,'');
const date = z.string().refine(v=>v==='' || /^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);
const input=z.object({
  rows:z.array(z.object({
    plate:z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9 .-]+$/).transform(s=>s.toUpperCase()),
    brand:z.string().trim().max(80),model:z.string().trim().max(100),
    vehicleType:z.enum(['Pkw','Motorrad','Lkw','Bus','Anhänger','Sonstiges']),
    licenseClasses:z.array(z.string().trim().min(1).max(40)).max(12),
    status:z.enum(['aktiv','inaktiv']),
    fleetSince:date,plannedFleetEnd:date,
  }).strict()).min(1).max(50),
  revision:z.string().regex(/^[0-9a-f]{64}$/).optional(),
}).strict();
type Current={id:string;plate:string;brand:string;model:string;vehicle_type:string;status:string;fleet_since:string;planned_fleet_end:string;updated_at:string};
type Changes={fleetSince:string;plannedFleetEnd:string};
const keySql="replace(replace(replace(upper(trim(plate)),' ',''),'-',''),'.','')";
const clean=(text:string)=>text.trim().toLocaleLowerCase('de-DE');
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

export async function POST(request:Request){
  if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||'') || !sameOriginMutation(request))return response({error:'Nur in der Verwaltung verfügbar.'},403);
  let parsed:ReturnType<typeof input.safeParse>;
  try{const raw=await request.text();if(raw.length>100000)return response({error:'Datei ist zu groß.'},413);parsed=input.safeParse(JSON.parse(raw));}
  catch{return response({error:'Ungültige JSON-Daten.'},400);}
  if(!parsed.success)return response({error:'Bitte Kennzeichen, Hersteller, Modell, Fahrzeugart, Klassen, Status und Bestandsdaten prüfen.'},400);
  const {rows,revision}=parsed.data;
  const keys=rows.map(row=>normalize(row.plate));
  if(keys.some(k=>!/[0-9]/.test(k))||new Set(keys).size!==keys.length)return response({error:'Ungültige oder doppelte Kennzeichen in der Übernahmeliste.'},400);
  const db=rawDb();
  const existing=(await db.prepare('SELECT id,plate,brand,model,vehicle_type,status,fleet_since,planned_fleet_end,updated_at FROM vehicles ORDER BY id').all<Current>()).results;
  const changes=rows.map(row=>{
    const found=existing.filter(e=>normalize(e.plate)===normalize(row.plate));
    const old=found[0];
    const same=found.length===1&&old.brand&&old.model&&clean(old.brand)===clean(row.brand)&&clean(old.model)===clean(row.model)&&old.vehicle_type===row.vehicleType&&old.status===row.status;
    const patch:Changes={fleetSince:same&&!old.fleet_since?row.fleetSince:'',plannedFleetEnd:same&&!old.planned_fleet_end?row.plannedFleetEnd:''};
    return {row,found,patch,kind:!found.length?'add':patch.fleetSince||patch.plannedFleetEnd?'dates':'skip'} as const;
  });
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(changes)));
  const token=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  const preview=changes.map(c=>({plate:c.row.plate,model:[c.row.brand,c.row.model].filter(Boolean).join(' '),status:c.row.status,kind:c.kind,
    fleetSince:c.kind==='add'?c.row.fleetSince:c.patch.fleetSince,plannedFleetEnd:c.kind==='add'?c.row.plannedFleetEnd:c.patch.plannedFleetEnd}));
  if(!revision)return response({revision:token,preview});
  if(revision!==token)return response({error:'Der Bestand wurde geändert. Bitte die Vorschau neu erstellen.'},409);
  const work=changes.filter(c=>c.kind!=='skip');
  if(!work.length)return response({added:0,completed:0});
  const now=new Date().toISOString();
  const commands:D1PreparedStatement[]=[];
  for(const {row,found,patch,kind} of work){
    if(kind==='add'){
      commands.push(db.prepare(`SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM vehicles WHERE ${keySql}=?) THEN 1 ELSE json('vehicle_conflict') END`).bind(normalize(row.plate)));
      commands.push(db.prepare("INSERT INTO vehicles(id,plate,brand,model,vehicle_type,license_classes,transmission,branch,status,odometer,fleet_since,planned_fleet_end,note,created_at,updated_at) VALUES(?,?,?,?,?,?,'Nicht hinterlegt','Nicht hinterlegt',?,0,?,?,?,?,?)").bind(crypto.randomUUID(),row.plate,row.brand,row.model,row.vehicleType,JSON.stringify(row.licenseClasses),row.status,row.fleetSince,row.plannedFleetEnd,'Aus der Verwaltungsapp ergänzt. Getriebe, Standort und Kilometerstand sind dort nicht hinterlegt.',now,now));
    }else{
      const old=found[0];
      commands.push(db.prepare(`SELECT CASE WHEN (SELECT count(*) FROM vehicles WHERE ${keySql}=?)=1 AND EXISTS(SELECT 1 FROM vehicles WHERE id=? AND plate=? AND updated_at=? AND fleet_since=? AND planned_fleet_end=?) THEN 1 ELSE json('vehicle_conflict') END`).bind(normalize(row.plate),old.id,old.plate,old.updated_at,old.fleet_since,old.planned_fleet_end));
      commands.push(db.prepare("UPDATE vehicles SET fleet_since=?,planned_fleet_end=?,updated_at=? WHERE id=?").bind(old.fleet_since||patch.fleetSince,old.planned_fleet_end||patch.plannedFleetEnd,now,old.id));
    }
  }
  const added=work.filter(c=>c.kind==='add').length,completed=work.length-added;
  const eventId=crypto.randomUUID();
  commands.push(db.prepare("INSERT INTO audit_logs(id,entity_type,entity_id,action,summary,details,actor,created_at) VALUES(?,'vehicles',?,'complete_stock',?,?,?,?)").bind(eventId,eventId,`${added} Fahrzeuge ergänzt, ${completed} Bestandsdaten vervollständigt`,JSON.stringify(preview.filter(x=>x.kind!=='skip')),auditActor(request),now));
  try{await db.batch(commands);}
  catch{return response({error:'Die Übernahme wurde nicht gespeichert. Bitte Bestand und Vorschau erneut prüfen.'},409);}
  return response({added,completed});
}
