import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { legacySnapshots } from '@/db/schema';
import { list, obj, str } from '@/lib/full-export';
export async function GET(request:Request){
  try{
    const sourceId=new URL(request.url).searchParams.get('sourceId')||'',db=getDb();
    if(sourceId){const [row]=await db.select({payload:legacySnapshots.payload,linkedId:legacySnapshots.linkedId}).from(legacySnapshots).where(and(eq(legacySnapshots.kind,'vehicle'),eq(legacySnapshots.sourceKey,sourceId))).limit(1);
      if(!row)return Response.json({error:'Fahrzeug nicht gefunden.'},{status:404});
      const raw=obj(JSON.parse(row.payload)),usage=list(raw.Nutzungen),page=Math.max(0,Math.min(10000,Number(new URL(request.url).searchParams.get('page'))||0));
      return Response.json({sourceId,linkedId:row.linkedId,total:usage.length,minutes:usage.reduce((n,v)=>n+(Number(v.DauerInMinuten)||0),0),entries:usage.slice(page*100,(page+1)*100)});
    }
    const snapshots=await db.select({sourceKey:legacySnapshots.sourceKey,linkedId:legacySnapshots.linkedId,payload:legacySnapshots.payload}).from(legacySnapshots).where(eq(legacySnapshots.kind,'vehicle'));
    return Response.json({vehicles:snapshots.map(row=>{const v=obj(JSON.parse(row.payload)),use=list(v.Nutzungen);return {sourceId:row.sourceKey,linkedId:row.linkedId,plate:str(v.Kennzeichen),name:str(v.Bezeichnung),active:v.Aktiv===true,classes:list(v.Klassen),count:use.length,minutes:use.reduce((n,item)=>n+(Number(item.DauerInMinuten)||0),0)};})});
  }catch(error){console.error('legacy vehicles',error);return Response.json({error:'Fahrzeug-Altbestand nicht verfügbar.'},{status:500});}
}
