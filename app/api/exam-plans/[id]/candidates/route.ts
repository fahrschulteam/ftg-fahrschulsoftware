import {bookExam,examFailure} from '@/lib/exam-booking';
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;const body=await request.json() as {studentIds:unknown;slotId?:unknown};return Response.json(await bookExam(id,body.studentIds,typeof body.slotId==='string'?body.slotId:undefined));}catch(e){return examFailure(e);}}
