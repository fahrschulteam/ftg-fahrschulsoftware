export type LessonType = { id: string; label: string; zeit: string; tage: number[]; ferienTage: number[]; anker: string; ankerIdx: number; geprueft: boolean };
export type LessonLocation = { id: string; name: string; adr: string; arten: LessonType[]; ausfall?: string[] };
export type LessonPlan = { topics: Record<string, string>; cycles: Record<string, (string | number)[]>; holidays: string[][]; locations: LessonLocation[] };
export const PLAN_SOURCE = 'https://unterrichtsplan.netlify.app/';

// Parse data literals only. Never execute scripts from the external website.
function literal(source: string, start: number): unknown {
  let i = start;
  function whitespace() {
    while (i < source.length) {
      if (/\s/.test(source[i])) { i++; continue; }
      if (source.slice(i, i + 2) === '/*') { const end = source.indexOf('*/', i + 2); if (end < 0) throw Error('Unclosed comment'); i = end + 2; continue; }
      if (source.slice(i, i + 2) === '//') { const end = source.indexOf('\n', i + 2); i = end < 0 ? source.length : end + 1; continue; }
      break;
    }
  }
  function read(depth = 0): unknown {
    if (depth > 12) throw Error('Data nesting too deep');
    whitespace(); const c = source[i];
    if (c === '"') { const begin = i++; while (i < source.length) { if (source[i] === '\\') { i += 2; continue; } if (source[i++] === '"') return JSON.parse(source.slice(begin, i)); } throw Error('Unclosed string'); }
    if (c === '[' || c === '{') {
      i++; const array: unknown[] = []; const object: Record<string, unknown> = Object.create(null); const close = c === '[' ? ']' : '}';
      whitespace();
      while (source[i] !== close) {
        if (c === '[') array.push(read(depth + 1));
        else {
          whitespace(); let key: string;
          if (source[i] === '"') key = String(read(depth + 1));
          else { const match = /^[a-zA-Z_0-9]+/.exec(source.slice(i)); if (!match) throw Error('Invalid key'); key = match[0]; i += key.length; }
          if (['__proto__', 'constructor', 'prototype'].includes(key)) throw Error('Invalid key');
          whitespace(); if (source[i++] !== ':') throw Error('Missing colon'); object[key] = read(depth + 1);
        }
        whitespace(); if (source[i] === close) break; if (source[i++] !== ',') throw Error('Missing comma'); whitespace();
      }
      i++; return c === '[' ? array : object;
    }
    const match = /^(true|false|-?\d+(?:\.\d+)?)(?=\s|[,}\]])/.exec(source.slice(i));
    if (!match) throw Error('Not a data literal'); i += match[0].length; return JSON.parse(match[0]);
  }
  return read();
}

export function parseLessonPlan(html: string): LessonPlan {
  if (html.length > 500_000) throw Error('Plan too large');
  const extract = (name: string) => { const match = new RegExp('\\bvar\\s+' + name + '\\s*=\\s*').exec(html); if (!match) throw Error('Missing plan data'); return literal(html, match.index + match[0].length); };
  const plan = { topics: extract('THEMEN'), cycles: extract('ZYKLEN'), holidays: extract('FERIEN'), locations: extract('STANDORTE') } as LessonPlan;
  const date = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  if (!plan.topics || typeof plan.topics !== 'object' || !Object.values(plan.topics).every(v => typeof v === 'string')) throw Error('Invalid topics');
  if (!plan.cycles || typeof plan.cycles !== 'object' || !Object.values(plan.cycles).every(v => Array.isArray(v) && v.length > 0 && v.length < 100 && v.every(t => typeof t === 'string' || typeof t === 'number'))) throw Error('Invalid cycles');
  if (!Array.isArray(plan.holidays) || !plan.holidays.length || !plan.holidays.every(v => Array.isArray(v) && v.length === 2 && v.every(date) && v[0] <= v[1])) throw Error('Invalid holidays');
  if (!Array.isArray(plan.locations) || !plan.locations.length || plan.locations.length > 50) throw Error('Invalid locations');
  for (const location of plan.locations) {
    if (![location.id, location.name, location.adr].every(v => typeof v === 'string') || !Array.isArray(location.arten) || !location.arten.length) throw Error('Invalid location');
    for (const kind of location.arten) {
      if (!plan.cycles[kind.id] || typeof kind.label !== 'string' || !/^\d{2}:\d{2}$/.test(kind.zeit) || !date(kind.anker) || !Number.isInteger(kind.ankerIdx) || kind.ankerIdx < 0 || kind.ankerIdx >= plan.cycles[kind.id].length || typeof kind.geprueft !== 'boolean') throw Error('Invalid lesson');
      if (![kind.tage, kind.ferienTage].every(v => Array.isArray(v) && v.every(d => Number.isInteger(d) && d >= 0 && d <= 6))) throw Error('Invalid weekdays');
    }
  }
  return plan;
}

