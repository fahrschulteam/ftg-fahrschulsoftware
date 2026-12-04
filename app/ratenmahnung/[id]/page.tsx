import {eq} from 'drizzle-orm';
import {getDb} from '@/db';
import {appSettings} from '@/db/schema';
import {parseOfficeCase} from '@/lib/rate-office';
import RateLetterPrint from '@/components/rate-letter-print';
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{revision?:string}>}){
 const {id}=await params,{revision='0'}=await searchParams;
 if(!/^\d+$/.test(revision))return <p>Ungültige Fassung.</p>;
 const [record]=await getDb().select().from(appSettings).where(eq(appSettings.key,`rate-office:${id}:${revision}`));
 const letter=[...parseOfficeCase(record?.value).events].reverse().find(e=>e.letter)?.letter;
 return letter?<RateLetterPrint text={letter.text}/>:<p>Kein Mahnungsentwurf vorhanden.</p>;
}
