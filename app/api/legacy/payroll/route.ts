import { and, eq } from 'drizzle-orm';
import { getDb, rawDb } from '@/db';
import { legacySnapshots } from '@/db/schema';
import { obj, str } from '@/lib/full-export';

export async function GET(request:Request) {
  try {
    const month=new URL(request.url).searchParams.get('month')||'';
    if(!/^\d{4}-\d{2}$/.test(month))return Response.json({error:'Bitte einen Monat auswählen.'},{status:400});
    const result=await rawDb().prepare(`SELECT source_key AS sourceId,
      SUM(CASE WHEN metric='fahrstunde' THEN count ELSE 0 END) AS practiceCount,
      SUM(CASE WHEN metric='fahrstunde' THEN minutes ELSE 0 END) AS practiceMinutes,
      SUM(CASE WHEN metric='theorieunterricht' THEN count ELSE 0 END) AS theoryCount,
      SUM(CASE WHEN metric='theorieunterricht' THEN minutes ELSE 0 END) AS theoryMinutes,
      SUM(CASE WHEN metric='taetigkeit_verguetet' THEN count ELSE 0 END) AS paidOtherCount,
      SUM(CASE WHEN metric='taetigkeit_verguetet' THEN minutes ELSE 0 END) AS paidOtherMinutes,
      SUM(CASE WHEN metric='taetigkeit_unverguetet' THEN count ELSE 0 END) AS unpaidOtherCount,
      SUM(CASE WHEN metric='taetigkeit_unverguetet' THEN minutes ELSE 0 END) AS unpaidOtherMinutes,
      SUM(CASE WHEN metric LIKE 'taetigkeit_%' AND label LIKE '% · Nachweis' THEN minutes ELSE 0 END) AS proofMinutes
      FROM legacy_metrics WHERE source_kind='staff' AND month=? GROUP BY source_key ORDER BY source_key`).bind(month).all<Record<string,string|number>>();
    const rows=[];
    for(const summary of result.results||[]){
      const [snapshot]=await getDb().select({payload:legacySnapshots.payload,linkedId:legacySnapshots.linkedId}).from(legacySnapshots).where(and(eq(legacySnapshots.kind,'staff'),eq(legacySnapshots.sourceKey,String(summary.sourceId)))).limit(1);
      const person=obj(snapshot?JSON.parse(snapshot.payload):{});
      rows.push({...summary,name:[str(person.Vorname),str(person.Name)].join(' '),linkedId:snapshot?.linkedId||''});
    }
    return Response.json({month,rows});
  }catch(error){console.error('legacy payroll',error);return Response.json({error:'Lohnvorbereitung nicht verfügbar.'},{status:500});}
}
