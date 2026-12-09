import {eq} from 'drizzle-orm';
import {getDb} from '@/db';
import {appSettings} from '@/db/schema';
import {parseOfficeCase} from '@/lib/rate-office';
import RateLetterPrint from '@/components/rate-letter-print';
// ?art=erinnerung zeigt die letzte Zahlungserinnerung, sonst die letzte Mahnung.
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{revision?:string;art?:string;plan?:string}>}){
 const {id}=await params,{revision='0',art='',plan=''}=await searchParams;
 if(!/^\d+$/.test(revision))return <p>Ungültige Fassung.</p>;
 const [record]=await getDb().select().from(appSettings).where(eq(appSettings.key,`rate-office:${id}:${revision}`));
 const reminder=art==='erinnerung';
 const letter=[...parseOfficeCase(record?.value).events].reverse().map(e=>e.letter).find(l=>l&&(reminder?l.kind==='reminder':l.kind!=='reminder'));
 const backHref='/?bereich=finanzen&ansicht=installments'+(plan?'&plan='+encodeURIComponent(plan)+'&office=1':'');
 return letter?<RateLetterPrint letter={letter} backHref={backHref}/>:<p>{reminder?'Keine Zahlungserinnerung vorhanden.':'Kein Mahnungsentwurf vorhanden.'}</p>;
}
