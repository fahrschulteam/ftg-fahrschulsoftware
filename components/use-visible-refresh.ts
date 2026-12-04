'use client';
import {useCallback,useEffect,useRef} from 'react';
import {refreshTask} from '@/lib/refresh-task';
export function useVisibleRefresh(task:(signal:AbortSignal)=>Promise<void>,dependencies:readonly unknown[],interval=30000,enabled=true){
 const latest=useRef(task);latest.current=task;
 const runner=useRef<ReturnType<typeof refreshTask>|null>(null);
 useEffect(()=>{if(!enabled)return;const next=refreshTask(signal=>latest.current(signal));runner.current=next;const update=()=>{if(!document.hidden)void next.run().catch(()=>{});};update();const timer=setInterval(update,interval);window.addEventListener('focus',update);window.addEventListener('online',update);document.addEventListener('visibilitychange',update);return()=>{next.dispose();if(runner.current===next)runner.current=null;clearInterval(timer);window.removeEventListener('focus',update);window.removeEventListener('online',update);document.removeEventListener('visibilitychange',update);};},[...dependencies,interval,enabled]);
 return useCallback(()=>runner.current?.run(true)||Promise.resolve(),[]);
}
