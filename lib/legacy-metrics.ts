import { cents, iso, key, list, obj, str, type LegacyRecord } from './full-export';
export type Metric = { id:string;runId:string;sourceKind:string;sourceKey:string;month:string;branch:string;licenseClass:string;staffSourceId:string;vehicleSourceId:string;metric:string;label:string;count:number;minutes:number;amountCents:number;openCents:number };
const month = (value:unknown) => iso(str(value).slice(0,10)).slice(0,7);
export function buildLegacyMetrics(runId:string,kind:string,raw:LegacyRecord,branch=''):Metric[] {
  const sourceKey=str(raw.Id || raw.Fahrschulnummer || raw.Name), grouped=new Map<string,Metric>();
  const add=(metric:string,date:unknown,extra:Partial<Metric>={})=>{
    const base={runId,sourceKind:kind,sourceKey,month:month(date),branch,licenseClass:'',staffSourceId:kind==='staff'?sourceKey:'',vehicleSourceId:kind==='vehicle'?sourceKey:'',metric,label:'',count:1,minutes:0,amountCents:0,openCents:0,...extra};
    const id=key('metric',[kind,sourceKey,base.month,base.branch,base.licenseClass,base.staffSourceId,base.vehicleSourceId,metric,base.label].join('|'));
    const prior=grouped.get(id);
    if(prior){prior.count+=base.count;prior.minutes+=base.minutes;prior.amountCents+=base.amountCents;prior.openCents+=base.openCents;}
    else grouped.set(id,{...base,id});
  };
  const duration=(row:LegacyRecord)=>Math.max(0,Number(row.DauerInMinuten)||0);
  if(kind==='staff') {
    for(const row of list(raw.Fahrstunden))add('fahrstunde',row.Datum,{licenseClass:str(row.Klasse),label:'Praxis',minutes:duration(row)});
    for(const row of list(raw.Theorieunterrichte))add('theorieunterricht',row.Datum,{licenseClass:str(row.Klasse),label:'Theorie',minutes:duration(row)});
    for(const row of list(raw.SonstigeBeruflicheTaetigkeiten))add(row.IsVerguetet===false?'taetigkeit_unverguetet':'taetigkeit_verguetet',row.Datum,{label:`Sonstige Tätigkeiten${row.IsVerguetet===false?' · unvergütet':' · vergütet'}${row.IsNachweispflichtig===true?' · Nachweis':''}`,minutes:duration(row)});
    for(const row of list(raw.Kurseinheiten))add('kurseinheit',row.Datum,{label:str(row.Bezeichnung||row.Thema),minutes:duration(row)});
  } else if(kind==='vehicle') {
    for(const row of list(raw.Nutzungen))add('fahrzeugnutzung',row.Datum,{minutes:duration(row)});
  } else if(kind==='student') {
    for(const training of list(raw.Ausbildungen)) {
      const c=str(training.Klasse),progress=obj(training.Ausbildungsstand),billing=obj(training.Abrechnungsstand);
      add('ausbildung',training.Beginn,{licenseClass:c});
      if(training.Vertragsabschluss)add('vertrag',training.Vertragsabschluss,{licenseClass:c});
      for(const [field,metric] of [['Theoriebesuche','theoriebesuch'],['Fahrstunden','fahrstunde'],['Theoriepruefungen','theoriepruefung'],['Praxispruefungen','praxispruefung']] as const)
        for(const row of list(progress[field]))add(metric,row.Datum,{licenseClass:str(row.Klasse)||c,staffSourceId:str(row.FahrlehrerId||row.DozentId),vehicleSourceId:str(row.FahrzeugId),label:str(row.Art||row.Ergebnis),minutes:duration(row)});
      for(const [field,metric] of [['Grundbetraege','grundbetrag'],['Lehrmittel','lehrmittel'],['TuevGebuehren','tuev'],['Vorstellungsentgelte','vorstellung'],['Fahrstunden','fahrstunde_abrechnung'],['Pruefungsfahrten','pruefungsfahrt_abrechnung'],['SonstigeLeistungen','sonstige_leistung']] as const)
        for(const row of list(billing[field]))add(metric,row.Datum,{licenseClass:c,staffSourceId:str(row.FahrlehrerId),label:str(row.Art||row.Bezeichnung),minutes:duration(row),amountCents:cents(row.Betrag)});
    }
    for(const row of list(raw.Rechnungen))add(row.Storniert===true?'rechnung_storniert':'rechnung',row.Rechnungsdatum,{amountCents:cents(row.Betrag),openCents:row.Storniert===true?0:cents(row.OffenerBetrag)});
    for(const row of list(raw.Zahlungen))add('zahlung',row.Datum,{amountCents:cents(row.Betrag)});
    for(const row of list(raw.Notizen))add('notiz',row.ErstelltAm);
    for(const row of list(raw.Vorbesitz))add('vorbesitz',row.Erworben,{licenseClass:str(row.Klasse)});
  }
  return [...grouped.values()];
}
