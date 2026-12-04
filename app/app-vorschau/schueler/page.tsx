import StudentPortal from '@/components/student-portal';
import PhoneAppPreview from '@/components/phone-app-preview';
export default async function Page({searchParams}:{searchParams:Promise<{studentId?:string; embedded?:string}>}){
 const {studentId,embedded}=await searchParams;
 if (!studentId) return <p>Bitte zuerst einen Schüler auswählen. <a href="/app-vorschau?typ=schueler">Zur Auswahl</a></p>;
 if (embedded === '1') return <StudentPortal previewId={studentId}/>;
 return <PhoneAppPreview title="Fahrschüler-App" changeHref="/app-vorschau?typ=schueler" changeLabel="Schüler wechseln" src={`/app-vorschau/schueler?studentId=${encodeURIComponent(studentId)}&embedded=1`}/>;
}
