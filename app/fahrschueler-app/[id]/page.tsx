import StudentPortal from '@/components/student-portal';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;let previewId=id;try{previewId=decodeURIComponent(id);}catch{/* bereits dekodiert */}return <StudentPortal previewId={previewId}/>;}
