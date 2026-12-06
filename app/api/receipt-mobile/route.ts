import {env} from 'cloudflare:workers';
import {connectReceiptDevice,receiptCookie,receiptDevice,receiptDriverDevice,receiptFailure,receiptHash,receiptJson,receiptSameOrigin,receiptSessionCookie,submitEmployeeReceipt} from '@/lib/employee-receipts';
import {UserError} from '@/lib/receipt';
import {driverReceiptHint,employeeReceiptProofs,ownReceiptProof,receiptProof,receiptProofDocument} from '@/lib/receipt-proof';
export const dynamic='force-dynamic';
async function handle(request:Request){try{
 receiptSameOrigin(request);const action=new URL(request.url).searchParams.get('action'),db=env.DB;if(!db)throw new UserError('Die Belegablage ist gerade nicht erreichbar.',503);
 if(action==='connect'&&request.method==='POST'){const body=await request.json() as {code?:string;name?:string};const token=await connectReceiptDevice(db,body.code,body.name);return receiptJson({ok:true},200,{'Set-Cookie':receiptSessionCookie(token)});}
 if(action==='driver-status'&&request.method==='GET'){
  const token=request.headers.get('authorization')?.replace(/^Bearer\s+/i,'').trim()||'';if(!/^[a-f0-9]{64}$/.test(token))throw new UserError('Fahrlehrer-App nicht verbunden.',401);
  return receiptJson(await driverReceiptHint(db,await receiptHash(token)));
 }
 const driver=request.headers.has('authorization');
 const person=driver?await receiptDriverDevice(db,request):await receiptDevice(db,request);
 if(request.method==='GET'&&(action==='original'||action==='proof')){
  const row=await ownReceiptProof(db,person.staff_id,new URL(request.url).searchParams.get('id')||'');
  if(action==='proof')return new Response(receiptProofDocument(receiptProof(row)),{headers:{'Content-Type':'text/html; charset=utf-8','Content-Disposition':`attachment; filename="FTG-Belegnachweis-${row.id.slice(0,8)}.html"`,'Cache-Control':'private, no-store','Content-Security-Policy':"sandbox; default-src 'none'; style-src 'unsafe-inline'"}});
  if(!row.sourceKey)throw new UserError('Für diese frühere Einreichung ist keine separate Originalkopie vorhanden.',404);
  const object=await env.DOCUMENTS.get(row.sourceKey);if(!object)throw new UserError('Die Originaldatei ist gerade nicht verfügbar.',404);
  return new Response(object.body,{headers:{'Content-Type':row.sourceMime,'Content-Disposition':`inline; filename*=UTF-8''${encodeURIComponent(row.filename)}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':'sandbox'}});
 }
 if(request.method==='GET'){return receiptJson({name:`${person.first_name} ${person.last_name}`.trim(),receipts:await employeeReceiptProofs(db,person.staff_id)});}
 if(action==='logout'&&request.method==='POST'){
  if(driver)throw new UserError('Den Fahrlehrerzugang in der Gerätezuordnung verwalten.',405);
  const token=request.headers.get('cookie')!.split(';').map(x=>x.trim()).find(x=>x.startsWith(receiptCookie+'='))!.slice(receiptCookie.length+1);await db.prepare('DELETE FROM receipt_devices WHERE token_hash=?').bind(await receiptHash(token)).run();return receiptJson({ok:true},200,{'Set-Cookie':receiptSessionCookie('')});
 }
 if(action==='upload'&&request.method==='POST'){
  if(Number(request.headers.get('content-length'))>22*1024*1024)throw new UserError('Der Beleg darf höchstens 10 MB groß sein.',413);
  const form=await request.formData(),file=form.get('file'),original=form.get('original');if(!(file instanceof File))throw new UserError('Bitte einen Beleg auswählen.');
  const result=await submitEmployeeReceipt(db,env.DOCUMENTS,person,file,original instanceof File&&original.size&&original.size<=10*1024*1024?original:undefined);return receiptJson(result,201);
 }
 throw new UserError('Aktion nicht verfügbar.',405);
}catch(e){return receiptFailure(e);}}
export const GET=handle,POST=handle;
