import {getDb} from '../../../db';
import {priceCatalog} from '../../../db/schema';
import {ensurePriceCatalog} from '../../../lib/pricing';
import {publicKvaPrices} from '../../../lib/public-kva-prices';
const headers={'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
export async function GET(){try{await ensurePriceCatalog();const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const rows=await getDb().select({profile:priceCatalog.profile,category:priceCatalog.category,grossAmountCents:priceCatalog.grossAmountCents,active:priceCatalog.active,effectiveFrom:priceCatalog.effectiveFrom,updatedAt:priceCatalog.updatedAt}).from(priceCatalog);return Response.json({schemaVersion:1,currency:'EUR',lessonMinutes:45,date,prices:publicKvaPrices(rows,date)},{headers});}catch{return Response.json({error:'Aktuelle Preise sind vorübergehend nicht verfügbar.'},{status:503,headers});}}
