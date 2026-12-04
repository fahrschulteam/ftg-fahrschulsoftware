import {env} from 'cloudflare:workers';
import {headers} from 'next/headers';
import {isOfficeIdentity} from '@/lib/access-policy';
import {receiptFailure,receiptJson,receiptSameOrigin} from '@/lib/employee-receipts';
import {currentScanPolicy,saveScanPolicy,scanPolicyDocument} from '@/lib/receipt-scanning';
import {UserError} from '@/lib/receipt';
export const dynamic='force-dynamic';
async function handle(request:Request){try{const h=await headers(),actor=h.get('oai-authenticated-user-email')||'';if(!isOfficeIdentity(h,env.FTG_ADMIN_EMAILS||''))throw new UserError('Bitte in der Verwaltung anmelden.',401);receiptSameOrigin(request);if(!env.DB)throw new UserError('Die Datenbank ist nicht erreichbar.',503);
 if(request.method==='GET'){const policy=await currentScanPolicy(env.DB);if(new URL(request.url).searchParams.get('document')==='1')return new Response(scanPolicyDocument(policy),{headers:{'Content-Type':'text/html; charset=utf-8','Content-Disposition':'attachment; filename="FTG-Verfahrensstand-ersetzendes-Scannen.html"','Cache-Control':'private, no-store','Content-Security-Policy':"sandbox; default-src 'none'; style-src 'unsafe-inline'"}});return receiptJson({policy});}
 if(request.method==='PUT')return receiptJson({policy:await saveScanPolicy(env.DB,await request.json() as Record<string,unknown>,actor)});throw new UserError('Aktion nicht verfügbar.',405);
}catch(e){return receiptFailure(e);}}
export const GET=handle,PUT=handle;
