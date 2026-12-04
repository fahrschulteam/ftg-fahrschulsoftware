// Coalesce timer/focus events; a forced post-save refresh runs once after an active read.
export function refreshTask(task:(signal:AbortSignal)=>Promise<void>,minGap=1200,now=()=>Date.now()){
 let running:Promise<void>|null=null,again=false,disposed=false,last=-Infinity;
 const controller=new AbortController();
 function run(force=false):Promise<void>{
  if(disposed)return Promise.resolve();
  if(running){if(force)again=true;return running;}
  if(!force&&now()-last<minGap)return Promise.resolve();
  running=(async()=>{let failure:unknown;do{again=false;last=now();failure=undefined;try{await task(controller.signal);}catch(e){failure=e;}}while(again&&!disposed);if(failure&&!disposed)throw failure;})().finally(()=>{running=null;});return running;
 }
 return{run,dispose(){disposed=true;again=false;controller.abort();}};
}
