import StudentPortal from '@/components/student-portal';
import { appIcons } from '@/lib/app-icons';
export const dynamic='force-dynamic';
export const metadata={title:'Meine Fahrschüler-App',manifest:'/manifest-schueler.webmanifest',icons:appIcons('schueler'),appleWebApp:{capable:true,title:'Fahrschulteam',statusBarStyle:'default'}};
export default function Page(){return <StudentPortal/>;}
