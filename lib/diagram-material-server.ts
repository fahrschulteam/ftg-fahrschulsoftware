import {env} from 'cloudflare:workers';
import {rawDb} from '@/db';
import {diagramKeys,diagramSections,type DiagramProfile} from './diagram-catalog';
import {materialKey,safeLink,type DiagramPosition,type DiagramMaterial,type MaterialLink} from './diagram-material';
import {DiagramError} from './diagram-server';
export async function writeDiagramMaterial(body:Record<string,unknown>,actor:string){
 const profile=body.profile as DiagramProfile,key=String(body.itemKey||''),action=String(body.action||''),db=rawDb();
 if(!['b','c','d'].includes(profile))throw new DiagramError('Ungültige Vorlage.');
 const positions=(await db.prepare('SELECT id,profile,section_id AS sectionId,label,archived FROM diagram_positions').all<DiagramPosition>()).results;
 if(action==='position'){
  const section=String(body.sectionId||''),label=String(body.label||'').trim(),id=String(body.positionId||'');
  if(!diagramSections[profile].some(s=>s.id===section)||!label||label.length>180)throw new DiagramError('Bitte Bereich und Bezeichnung angeben.');
  if(id){if(!positions.some(p=>p.id===id&&p.profile===profile))throw new DiagramError('Position nicht gefunden.');await db.prepare('UPDATE diagram_positions SET label=?,archived=? WHERE id=? AND profile=?').bind(label,body.archived===true?1:0,id,profile).run();}
  else await db.prepare('INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES(?,?,?,?,?)').bind('e'+crypto.randomUUID(),profile,section,label,new Date().toISOString()).run();
  return {ok:true};
 }
 if(!diagramKeys(profile,positions).some(k=>k===key||k.startsWith(key+'.')))throw new DiagramError('Position nicht gefunden.');
 const mk=materialKey(profile,key),row=await db.prepare('SELECT key,info,images,locations,videos,revision FROM diagram_materials WHERE key=?').bind(mk).first<{key:string;info:string;images:string;locations:string;videos:string;revision:number}>();
 const current:DiagramMaterial=row?{...row,images:JSON.parse(row.images),locations:JSON.parse(row.locations),videos:JSON.parse(row.videos)}:{key:mk,info:'',images:[],locations:[],videos:[],revision:0};
 if(body.revision!==current.revision)throw new DiagramError('Das Material wurde inzwischen geändert. Bitte erneut öffnen.',409);
 let next=current;
 if(action==='material'){
  if(typeof body.info!=='string'||body.info.length>12000)throw new DiagramError('Lerntext ist zu lang.');
  const links=(v:unknown):MaterialLink[]=>{if(!Array.isArray(v)||v.length>20)throw new DiagramError('Maximal 20 Links je Art.');return v.map(l=>{const value=l as MaterialLink,url=safeLink(value.url);if(!url)throw new DiagramError('Bitte vollständige HTTPS-Links angeben.');return {url,name:String(value.name||'').slice(0,160)};});};
  next={...current,info:body.info,locations:links(body.locations),videos:links(body.videos)};
 }else if(action==='material-image'){
  if(current.images.length>=20)throw new DiagramError('Maximal 20 Bilder je Position.');
  const content=typeof body.image==='string'?body.image:'';if(!content||content.length>4_000_000)throw new DiagramError('Das Bild ist zu groß.');
  let bytes:Uint8Array;try{bytes=Uint8Array.from(atob(content),c=>c.charCodeAt(0));}catch{throw new DiagramError('Ungültiges Bild.');}
  if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw new DiagramError('Bitte ein JPEG-Bild auswählen.');
  const bucket=(env as unknown as {DOCUMENTS?:R2Bucket}).DOCUMENTS;if(!bucket)throw new DiagramError('Bildablage nicht verfügbar.',503);
  const id=crypto.randomUUID();await bucket.put('diagram-images/'+id,bytes,{httpMetadata:{contentType:'image/jpeg'}});next={...current,images:[...current.images,'/api/diagram-images/'+id]};
 }else if(action==='material-remove-image'){
  if(typeof body.imageUrl!=='string'||!current.images.includes(body.imageUrl))throw new DiagramError('Bild nicht gefunden.');next={...current,images:current.images.filter(u=>u!==body.imageUrl)};
 }else throw new DiagramError('Ungültige Materialaktion.');
 // Optimistic locking stops one instructor from overwriting a colleague's edit.
 const result=await db.prepare('INSERT INTO diagram_materials(key,info,images,locations,videos,revision,updated_at,actor) VALUES(?,?,?,?,?,1,?,?) ON CONFLICT(key) DO UPDATE SET info=excluded.info,images=excluded.images,locations=excluded.locations,videos=excluded.videos,revision=diagram_materials.revision+1,updated_at=excluded.updated_at,actor=excluded.actor WHERE diagram_materials.revision=?').bind(mk,next.info,JSON.stringify(next.images),JSON.stringify(next.locations),JSON.stringify(next.videos),new Date().toISOString(),actor,current.revision).run();
 if(!result.meta.changes)throw new DiagramError('Das Material wurde inzwischen geändert. Bitte erneut öffnen.',409);
 return {ok:true,revision:current.revision+1,images:next.images};
}
