import {syncMobileCommand} from '@/lib/mobile-sync-server';
import {serveDriverRequest} from '../driver/route';
export async function POST(request:Request){try{return await syncMobileCommand(request,serveDriverRequest);}catch{return Response.json({error:'Übertragung derzeit nicht verfügbar. Die Daten bleiben auf dem Gerät.'},{status:503});}}
