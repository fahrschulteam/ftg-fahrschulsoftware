import { rawDb } from '@/db';
import { suggestedIntakeDocuments } from '@/lib/intake';
const allowed = new Set(['ausbildungsvertrag','b96-vereinbarung','fahrschulwechsel','bf17-anlage-1','bf17-anlage-2','bf17-anlage-3','kostenuebernahme','ratenzahlung','fahrerlaubnisantrag-emsland','fahrerlaubnisantrag-grafschaft','fahrerlaubnisantrag-stadt-os','fahrerlaubnisantrag-lk-os','fahrerlaubnisantrag-steinfurt']);
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const db = rawDb();
    const student = await db.prepare('SELECT data FROM students WHERE id=?').bind(id).first<{data:string}>();
    if (!student) return Response.json({error:'Schüler nicht gefunden.'},{status:404});
    const row = await db.prepare('SELECT value FROM app_settings WHERE key=?').bind(`intake:${id}`).first<{value:string}>();
    const suggested = suggestedIntakeDocuments(JSON.parse(student.data));
    if (!row) return Response.json({ state: { selected: suggested, done: {}, completedAt: '' } });
    const state = JSON.parse(row.value) as { selected?: string[]; done?: Record<string,string>; completedAt?: string };
    const authority = suggested.find(type => type.startsWith('fahrerlaubnisantrag-'));
    const selected = Array.isArray(state.selected) ? state.selected.filter(type => type !== 'fahrerlaubnisantrag') : [];
    if (!state.completedAt && authority && !selected.some(type => type.startsWith('fahrerlaubnisantrag-'))) selected.push(authority);
    return Response.json({ state: { ...state, selected } });
  } catch { return Response.json({error:'Aufnahmestand konnte nicht geladen werden.'},{status:500}); }
}
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const {id} = await params; const body = await request.json() as {action?:string; selected?:unknown; type:string; done?:boolean; fields?:Record<string,unknown>}; const db = rawDb();
    const student = await db.prepare('SELECT data FROM students WHERE id=?').bind(id).first<{data:string}>();
    if (!student) return Response.json({error:'Schüler nicht gefunden.'},{status:404});
    const now = new Date().toISOString(), key = `intake:${id}`;
    await db.prepare('INSERT OR IGNORE INTO app_settings(key,value,updated_at) VALUES(?,?,?)').bind(key,JSON.stringify({selected:suggestedIntakeDocuments(JSON.parse(student.data)),done:{},completedAt:''}),now).run();
    if (body.action === 'select' && Array.isArray(body.selected) && body.selected.includes('ausbildungsvertrag') && body.selected.every((x: unknown) => typeof x === 'string' && allowed.has(x))) {
      await db.prepare("UPDATE app_settings SET value=json_set(value,'$.selected',json(?),'$.started',1,'$.completedAt',''),updated_at=? WHERE key=?").bind(JSON.stringify([...new Set(body.selected)]),now,key).run();
    } else if (body.action === 'done' && allowed.has(body.type) && typeof body.done === 'boolean') {
      await db.prepare("UPDATE app_settings SET value=json_set(value,?,?,'$.completedAt',''),updated_at=? WHERE key=?").bind(`$.done.${body.type}`,body.done ? now : '',now,key).run();
    } else if (body.action === 'finish') {
      const result = await db.prepare("UPDATE app_settings SET value=json_set(value,'$.completedAt',?),updated_at=? WHERE key=? AND json_array_length(json_extract(value,'$.selected')) > 0 AND NOT EXISTS (SELECT 1 FROM json_each(json_extract(app_settings.value,'$.selected')) d WHERE coalesce(json_extract(app_settings.value,'$.done.' || d.value),'')='')").bind(now,now,key).run();
      if (!result.meta.changes) return Response.json({error:'Bitte alle ausgewählten Unterlagen als bearbeitet bestätigen.'},{status:409});
    } else if (body.action === 'agreement' && ['kostenuebernahme','ratenzahlung'].includes(body.type) && body.fields && typeof body.fields === 'object') {
      const fields = Object.fromEntries(Object.entries(body.fields).filter(([k,v])=>['payer','address','scope','limit','reference','total','deposit','rate','firstDate','note'].includes(k) && typeof v === 'string').map(([k,v])=>[k,String(v).slice(0,2000)]));
      await db.prepare("UPDATE app_settings SET value=json_set(value,?,json(?),?,'','$.completedAt',''),updated_at=? WHERE key=?").bind(`$.agreements.${body.type}`,JSON.stringify(fields),`$.done.${body.type}`,now,key).run();
    } else return Response.json({error:'Ungültige Änderung.'},{status:400});
    return GET(request,{params:Promise.resolve({id})});
  } catch { return Response.json({error:'Aufnahmestand konnte nicht gespeichert werden.'},{status:500}); }
}
