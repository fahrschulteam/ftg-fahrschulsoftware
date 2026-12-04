const source=require('node:fs').readFileSync('tests/intake.cjs','utf8');
// Reuse the existing isolated SQLite/D1 harness, without unrelated document assertions.
const harness=source.slice(0,source.indexOf('(async()=>{'));
const checks=source.slice(source.indexOf(' const {registrationGroups,'),source.indexOf(' assert.deepEqual(suggestedIntakeDocuments'));
const transfer=source.slice(source.indexOf(' const extra={contractBf17:'),source.indexOf(" let r=await api.POST"));
new Function('require','module','__dirname',harness+'\n(async()=>{'+checks+"\nconst api=load('app/api/registrations/[id]/accept/route.ts');\n"+transfer+"\nconsole.log('BF17 mandatory fields, school change, deselection cleanup and complete transfer into student records passed.');})().catch(error=>{console.error(error);process.exitCode=1});")(require,module,__dirname);
