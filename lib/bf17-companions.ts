import { PDFDocument } from 'pdf-lib';

export async function bf17CompanionFiles(template: ArrayBuffer | Uint8Array, student: {firstName:string;lastName:string;birthDate:string;data:Record<string,unknown>}) {
  const names = [1,2,3].map(n => String(student.data[`bf17Companion${n}`] || '').trim()).filter(Boolean);
  const files: {name:string;bytes:Uint8Array}[] = [];
  for (const [index,name] of (names.length ? names : ['']).entries()) {
    const pdf = await PDFDocument.load(template), form = pdf.getForm();
    const values = {text01:`${student.lastName}, ${student.firstName}`,text02:student.birthDate ? new Date(`${student.birthDate.slice(0,10)}T12:00:00`).toLocaleDateString('de-DE') : '',text03:String(student.data.birthPlace || ''),text04:name};
    form.getFields().forEach(field=>{try{if('setFontSize' in field)(field as unknown as {setFontSize:(size:number)=>void}).setFontSize(10)}catch{/* Feld ohne Schriftgröße */}});
    Object.entries(values).forEach(([key,value])=>form.getTextField(key).setText(value));
    form.updateFieldAppearances();
    files.push({name:`BF17-Anlage-2-Begleitperson-${index+1}.pdf`,bytes:await pdf.save()});
  }
  return files;
}
