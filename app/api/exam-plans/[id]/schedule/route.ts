import {scheduleExam,examFailure} from '@/lib/exam-booking';
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;const body=await request.json() as {order?:unknown};return Response.json(await scheduleExam(id,body.order));}catch(e){return examFailure(e);}}
