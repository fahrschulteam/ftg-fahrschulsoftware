import {eq} from 'drizzle-orm';
import {getDb,rawDb} from '@/db';
import {staffMembers,vehicles,masterDataReviews,masterDataReviewEvents} from '@/db/schema';
import {recordHash,reviewKey,type MasterReview} from './master-review-contract';
export class ReviewError extends Error{constructor(message:string,public status=400){super(message);}}
export async function listMasterReviews(){const db=getDb();return {reviews:await db.select().from(masterDataReviews),events:await db.select().from(masterDataReviewEvents)};}
export async function saveMasterReview(body:Record<string,unknown>,actor:string){
 const {domain,ftgId,remoteId,state,reason,requestId,sourceHash,sourceCapturedAt,ftgHash,remoteHash}=body;
 if(!['staff','vehicles','locations'].includes(String(domain))||![ftgId,remoteId].every(v=>typeof v==='string'&&v.length>0&&v.length<=10000)||!['confirmed','rejected','deferred','revoked'].includes(String(state))||typeof reason!=='string'||reason.trim().length<3||reason.length>4000||typeof requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(requestId)||![ftgHash,remoteHash,sourceHash].every(h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h))||typeof sourceCapturedAt!=='string'||!Number.isFinite(Date.parse(sourceCapturedAt))||!Number.isSafeInteger(body.expectedRevision)||Number(body.expectedRevision)<0)throw new ReviewError('Kennungen, Datenstand und eine vollständige Begründung prüfen.');
 if(body.checked!==true)throw new ReviewError('Bitte beide Datensätze ausdrücklich prüfen und bestätigen.');
 const requestHash=await recordHash({body,actor}),db=getDb();
 const [existingEvent]=await db.select().from(masterDataReviewEvents).where(eq(masterDataReviewEvents.id,requestId)).limit(1);
 if(existingEvent){if(existingEvent.requestHash!==requestHash)throw new ReviewError('Diese Vorgangskennung wurde bereits anders verwendet.',409);return {ok:true,id:existingEvent.reviewId,revision:existingEvent.revision,repeated:true};}
 let current:unknown;
 if(domain==='staff')[current]=await db.select().from(staffMembers).where(eq(staffMembers.id,String(ftgId))).limit(1);
 else if(domain==='vehicles')[current]=await db.select().from(vehicles).where(eq(vehicles.id,String(ftgId))).limit(1);
 else{const names=['Darme · Hauptstelle','Bramsche (Lingen)','Emsbüren','Dalum','Lingen-City'];const name=names.find(n=>'ftg:branch:'+encodeURIComponent(n)===ftgId);if(name)current={id:ftgId,name,locationType:'schoolBranch'};if(state==='confirmed'&&body.remoteLocationType!=='schoolBranch')throw new ReviewError('Unterschiedliche Standortarten dürfen nicht als dieselbe Zweigstelle bestätigt werden.');}
 if(!current||await recordHash(current)!==ftgHash)throw new ReviewError('FTG-Daten wurden inzwischen geändert. Bitte aktualisieren und erneut prüfen.',409);
 const id=await reviewKey(String(domain),String(ftgId),String(remoteId)),[previous]=await db.select().from(masterDataReviews).where(eq(masterDataReviews.id,id)).limit(1),expected=Number(body.expectedRevision);
 if((previous?.revision||0)!==expected)throw new ReviewError('Die Prüfentscheidung wurde inzwischen geändert. Bitte neu laden.',409);
 if(state==='revoked'&&previous?.state!=='confirmed')throw new ReviewError('Nur eine bestehende Bestätigung kann zurückgenommen werden.',409);
 const now=new Date().toISOString(),revision=expected+1;
 const after={id,domain,ftgId,remoteId,state,ftgHash,remoteHash,sourceHash,sourceCapturedAt,revision,reason,actor,updatedAt:now,mutationId:requestId};
 const values=[domain,ftgId,remoteId,state,ftgHash,remoteHash,sourceHash,sourceCapturedAt,revision,reason,actor,now,requestId];
 const raw=rawDb(),sourceTable=domain==='staff'?'staff_members':domain==='vehicles'?'vehicles':null;
 const guard=sourceTable?`EXISTS (SELECT 1 FROM ${sourceTable} WHERE id=? AND updated_at=?)`:'1=1',guardValues=sourceTable?[ftgId,(current as {updatedAt:string}).updatedAt]:[];
 const change=previous?raw.prepare(`UPDATE master_data_reviews SET domain=?,ftg_id=?,remote_id=?,state=?,ftg_hash=?,remote_hash=?,source_hash=?,source_captured_at=?,revision=?,reason=?,actor=?,updated_at=?,mutation_id=? WHERE id=? AND revision=? AND ${guard}`).bind(...values,id,expected,...guardValues):raw.prepare(`INSERT INTO master_data_reviews (domain,ftg_id,remote_id,state,ftg_hash,remote_hash,source_hash,source_captured_at,revision,reason,actor,updated_at,mutation_id,id) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ${guard}`).bind(...values,id,...guardValues);
 const event=raw.prepare('INSERT INTO master_data_review_events (id,review_id,revision,request_hash,before_state,after_state,actor,created_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM master_data_reviews WHERE id=? AND mutation_id=?)').bind(requestId,id,revision,requestHash,JSON.stringify(previous||null),JSON.stringify(after),actor,now,id,requestId);
 try{await raw.batch([change,event]);}catch(e){if(String(e).includes('UNIQUE'))throw new ReviewError('Eine Kennung ist bereits anderweitig bestätigt oder die Entscheidung wurde parallel geändert. Bitte prüfen.',409);throw e;}
 const [savedEvent]=await db.select().from(masterDataReviewEvents).where(eq(masterDataReviewEvents.id,requestId)).limit(1);
 if(!savedEvent)throw new ReviewError('Die Entscheidung wurde parallel geändert. Bitte neu laden.',409);
 return {ok:true,id,revision};
}
