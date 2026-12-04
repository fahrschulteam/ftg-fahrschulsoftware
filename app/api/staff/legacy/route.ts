import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { legacySnapshots } from '@/db/schema';
import { list, obj, str } from '@/lib/full-export';

const groups = [
  ['Fahrstunden','Fahrstunden'],
  ['Theorieunterrichte','Theorieunterrichte'],
  ['SonstigeBeruflicheTaetigkeiten','Sonstige Tätigkeiten'],
  ['Kurseinheiten','Kurseinheiten'],
] as const;
const minutes = (rows: Record<string, unknown>[]) => rows.reduce((sum,row) => sum + (Number(row.DauerInMinuten)||0),0);
export async function GET(request: Request) {
  try {
    const url=new URL(request.url),sourceId=url.searchParams.get('sourceId')||'';
    const db=getDb();
    if(sourceId) {
      const [record]=await db.select({payload:legacySnapshots.payload,linkedId:legacySnapshots.linkedId}).from(legacySnapshots).where(and(eq(legacySnapshots.kind,'staff'),eq(legacySnapshots.sourceKey,sourceId))).limit(1);
      if(!record)return Response.json({error:'Fahrlehrer nicht gefunden.'},{status:404});
      const raw=obj(JSON.parse(record.payload));
      const kind=url.searchParams.get('kind')||'Fahrstunden';
      if(!groups.some(([key])=>key===kind))return Response.json({error:'Unbekannte Tätigkeit.'},{status:400});
      const year=url.searchParams.get('year')||'';
      const entries=list(raw[kind]).filter(row=>!year||str(row.Datum).includes(year));
      const page=Math.max(0,Math.min(10000,Number(url.searchParams.get('page'))||0));
      return Response.json({sourceId,linkedId:record.linkedId,kind,year,total:entries.length,minutes:minutes(entries),entries:entries.slice(page*100,(page+1)*100)});
    }
    const rows=await db.select({sourceKey:legacySnapshots.sourceKey,linkedId:legacySnapshots.linkedId,payload:legacySnapshots.payload}).from(legacySnapshots).where(eq(legacySnapshots.kind,'staff'));
    return Response.json({staff:rows.map(record=>{
      const raw=obj(JSON.parse(record.payload));
      const counts=Object.fromEntries(groups.map(([key])=>[key,{count:list(raw[key]).length,minutes:minutes(list(raw[key]))}]));
      return {sourceId:record.sourceKey,linkedId:record.linkedId,name:[str(raw.Vorname),str(raw.Name)].join(' '),active:raw.Aktiv===true,counts};
    })});
  } catch(error){console.error('staff archive',error);return Response.json({error:'Fahrlehrer-Altbestand nicht verfügbar.'},{status:500});}
}
