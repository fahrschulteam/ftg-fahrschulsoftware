import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
import {DIN5008,mm,dinDate} from './din-5008';
type Row={entry_no:number;receipt_no:string;entry_date:string;kind:string;amount_cents:number;description:string};
export async function cashEvidencePdf(rows:Row[]){
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold),W=mm(DIN5008.width),H=mm(DIN5008.height),L=mm(DIN5008.left),R=W-mm(DIN5008.right);let page=pdf.addPage([W,H]),y=H-mm(20),count=0;
 const safe=(v:string)=>v.replace(/[^\x20-\x7e\xa0-\xff\u20ac\n]/g,'?');
 function newPage(){if(count)page=pdf.addPage([W,H]);count++;y=H-mm(20);page.drawText('Fahrschulteam Thorsten Gels',{x:L,y,size:11,font:bold});y-=26;page.drawText('Zahlungsnachweis aus FTG',{x:L,y,size:16,font:bold,color:rgb(.75,.08,.15)});y-=30;}
 function line(text:string,size=11){for(const para of safe(text).split('\n')){let current='';for(const word of para.split(/\s+/)){const next=current?current+' '+word:word;if(font.widthOfTextAtSize(word,size)>R-L){if(current){draw(current,size);current='';}for(const ch of word){if(font.widthOfTextAtSize(current+ch,size)>R-L){draw(current,size);current='';}current+=ch;}}else if(current&&font.widthOfTextAtSize(next,size)>R-L){draw(current,size);current=word;}else current=next;}draw(current,size);}}

 function draw(text:string,size:number){if(y<mm(30))newPage();page.drawText(text,{x:L,y,size,font,color:rgb(.13,.15,.17)});y-=15;}
 for(const row of rows){newPage();line('Beleg: '+(row.receipt_no||'FTG-K-'+row.entry_no));line('Zahlungsdatum: '+dinDate(row.entry_date));line((row.kind==='ausgabe'?'Korrektur (Gegenbuchung)':'Bar erhalten')+': '+(row.amount_cents/100).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' EUR');y-=10;line(row.description);y-=15;line('Interne Buchungsnummer: K-'+row.entry_no);line('Dieser Nachweis ist keine Rechnung und kein unterschriebenes Original.');line('Vollständige Angaben stehen in der beigefügten Kontrollliste.');}
 const pages=pdf.getPages();for(const [i,p] of pages.entries())p.drawText('Seite '+(i+1)+' von '+pages.length,{x:R-85,y:mm(12),size:9,font});pdf.setTitle('FTG Zahlungsnachweise');return pdf.save();
}
