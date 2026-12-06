import InstructorMobilePage from '@/app/fahrlehrer/instructor-app';
import PhoneAppPreview from '@/components/phone-app-preview';
export default async function Page({searchParams}:{searchParams:Promise<{staffId?:string; embedded?:string}>}){
 const {staffId,embedded}=await searchParams;
 if (!staffId) return <p>Bitte zuerst einen Fahrlehrer auswählen. <a href="/app-vorschau?typ=fahrlehrer">Zur Auswahl</a></p>;
 if (embedded === '1') return <InstructorMobilePage previewStaffId={staffId}/>;
 return <PhoneAppPreview title="Fahrlehrer-App" changeHref="/app-vorschau?typ=fahrlehrer" changeLabel="Fahrlehrer wechseln" src={`/app-vorschau/fahrlehrer?staffId=${encodeURIComponent(staffId)}&embedded=1`}/>;
}
