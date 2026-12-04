export type DiagramPosition={id:string;profile:string;sectionId:string;label:string;archived:number};
export type MaterialLink={name:string;url:string};
export type DiagramMaterial={key:string;info:string;images:string[];locations:MaterialLink[];videos:MaterialLink[];revision:number};
export const materialKey=(profile:string,key:string)=>profile==='b'?key:`${profile}-${key}`;
export function safeLink(value:unknown){if(typeof value!=='string')return '';try{const u=new URL(value);return u.protocol==='https:'?u.href:'';}catch{return '';}}
export function escapeHtml(value:unknown){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));}
export function formatInfo(text:string){return escapeHtml(text).replace(/__([^_\n]+)__/g,'<u>$1</u>').replace(/\*([^*\n]+)\*/g,'<strong>$1</strong>').replace(/_([^_\n]+)_/g,'<em>$1</em>').replace(/~([^~\n]+)~/g,'<s>$1</s>').replace(/\n/g,'<br>');}
