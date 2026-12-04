import AppPreviewPicker from '@/components/app-preview-picker';
export default async function Page({searchParams}:{searchParams:Promise<{typ?:string}>}){
 const {typ}=await searchParams;return <AppPreviewPicker kind={typ==='schueler'?'schueler':'fahrlehrer'}/>;
}
