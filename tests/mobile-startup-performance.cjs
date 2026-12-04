const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const code=ts.transpileModule(fs.readFileSync('lib/driver-offline.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
async function check(online,method){
 let activate,calls=0;
 const ready=new Promise(resolve=>activate=resolve);
 const sw={register:async()=>({}),ready,controller:{}};
 const context=vm.createContext({exports:{},navigator:{onLine:online,serviceWorker:sw},window:{location:{pathname:'/fahrlehrer'},dispatchEvent(){}},fetch:async()=>{calls++;return new Response('{}')},Response,URL,Event,setTimeout,clearTimeout});
 vm.runInContext(code,context);
 const request=context.exports.driverOfflineFetch('/api/mobile/driver?path=test',{method});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,online&&method==='GET'?1:0,`${method} online=${online}`);
 activate();await request;assert.equal(calls,1);
}
(async()=>{await check(true,'GET');await check(true,'POST');await check(false,'GET');console.log('PASS: online reads proceed while offline setup waits; writes and offline reads remain protected.');})().catch(e=>{console.error(e);process.exit(1)});
