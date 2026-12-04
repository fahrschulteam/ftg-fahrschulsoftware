import {classData} from './class-training';
export type TrainingDocumentStudent = { id:string; firstName:string; lastName:string; birthDate:string; licenseClass:string; studentNo:string; data:Record<string,unknown> };
export type DocumentValues = Record<string,string>;
export const trainingDocumentTitles:Record<string,string> = {
 'b96-vereinbarung':'B96 · Vereinbarung über die Ausbildung',
 'b96-bescheinigung':'B96 · Teilnahmebescheinigung',
 'b196-dokumentation':'B196 · Dokumentation der Fahrerschulung',
 'b196-bescheinigung':'B196 · Teilnahmebescheinigung',
 'b197-nachweis':'B197 · Nachweis der Schaltausbildung',
 'fahrschulwechsel':'Fahrschulwechsel · Anforderung des Ausbildungsnachweises',
};
export const theoryTopics = ['Fahrer/Beifahrer, Fahrzeug','Besonderes Verhalten beim Motorradfahren','Besondere Schwierigkeiten und Gefahren','Fahrtechnik und Fahrphysik','',''];
export const practiceTopics = ['Einweisung und Gewöhnungsübungen','Fahren eines Slaloms mit Schrittgeschwindigkeit','Abbremsen mit höchstmöglicher Verzögerung','Ausweichen ohne Abbremsen','Ausweichen nach Abbremsen','Slalom','Langer Slalom','Fahren mit Schrittgeschwindigkeit geradeaus','Stopp and Go','Kreisfahrt','','Schulung auf Bundes- oder Landstraße','Schulung auf Autobahnen'];
const str=(v:unknown)=>typeof v==='string'?v:'';
const validDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(new Date(value+'T12:00:00Z').getTime())&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
export function documentApplies(type:string,student:Pick<TrainingDocumentStudent,'licenseClass'|'data'>) {
 if(type==='fahrschulwechsel')return true;
 const values=[student.licenseClass,...(Array.isArray(student.data.licenseClasses)?student.data.licenseClasses:[]),student.data.trainingType,student.data.transmission].map(v=>String(v||'').toUpperCase().replace(/\s+/g,''));
 const code=type.split('-')[0].toUpperCase();return values.some(v=>v.split(/[,;/+]/).includes(code));
}
export type DocumentField={key:string;label:string;type?:'date'|'number'|'checkbox'|'textarea';required?:boolean;options?:string[]};
const f=(key:string,label:string,type?:DocumentField['type'],required=true):DocumentField=>({key,label,type,required});
export function documentFields(type:string,v:DocumentValues={}):DocumentField[]{
 const fields=[f('lastName','Nachname'),f('firstName','Vorname'),f('birthDate','Geburtsdatum','date'),...(type==='fahrschulwechsel'?[]:[f('birthPlace','Geburtsort')])];
 if(!['b197-nachweis','b196-dokumentation','fahrschulwechsel'].includes(type))fields.push(f('street','Straße / Hausnummer'),f('city','Postleitzahl / Ort'));
 if(type==='b96-vereinbarung')fields.push(
  {...f('acquisition','Erwerbsart'),options:['Erweiterung einer vorhandenen Klasse B','Gemeinsamer Erwerb mit Klasse B']},
  f('ownedSince','Klasse B im Besitz seit','date',v.acquisition==='Erweiterung einer vorhandenen Klasse B'),
  f('commissioned','Schulung nach Anlage 7a FeV wird beauftragt','checkbox'),
  {...f('trailer','Anhänger wird bereitgestellt von'),options:['Fahrschule','Fahrschüler/in']},
  f('fee1','Allgemeine Aufwendungen und theoretische Schulung · gesamt brutto in €'),f('fee2','Praktischer Übungsstoff · gesamt brutto in €'),f('fee3','Fahrpraktische Übungen im Realverkehr · gesamt brutto in €'),f('fee4','Lehrmaterial · gesamt brutto in €'),
  f('guardian','Erziehungsberechtigte (bei Minderjährigen)',undefined,false),f('guardianProxy','Erklärung: Vertretung des anderen Erziehungsberechtigten','checkbox',false));
 if(['b96-bescheinigung','b196-bescheinigung','b197-nachweis'].includes(type))fields.push(f('from','Ausbildung von','date'),f('until','Ausbildung bis','date'));
 if(type==='b197-nachweis')fields.push(f('units','Schaltstunden à 45 Minuten','number'),f('testDate','Datum der Kompetenzfeststellung','date'),f('testMinutes','Dauer der Kompetenzfeststellung (Minuten)','number'));
 if(type.startsWith('b196-'))fields.push(f('licenseNumber','Führerscheinnummer',undefined,type==='b196-bescheinigung'),f('licenseIssued','Ausstellungsdatum des Führerscheins','date',type==='b196-dokumentation'));
 if(type==='b196-dokumentation')fields.push(f('vehicle','Schulungsfahrzeug'),f('remarks','Bemerkungen','textarea',false),f('instructor','Bestätigender Fahrlehrer'));
 if(type==='fahrschulwechsel')fields.push(f('previousSchool','Bisherige Fahrschule'),f('previousStreet','Straße / Hausnummer der bisherigen Fahrschule'),f('previousCity','Postleitzahl / Ort der bisherigen Fahrschule'),f('colleague','Ansprechpartner/in der bisherigen Fahrschule'),f('classes','Fahrerlaubnisklasse(n)'),f('guardian','Erziehungsberechtigte (falls erforderlich)',undefined,false));
 return fields;
}
export function initialDocumentValues(type:string,s:TrainingDocumentStudent,events:{kind:string;eventDate:string;durationMinutes:number;quantity:number;result?:string}[]=[]):DocumentValues {
 const d=s.data, saved=(d.trainingDocuments||{}) as Record<string,DocumentValues>;
 const rows=events.filter(e=>e.kind==='b197_schaltung').sort((a,b)=>a.eventDate.localeCompare(b.eventDate));
 const specific=classData(s,type.split('-')[0].toUpperCase());
 const values:DocumentValues={firstName:s.firstName,lastName:s.lastName,birthDate:s.birthDate,birthPlace:str(d.birthPlace),street:[d.street,d.houseNo].filter(Boolean).join(' '),city:[d.postalCode,d.city].filter(Boolean).join(' '),from:specific.trainingStart||'',until:specific.trainingEnd||'',classes:Array.isArray(d.licenseClasses)?d.licenseClasses.join(', '):s.licenseClass,guardian:[d.guardianName,d.guardianName2].filter(Boolean).join(', '),licenseNumber:str(d.licenseNumber),licenseIssued:str(d.licenseIssued),vehicle:'',remarks:'',instructor:''};
 if(type==='b197-nachweis'&&rows.length){values.from=rows[0].eventDate;values.until=rows.at(-1)!.eventDate;values.units=String(rows.reduce((n,e)=>n+(e.durationMinutes>0?e.durationMinutes/45:e.quantity),0));}
 if(type==='b197-nachweis'){const test=events.filter(e=>e.kind==='b197_test'&&e.result==='bestanden').sort((a,b)=>b.eventDate.localeCompare(a.eventDate))[0];if(test){values.testDate=test.eventDate;values.testMinutes=String(test.durationMinutes);}}
 if(type==='b196-dokumentation'){
  theoryTopics.forEach((topic,i)=>{values['t'+i+'topic']=topic});practiceTopics.forEach((topic,i)=>{values['p'+i+'topic']=topic});
 }
 if(type==='b96-vereinbarung'){values.acquisition=str(d.b96Acquisition);values.ownedSince=str(d.ownedSince);values.trailer=str(d.b96Trailer);}
 if(type==='fahrschulwechsel')for(const key of ['previousSchool','previousStreet','previousCity','colleague'])values[key]=str(d[key]);
 const related=saved[type.startsWith('b196-')?'b196-dokumentation':type.startsWith('b96-')?'b96-vereinbarung':'']||{};
 const shared=Object.fromEntries(['firstName','lastName','birthDate','birthPlace','street','city','licenseNumber','licenseIssued'].filter(k=>related[k]).map(k=>[k,related[k]]));
 const profile=(d.trainingDocumentProfile||{}) as DocumentValues;
 return {...values,...shared,...saved[type],...profile};
}
export function cleanDocumentValues(type:string,input:unknown):DocumentValues {
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Ungültige Formularangaben.');
 const allowed=new Set([...documentFields(type).map(f=>f.key),'completed']);
 if(type==='b196-dokumentation'){
  theoryTopics.forEach((_,i)=>['topic','date','note'].forEach(k=>allowed.add('t'+i+k)));
  practiceTopics.forEach((_,i)=>['topic','date0','date1','date2','date3','note','done'].forEach(k=>allowed.add('p'+i+k)));
 }
 return Object.fromEntries(Object.entries(input).filter(([k])=>allowed.has(k)).map(([k,v])=>{if(typeof v!=='string'||v.length>1500)throw Error('Ungültige oder zu lange Formularangabe.');return[k,v.trim()]}));
}
export function documentErrors(type:string,v:DocumentValues,final=true):string[]{
 const errors:string[]=[];
 for(const field of documentFields(type,v)){
  const value=v[field.key]||'';
  if(final&&field.required&&(!value||(field.type==='checkbox'&&value!=='yes')))errors.push(field.label+' fehlt.');
  if(value&&field.options&&!field.options.includes(value))errors.push(field.label+': Bitte eine gültige Auswahl treffen.');
  if(value&&field.type==='date'&&!validDate(value))errors.push(field.label+': Datum prüfen.');
 }
 if(v.from&&v.until&&v.from>v.until)errors.push('Das Ausbildungsende liegt vor dem Beginn.');
 if(final&&type==='b197-nachweis'){
  if(v.units&&(!Number.isFinite(Number(v.units))||Number(v.units)<10))errors.push('Für den Nachweis sind mindestens 10 Schaltstunden à 45 Minuten erforderlich.');
  if(v.testMinutes&&(!Number.isFinite(Number(v.testMinutes))||Number(v.testMinutes)<15))errors.push('Die Kompetenzfeststellung muss mindestens 15 Minuten dauern.');
  if(v.testDate&&v.until&&v.testDate<v.until)errors.push('Die Kompetenzfeststellung darf nicht vor dem Abschluss der Schaltausbildung liegen.');
 }
 if(type==='b96-vereinbarung')for(const key of ['fee1','fee2','fee3','fee4'])if(v[key]&&!/^\d+([.,]\d{1,2})?$/.test(v[key]))errors.push('Bitte gültige nichtnegative Entgelte eingeben.');
 if(final&&type==='b96-vereinbarung'&&validDate(v.birthDate||'')){
  const birthday=new Date(v.birthDate+'T12:00:00'),now=new Date(),adult=new Date(birthday.getFullYear()+18,birthday.getMonth(),birthday.getDate());
  if(adult>now&&!v.guardian)errors.push('Bei Minderjährigen bitte die Erziehungsberechtigten angeben.');
 }
 if(type==='b196-dokumentation')for(const [key,value] of Object.entries(v))if(/^[tp]\d+date\d?$/.test(key)&&value&&!validDate(value))errors.push('Bitte die Durchführungstermine prüfen.');
 if(final&&type!=='b96-vereinbarung'&&type!=='fahrschulwechsel'&&v.completed!=='yes')errors.push('Den erfolgreichen Abschluss vor Ausstellung ausdrücklich bestätigen.');
 if(final&&type==='b196-dokumentation'){
  theoryTopics.slice(0,4).forEach((_,i)=>{if(!v['t'+i+'date'])errors.push('Theorie: Datum für Inhalt '+(i+1)+' fehlt.')});
  practiceTopics.forEach((topic,i)=>{if(topic&&(!v['p'+i+'date0']||v['p'+i+'done']!=='yes'))errors.push('Praxis: '+topic+' ist noch nicht vollständig bestätigt.')});
 }
 return errors;
}
