const fs=require('fs'),ts=require('typescript'),assert=require('node:assert/strict');
const compiled=ts.transpileModule(fs.readFileSync('lib/lesson-plan.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const api={};new Function('exports',compiled)(api);
const {plan}=require('../lib/lesson-plan-snapshot.json');
const darme=plan.locations[0];
assert.equal(api.locationForBranch(plan,'Darme · Hauptstelle').id,'darme');
assert.equal(api.locationForBranch(plan,'Bramsche (Lingen)').id,'bramsche');
assert.equal(api.locationForBranch(plan,'Lingen-City').id,'city');
const sept=api.lessonsBetween(plan,darme.arten[0],'2026-09-21','2026-09-30');
assert.deepEqual(sept.map(t=>[t.date,t.topic]),[['2026-09-21','B1'],['2026-09-22','B1'],['2026-09-23','B2'],['2026-09-24',1],['2026-09-28',2],['2026-09-29',3],['2026-09-30',4]]);
const july=api.lessonsBetween(plan,darme.arten[0],'2026-07-06','2026-07-12');
assert.deepEqual(july.map(t=>t.date),['2026-07-06','2026-07-08']);
assert.ok(july.every(t=>t.vacation));
assert.equal(api.lessonsBetween(plan,darme.arten[0],'2026-05-14','2026-05-14').length,0);
assert.equal(api.holidaysForYear(2026)['2026-04-06'],'Ostermontag');
assert.equal(api.berlinToday(new Date('2026-09-19T22:30:00Z')),'2026-09-20');
const source='var THEMEN='+JSON.stringify(plan.topics)+';var ZYKLEN='+JSON.stringify(plan.cycles)+';var FERIEN='+JSON.stringify(plan.holidays)+';var STANDORTE='+JSON.stringify(plan.locations)+';';
assert.equal(JSON.stringify(api.parseLessonPlan(source)),JSON.stringify(plan));
assert.throws(()=>api.parseLessonPlan(source.replace('var THEMEN=', 'var THEMEN=runCode();')));
assert.throws(()=>api.parseLessonPlan(source.replace('var STANDORTE=', 'var STANDORTE=[]; ignored=')));
console.log('Source parser, five locations, observed topic sequence, holidays, vacation rules and Berlin date passed.');
// Check the route's live-data and explicit fallback paths without executing remote scripts.
const routeCode=ts.transpileModule(fs.readFileSync('app/api/lesson-plan/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
async function routeWith(fetcher) {
 const result={};new Function('exports','require','fetch',routeCode)(result,(name)=>name.includes('snapshot')?{default:require('../lib/lesson-plan-snapshot.json')}:api,fetcher);
 return (await result.GET()).json();
}
(async()=>{
 const live=await routeWith(async()=>new Response(source));assert.equal(live.fallback,false);assert.equal(live.plan.locations.length,5);
 const fallback=await routeWith(async()=>{throw Error('Test outage');});assert.equal(fallback.fallback,true);assert.equal(fallback.plan.locations.length,5);
 console.log('Live response and labelled fallback passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});

