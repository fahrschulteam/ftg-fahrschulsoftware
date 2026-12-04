import ReceiptMobile from './receipt-mobile';
export const dynamic='force-dynamic';
export const metadata={title:'FTG Beleg-App',manifest:'/manifest-belege.webmanifest',appleWebApp:{capable:true,title:'FTG Belege',statusBarStyle:'default'}};
export default function Page(){return <ReceiptMobile/>;}
