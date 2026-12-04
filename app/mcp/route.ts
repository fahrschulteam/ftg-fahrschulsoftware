import {env} from 'cloudflare:workers';
import {isOfficeIdentity} from '@/lib/access-policy';
import {runInstallmentReminders} from '@/lib/installment-reminders';
export async function POST(request:Request){
 if(!isOfficeIdentity(request.headers,env.FTG_ADMIN_EMAILS||''))return Response.json({error:'Nicht autorisiert'},{status:403});
 const rpc=await request.json() as {id?:string|number;method:string;params?:{name?:string;arguments?:{dryRun?:boolean}}};
 let result:unknown;
 if(rpc.method==='server/discover')result={supportedVersions:['2026-07-28'],capabilities:{tools:{}}};
 else if(rpc.method==='tools/list')result={tools:[{name:'check_installment_reminders',description:'Prüft überfällige Raten fünf Tage nach Fälligkeit. Nur bestätigte Vereinbarungen und tagesaktuell geprüfte Zahlungen können E-Mail/SMS auslösen. dryRun=true prüft ohne Versand.',inputSchema:{type:'object',properties:{dryRun:{type:'boolean',default:true}},additionalProperties:false}}]};
 else if(rpc.method==='tools/call'&&rpc.params?.name==='check_installment_reminders'){try{result={content:[{type:'text',text:JSON.stringify(await runInstallmentReminders(rpc.params.arguments?.dryRun!==false))}]};}catch{result={isError:true,content:[{type:'text',text:'Prüfung fehlgeschlagen; kein bestätigter Versand.'}]};}}
 else return Response.json({jsonrpc:'2.0',id:rpc.id??null,error:{code:-32601,message:'Method not found'}});
 return Response.json({jsonrpc:'2.0',id:rpc.id??null,result});
}
