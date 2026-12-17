// Anzeige Datensicherung: Bewertung
const fs=require('fs'),ts=require('typescript'),assert=require('node:assert/strict');
const lib={};new Function('exports','require',ts.transpileModule(fs.readFileSync('lib/backup-status.ts','utf8'),{compilerOptions:{module:1,target:9}}).outputText)(lib,m=>m==='@/db'?{rawDb:()=>null}:require(m));
const now=new Date('2026-12-17T17:00:00Z'), b=[{id:'2026-12-17',completedAt:'2026-12-17T00:40:00Z',bytes:3e8},{id:'2026-12-16',completedAt:'2026-12-16T00:40:00Z',bytes:3e8}];
assert.equal(lib.evaluateBackups([],[],true,now).level,'error');
assert.equal(lib.evaluateBackups([{...b[0],completedAt:'2026-12-15T00:40:00Z'}],[],true,now).level,'error');
assert.equal(lib.evaluateBackups(b,[],true,now).level,'warn');
assert.equal(lib.evaluateBackups(b,[{id:'2026-12-13',at:'2026-12-13T04:33:00Z'}],true,now).level,'warn');
const ok=lib.evaluateBackups(b,[{id:'2026-12-17',at:'2026-12-17T04:33:00Z'}],true,now);assert.equal(ok.level,'ok');assert.equal(ok.backups[0].pickedUpAt,'2026-12-17T04:33:00Z');assert.equal(ok.backups[1].pickedUpAt,'');
console.log('backup-status ok');
