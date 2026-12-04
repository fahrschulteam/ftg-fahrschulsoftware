export type EmailAttachment={name:string;content:string};
export const attachmentLimit=5*1024*1024;
export function validateEmailAttachments(value:unknown):EmailAttachment[]{
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>5)throw Error('Maximal 5 Anhänge mit zusammen 5 MB auswählen.');
 let total=0;
 return value.map(item=>{
  if(!item||typeof item.name!=='string'||typeof item.content!=='string')throw Error('Ungültiger Anhang.');
  const name=item.name;
  if(name.length>160||/[\x00-\x1f\\/]/.test(name)||!/^.+\.(pdf|png|jpe?g|txt|docx|xlsx)$/i.test(name))throw Error('Erlaubt sind PDF, JPG, PNG, TXT, DOCX und XLSX.');
  const content=item.content;
  if(!content||content.length>Math.ceil(attachmentLimit/3)*4||content.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(content))throw Error('Ungültige Dateidaten.');
  const data=atob(content);total+=data.length;
  if(total>attachmentLimit)throw Error('Anhänge dürfen zusammen höchstens 5 MB groß sein.');
  const ext=name.split('.').pop()!.toLowerCase();
  if((ext==='pdf'&&!data.startsWith('%PDF-'))||(ext==='png'&&!data.startsWith('\x89PNG\r\n\x1a\n'))||(['jpg','jpeg'].includes(ext)&&!data.startsWith('\xff\xd8\xff'))||(['docx','xlsx'].includes(ext)&&!data.startsWith('PK\x03\x04'))||(ext==='txt'&&data.includes('\x00')))throw Error('Dateiinhalt passt nicht zum Dateityp: '+name);
  return {name,content};
 });
}
