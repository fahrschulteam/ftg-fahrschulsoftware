import {env} from 'cloudflare:workers';
import QRCode from 'qrcode';
import {isOfficeIdentity} from '@/lib/access-policy';
import {createReceiptPairing,receiptFailure,receiptJson,receiptSameOrigin,setReceiptAccess} from '@/lib/employee-receipts';
import {UserError} from '@/lib/receipt';
import {portalOrigin} from '@/lib/portal-auth';
export const dynamic='force-dynamic';
async function handle(request:Request){try{
 if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||''))throw new UserError('Bitte in der Verwaltung anmelden.',401);receiptSameOrigin(request);const db=env.DB;if(!db)throw new UserError('Die Belegablage ist gerade nicht erreichbar.',503);
 if(request.method==='GET'){
  const staff=await db.prepare("SELECT s.id,s.first_name AS firstName,s.last_name AS lastName,s.status,COALESCE(a.enabled,0) AS enabled,(SELECT COUNT(*) FROM receipt_devices d WHERE d.staff_id=s.id) AS devices FROM staff_members s LEFT JOIN receipt_access a ON a.staff_id=s.id ORDER BY s.last_name,s.first_name").all();return receiptJson({staff:staff.results});
 }
 const body=await request.json() as {staffId?:string;enabled?:boolean;action?:string};if(typeof body.staffId!=='string'||body.staffId.length>200)throw new UserError('Bitte einen Mitarbeiter auswählen.');
 if(request.method==='PUT'){if(typeof body.enabled!=='boolean')throw new UserError('Ungültige Freigabe.');await setReceiptAccess(db,body.staffId,body.enabled);return receiptJson({ok:true});}
 if(request.method==='POST'&&body.action==='pair'){
  const {code,expiresAt}=await createReceiptPairing(db,body.staffId);const connectUrl=new URL('/mitarbeiter-belege',portalOrigin()).href+'#code='+code;
  return receiptJson({connectUrl,expiresAt,qrCode:await QRCode.toDataURL(connectUrl,{width:320,margin:4})});
 }
 throw new UserError('Aktion nicht verfügbar.',405);
}catch(e){return receiptFailure(e);}}
export const GET=handle,PUT=handle,POST=handle;