export function berlinToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type)!.value).join('-');
}
export const dateISO = (date: Date) => date.toISOString().slice(0, 10);
export function holidaysForYear(year: number) {
  const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;
  const easter = Date.UTC(year, month - 1, day, 12);
  const result: Record<string, string> = {};
  for (const [offset, name] of [[-2,'Karfreitag'],[1,'Ostermontag'],[39,'Christi Himmelfahrt'],[50,'Pfingstmontag']] as const) result[dateISO(new Date(easter + offset * 86400000))] = name;
  for (const [day, name] of [['01-01','Neujahr'],['05-01','Tag der Arbeit'],['10-03','Tag der Deutschen Einheit'],['10-31','Reformationstag'],['12-24','Heiligabend'],['12-25','1. Weihnachtstag'],['12-26','2. Weihnachtstag'],['12-31','Silvester']]) result[`${year}-${day}`] = name;
  return result;
}
export type Lesson = { date: string; topic: string | number; title: string; time: string; vacation: boolean };
// Gleiche Regeln wie unterrichtsplan.netlify.app (istUnterrichtstag): Feiertage, einmaliger Ausfall je Standort,
// Weihnachtspause 23.12.–03.01. an allen Standorten, in Schulferien nur die Ferien-Wochentage.
export const isYearEndBreak = (iso: string) => { const md = iso.slice(5); return md >= '12-23' || md <= '01-03'; };
export function lessonsBetween(plan: LessonPlan, kind: LessonType, from: string, to: string, location?: Pick<LessonLocation, 'ausfall'>): Lesson[] {
  const cancelled = new Set(Array.isArray(location?.ausfall) ? location!.ausfall.filter(d => typeof d === 'string') : []);
  const out: Lesson[] = [], cycle = plan.cycles[kind.id];
  let index = kind.ankerIdx;
  const end = new Date(to + 'T12:00:00Z');
  const holidayMap: Record<string, string> = {};
  const startYear = Number(kind.anker.slice(0,4)), endYear = end.getUTCFullYear();
  if (!cycle || endYear - startYear > 20) return out;
  for (let year = startYear; year <= endYear; year++) Object.assign(holidayMap, holidaysForYear(year));
  for (const d = new Date(kind.anker + 'T12:00:00Z'); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = dateISO(d), weekday = d.getUTCDay(), vacation = plan.holidays.some(([a,b]) => iso >= a && iso <= b);
    if (!kind.tage.includes(weekday) || holidayMap[iso] || cancelled.has(iso) || isYearEndBreak(iso) || (vacation && !kind.ferienTage.includes(weekday))) continue;
    if (iso >= from) out.push({ date: iso, topic: cycle[index], title: plan.topics[cycle[index]] || String(cycle[index]), time: kind.zeit, vacation });
    index = (index + 1) % cycle.length;
  }
  return out;
}
export function locationForBranch(plan: LessonPlan, branch: string) {
  const key = branch.toLocaleLowerCase('de');
  return plan.locations.find(location => key.includes(location.name.toLocaleLowerCase('de').split(' ')[0]) || key === location.id) || plan.locations[0];
}
