import { rawDb } from '@/db';

const dimensions:Record<string,string>={month:'month',metric:'metric',branch:'branch',licenseClass:'license_class',staff:'staff_source_id',vehicle:'vehicle_source_id',label:'label'};
export async function GET(request:Request){
  try {
    const args=new URL(request.url).searchParams;
    const scope=args.get('scope')||'student',group=args.get('group')||'month';
    if(!['student','staff','vehicle'].includes(scope)||!dimensions[group])return Response.json({error:'Ungültiger Berichtsfilter.'},{status:400});
    if(scope==='student'&&group!=='metric'&&!args.get('metric'))return Response.json({error:'Bitte eine Datenart wählen. Leistungen, Rechnungen und Zahlungen dürfen bei Beträgen nicht zusammengezählt werden.'},{status:400});
    const clauses=['source_kind=?'],values:(string|number)[]=[scope];
    for(const [parameter,column] of [['from','month'],['to','month'],['metric','metric'],['branch','branch'],['licenseClass','license_class'],['staff','staff_source_id'],['vehicle','vehicle_source_id']] as const){
      const value=args.get(parameter)?.trim();if(!value)continue;
      if(value.length>120)return Response.json({error:'Filter zu lang.'},{status:400});
      clauses.push(`${column}${parameter==='from'?'>=':parameter==='to'?'<=':'='}?`);values.push(value);
    }
    const column=dimensions[group];
    const sql=`SELECT ${column} AS label, SUM(count) AS count, SUM(minutes) AS minutes, SUM(amount_cents) AS amountCents, SUM(open_cents) AS openCents FROM legacy_metrics WHERE ${clauses.join(' AND ')} GROUP BY ${column} ORDER BY ${column} DESC LIMIT 1000`;
    const result=await rawDb().prepare(sql).bind(...values).all();
    return Response.json({scope,group,rows:result.results||[]});
  }catch(error){console.error('legacy report',error);return Response.json({error:'Altbestandsbericht nicht verfügbar.'},{status:500});}
}
