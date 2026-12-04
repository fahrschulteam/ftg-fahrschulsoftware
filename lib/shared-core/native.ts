import { rawDb } from '@/db';
import { phase, projection } from './service.mjs';
export async function sharedActive(){return (await phase(rawDb()))!=='off';}
export async function sharedIssuer<T extends Record<string, any>>(issuer:T):Promise<T>{
 if(!await sharedActive())return issuer;
 return {...issuer,...(await projection(rawDb())).company};
}
export async function sharedLocations<T extends {locations:any[]}>(plan:T):Promise<T>{
 if(!await sharedActive())return plan;
 const current=await projection(rawDb()),byId=new Map(current.branches.map((b:any)=>[b.key,b]));
 return {...plan,locations:plan.locations.map(location=>{
  const branch:any=byId.get(location.id);return branch?{...location,name:branch.name,adr:branch.street+', '+branch.city}:location;
 })};
}
export async function oldPriceWriteGuard(){return await sharedActive()?Response.json({error:'Bitte Preisstände in Gemeinsame Stammdaten → Preislisten mit neuem Gültigkeitsdatum speichern.',url:'/shared-core/prices.html'},{status:409}):null;}
