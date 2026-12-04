import {documentPrintCss} from './document-print';
/** Shared FTG document profile. Dimensions in mm, PDF conversion in points. */
export const DIN5008={width:210,height:297,left:25,right:20,top:20,bottom:20,addressTop:45,addressWidth:80,addressHeight:45,recipientTop:62.7,subjectTop:98.46,fontSize:11};
export const mm=(n:number)=>n*72/25.4;
export function dinDate(iso:string){return /^\d{4}-\d{2}-\d{2}$/.test(iso)?iso.split('-').reverse().join('.'):iso;}
export const dinPopupCss=`
@page {size:A4 portrait;margin:20mm 20mm 20mm 25mm;@bottom-right{content:"Seite " counter(page) " von " counter(pages);font:9pt Arial,sans-serif}}
body{font-family:Arial,Helvetica,sans-serif;font-size:11pt;line-height:1.35;color:#20252b}h1{font-size:16pt}h2{font-size:12pt;break-after:avoid}p,li{orphans:3;widows:3}table{border-collapse:collapse;width:100%;font-size:9pt}thead{display:table-header-group}tr{break-inside:avoid}td,th{overflow-wrap:anywhere}img{max-width:100%}
@media print{body{margin:0;max-width:none}button{display:none!important}}
${documentPrintCss}
`;

export const dinIban=(value:string)=>value.replace(/\s/g,'').match(/.{1,4}/g)?.join(' ')||'';
