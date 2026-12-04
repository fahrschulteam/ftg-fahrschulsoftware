// Server-only envelope: the raw API key is never included in build output.
export async function serverKey(e:{OPENAI_API_KEY?:string;OPENAI_API_KEY_ENCRYPTED?:string;OPENAI_KEY_WRAPPING_SECRET?:string}):Promise<string|undefined>{
 if(e.OPENAI_API_KEY)return e.OPENAI_API_KEY;
 if(!e.OPENAI_API_KEY_ENCRYPTED||!e.OPENAI_KEY_WRAPPING_SECRET)return undefined;
 const decode=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const wrapped=decode(e.OPENAI_API_KEY_ENCRYPTED);
 const key=await crypto.subtle.importKey('raw',decode(e.OPENAI_KEY_WRAPPING_SECRET),{name:'AES-GCM'},false,['decrypt']);
 const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv:wrapped.slice(0,12)},key,wrapped.slice(12));
 return new TextDecoder().decode(plaintext);
}
