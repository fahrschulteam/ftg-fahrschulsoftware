const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict');
const compiled = ts.transpileModule(fs.readFileSync('lib/bkf-calculator.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const api = {}; new Function('exports', compiled)(api);
const fresh = () => ({ ...api.initialBkfState(), reference: '2026-09-28', start: '2021-09-28' });
const evaluate = state => api.evaluateBkf(state, '2026-09-28');
const own = (state, numbers) => { for (const number of numbers) state.own[number] = { selected: true, date: '2026-06-01' }; return state; };
const external = (knowledge, hours = '7', safety = 'yes') => ({ id: 'test', title: 'Fremdanbieter', date: '2026-06-02', hours, knowledge, safety });
let state = fresh(), result = evaluate(state);
assert.equal(result.recommended.length, 5);
assert.ok(result.plannedChecks.every(check => check.ok));
state.adr = { selected: true, date: '2024-09-28' };
state.animal = { selected: true, date: '2024-09-28' };
result = evaluate(state);
assert.equal(result.hours, 14);
assert.equal(result.recommended.length, 3);
assert.deepEqual(result.recommended.map(module => module.nr), [1, 3, 4]);
assert.equal(result.currentChecks[4].ok, false, 'ADR/Tier do not imply a safety unit');
state = own(fresh(), [1, 3, 4, 5]);
assert.deepEqual(evaluate(state).recommended.map(module => module.nr), [2]);
state = own(fresh(), [1, 2, 3, 4, 5]);
assert.equal(evaluate(state).complete, true);
state = fresh(); state.external = [external(['1.4', '3.1'], '28')];
assert.deepEqual(evaluate(state).recommended.map(module => module.nr), [3]);
state.external[0].hours = '35';
assert.equal(evaluate(state).complete, false, '35 UE alone is insufficient');
assert.deepEqual(evaluate(state).recommended.map(module => module.nr), [3]);
state.external = [external(['1.4', '2.1', '3.1'], '35', 'unknown')];
assert.equal(evaluate(state).complete, false, 'Unknown safety cannot be confirmed');
state.external[0].safety = 'yes';
assert.equal(evaluate(state).complete, true);
state.external[0].hours = '6';
assert.equal(evaluate(state).hours, 0); assert.ok(evaluate(state).errors.length);
state = own(fresh(), [1]); state.own[1].date = '2026-09-29';
assert.equal(evaluate(state).hours, 0, 'Future completed training rejected');
state.own[1].date = '2021-09-27'; assert.equal(evaluate(state).hours, 0);
state.own[1].date = '2021-09-28'; assert.equal(evaluate(state).hours, 7);
state.own[1].date = ''; assert.equal(evaluate(state).provisional, true);
state = fresh(); state.adr = { selected: true, date: '2021-09-28' };
assert.equal(evaluate(state).hours, 7);
state.adr.date = '2021-09-27'; assert.equal(evaluate(state).hours, 0);
state.adr.date = '2026-09-29'; assert.equal(evaluate(state).hours, 0);
state.adr.date = '2026-02-30'; assert.equal(evaluate(state).hours, 0);
assert.equal(api.yearsBefore('2024-02-29', 5), '2019-02-28');
state = fresh(); state.start = '2027-01-01'; assert.ok(evaluate(state).errors.length);
state = own(fresh(), [1]); state.transport = 'D';
assert.deepEqual([...evaluate(state).knowledge], ['1.3', '1.3a', '3.1']);
state = fresh(); state.transport = 'D'; state.external = [external(['1.4', '2.2', '3.7'], '35')];
assert.equal(evaluate(state).complete, true, 'Completed Weiterbildung is cross-class under §5(4)');
assert.deepEqual(api.moduleKnowledge(api.MODULES[4], 'C'), ['2.2']);
assert.deepEqual(api.moduleKnowledge(api.MODULES[4], 'D'), ['2.3']);
// Check minimality against every smaller available combination, for all own-module subsets.
for (let mask = 0; mask < 32; mask++) {
  const numbers = [1,2,3,4,5].filter((_, i) => mask & (1 << i));
  const s = own(fresh(), numbers); const r = evaluate(s);
  assert.equal(r.recommended.length, 5 - numbers.length);
  assert.ok(r.plannedChecks.every(check => check.ok));
}
const courseDates = [
  {id:'late',title:'BKF Modul 3',appointmentDate:'2026-12-01',startTime:'08:00',endTime:'16:00',branch:'Darme',status:'geplant'},
  {id:'early',title:'Gefahrensituationen, Stress und Unfälle',appointmentDate:'2026-11-01',startTime:'08:00',endTime:'16:00',branch:'Lingen',status:'geplant'},
  {id:'cancelled',title:'Modul 3',appointmentDate:'2026-10-20',startTime:'08:00',endTime:'16:00',branch:'Darme',status:'abgesagt'},
  {id:'other',title:'BKF Modul 2',appointmentDate:'2026-10-15',startTime:'08:00',endTime:'16:00',branch:'Darme',status:'geplant'},
];
assert.deepEqual(api.matchingCourseDates(courseDates, api.MODULES[2], 'C', '2026-10-10').map(course => course.id), ['early','late']);
assert.equal(api.courseMatchesModule({title:'Runde 3 · Modul 5P'},api.MODULES[4],'D'),true);
assert.equal(api.courseMatchesModule({title:'Runde 3 · Modul 5P'},api.MODULES[4],'C'),false);
assert.ok(api.bkfSummary(state, evaluate(state)).includes('DEGENER Runde 3'));
console.log('PASS: Runde 3 mapping, calendar matching, ADR/Tier, external knowledge, minimal combinations, date boundaries and cross-class recognition.');
