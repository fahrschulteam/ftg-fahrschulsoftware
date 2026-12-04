import type { InvoiceIssuer } from './invoice-issuer';
type Invoice={id:string;invoiceNo:string;recipient:string;recipientAddress:string;issueDate:string;serviceDate:string;dueDate:string;items:string;netAmountCents:number;taxAmountCents:number;grossAmountCents:number;documentType?:string;relatedInvoiceId?:string;paidAt?:string;status:string};
type Line={description:string;quantity:number;unitPriceCents:number;taxRate:number};
const xml=(v:unknown)=>String(v??'').replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const money=(n:number)=>(n/100).toFixed(2);
const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
function field(value:string,max:number,name:string){if(!value.trim()||value.length>max)throw Error(`${name}: erforderlich, maximal ${max} Zeichen.`);return value.trim();}
function address(name:string,street:string,postalCity:string){const m=postalCity.trim().match(/^(?:D-|DE-)?([A-Z0-9 -]{1,10}?)\s+(.+)$/);if(!m)throw Error(`Anschrift von ${name}: PLZ und Ort fehlen oder sind nicht eindeutig.`);return `<address name="${xml(field(name,50,'Empfänger/Absender'))}" street="${xml(field(street,41,'Straße'))}" zip="${xml(field(m[1],10,'PLZ'))}" city="${xml(field(m[2],30,'Ort'))}"/>`;}
export function invoiceXml(i:Invoice,issuer:InvoiceIssuer,originalNo=''){
 try{
  field(i.invoiceNo,36,'Rechnungsnummer');if(!validDate(i.issueDate)||!validDate(i.serviceDate)||!validDate(i.dueDate))throw Error('Rechnungsdatum, Leistungsdatum und Zahlungsziel müssen gültig hinterlegt sein.');
  const parts=i.recipientAddress.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);if(parts[0]===i.recipient)parts.shift();if(parts.length!==2)throw Error('Empfängeranschrift muss als Straße und PLZ/Ort vorliegen.');
  const customer=address(i.recipient,parts[0],parts[1]),supplier=address(issuer.name,issuer.street,issuer.city);
  const raw:unknown=JSON.parse(i.items);if(!Array.isArray(raw)||!raw.length||raw.length>5000)throw Error('Rechnungspositionen fehlen.');
  const groups=new Map<number,{net:number;tax:number;gross:number}>();let net=0,tax=0;
  const itemXml=(raw as Line[]).map(l=>{if(typeof l.description!=='string'||!l.description.trim()||!Number.isFinite(l.quantity)||l.quantity===0||Math.abs(l.quantity)>9999999.99||Math.abs(l.quantity*100-Math.round(l.quantity*100))>0.00001||!Number.isFinite(l.unitPriceCents)||l.unitPriceCents<0||l.unitPriceCents>999999999999.9||![0,7,19].includes(l.taxRate))throw Error('Ungültige Leistungsposition.');
   const sign=l.quantity<0?-1:1,n=sign*Math.round(Math.abs(l.quantity)*l.unitPriceCents),t=sign*(Math.round(Math.abs(l.quantity)*l.unitPriceCents*(1+l.taxRate/100))-Math.round(Math.abs(l.quantity)*l.unitPriceCents));if(!Number.isSafeInteger(n)||!Number.isSafeInteger(t)||!Number.isSafeInteger(n+t))throw Error('Positionsbetrag liegt außerhalb des unterstützten Zahlenbereichs.');net+=n;tax+=t;const g=groups.get(l.taxRate)||{net:0,tax:0,gross:0};g.net+=n;g.tax+=t;g.gross+=n+t;groups.set(l.taxRate,g);
   // Preserve full stored precision for amount calculations. DATEV p9 allows three EUR decimals for the optional unit-price display.
   const unitPrice=(l.unitPriceCents/100).toFixed(3);if(Number(unitPrice)>9999999999.999)throw Error('Netto-Einzelpreis überschreitet den DATEV-Wertebereich.');
   const desc=l.description.trim();const extra=desc.length>40?Array.from({length:Math.ceil(desc.length/60)},(_,j)=>`<additional_info_position type="Leistungsbeschreibung" content="${xml(desc.slice(j*60,j*60+60))}"/>`).join(''):'';
   return `<invoice_item_list description_short="${xml(desc.slice(0,40))}" quantity="${l.quantity.toFixed(2)}"${Number(unitPrice)?` net_product_price="${unitPrice}"`:''}><price_line_amount${n?` net_price_line_amount="${money(n)}"`:''}${n+t?` gross_price_line_amount="${money(n+t)}"`:''}${t?` tax_amount="${money(t)}"`:''} tax="${l.taxRate.toFixed(2)}" currency="EUR"/>${extra}</invoice_item_list>`;
  }).join('');
  if(net!==i.netAmountCents||tax!==i.taxAmountCents||net+tax!==i.grossAmountCents)throw Error('Positionssummen stimmen nicht mit den gespeicherten Rechnungssummen überein.');
  if(i.documentType==='storno'&&!originalNo)throw Error('Originalrechnungsnummer für Storno fehlt.');
  const taxAttr=/^DE\d{9}$/.test(issuer.taxId)?` vat_id="${issuer.taxId}"`:/^[0-9/ ]{1,13}$/.test(issuer.taxId)?` tax_no="${xml(issuer.taxId)}"`:'';
  const taxXml=[...groups].map(([rate,g])=>`<tax_line${g.net?` net_price_line_amount="${money(g.net)}"`:''}${g.gross?` gross_price_line_amount="${money(g.gross)}"`:''} tax="${rate.toFixed(2)}"${g.tax?` tax_amount="${money(g.tax)}"`:''} currency="EUR"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><invoice xmlns="http://xml.datev.de/bedi/tps/invoice/v060" description="DATEV Import invoices" version="6.0" generator_info="FTG Fahrschulverwaltung" generating_system="FTG DATEV Light" xml_data="Kopie nur zur Verbuchung berechtigt nicht zum Vorsteuerabzug"><invoice_info invoice_date="${i.issueDate}" invoice_type="${i.documentType==='storno'?'Rechnungskorrektur':'Rechnung'}" delivery_date="${i.serviceDate}" invoice_id="${xml(i.invoiceNo)}"${originalNo?` drawee_no="${xml(originalNo)}"`:''}/><invoice_party>${customer}</invoice_party><supplier_party${taxAttr}>${supplier}</supplier_party><payment_conditions due_date="${i.dueDate}" payment_conditions_text="Zahlbar bis ${i.dueDate}" currency="EUR"/>${itemXml}<total_amount${net?` net_total_amount="${money(net)}"`:''} total_gross_amount_excluding_third-party_collection="${money(i.grossAmountCents)}" currency="EUR">${taxXml}</total_amount></invoice>`;
 }catch(e){throw Error(`${i.invoiceNo}: ${(e as Error).message}`);}
}
export function documentXml(documents:{id:string;xmlFile:string;pdfFile:string}[],createdAt:string,settings?:{consultantNo?:string;clientNo?:string}){
 const header=`<date>${createdAt.slice(0,19)}</date><description>FTG Ausgangsrechnungen DATEV Light</description>${settings?.consultantNo&&/^\d{1,7}$/.test(settings.consultantNo)?`<consultantNumber>${settings.consultantNo}</consultantNumber>`:''}${settings?.clientNo&&/^\d{1,5}$/.test(settings.clientNo)?`<clientNumber>${settings.clientNo}</clientNumber>`:''}`;
 return `<?xml version="1.0" encoding="UTF-8"?><archive xmlns="http://xml.datev.de/bedi/tps/document/v06.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" version="6.0" generatingSystem="FTG Fahrschulverwaltung"><header>${header}</header><content>${documents.map(d=>{if(!/^[a-f0-9-]{36}$/i.test(d.id))throw Error('Belegkennung ist keine gültige GUID.');return `<document guid="${d.id}" type="2"><extension xsi:type="Invoice" datafile="${xml(d.xmlFile)}"><property key="InvoiceType" value="Outgoing"/></extension><extension xsi:type="File" name="${xml(d.pdfFile)}"/></document>`;}).join('')}</content></archive>`;
}

export async function datevDocumentGuid(id:string){
 if(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))return id;
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('FTG-invoice:'+id));const b=new Uint8Array(hash).slice(0,16);b[6]=(b[6]&15)|80;b[8]=(b[8]&63)|128;const s=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');return `${s.slice(0,8)}-${s.slice(8,12)}-${s.slice(12,16)}-${s.slice(16,20)}-${s.slice(20)}`;
}
