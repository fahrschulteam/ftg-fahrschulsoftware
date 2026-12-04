import {verifyImport} from '@/lib/import-verification';
export async function GET(){try{return Response.json(await verifyImport())}catch{return Response.json({error:'Importprüfung konnte nicht ausgeführt werden.'},{status:500})}}
