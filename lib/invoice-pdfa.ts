import { PDFDocument, PDFHexString, PDFName, PDFString, type PDFRef } from 'pdf-lib';
import { srgbIccProfile } from './invoice-pdfa-assets';

// Macht aus der Rechnungs-PDF eine PDF/A-3b mit eingebetteter E-Rechnung (ZUGFeRD / Factur-X, Profil EN 16931).
// Die Schriften müssen vorher eingebettet sein (siehe portal-invoice-pdf.ts).

const xmlText = (v: string) => v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const isoSeconds = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

function xmp(meta: { title: string; author: string; subject: string; creator: string; producer: string; date: Date; fileName: string }) {
  const date = isoSeconds(meta.date);
  return `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlText(meta.title)}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>${xmlText(meta.author)}</rdf:li></rdf:Seq></dc:creator><dc:description><rdf:Alt><rdf:li xml:lang="x-default">${xmlText(meta.subject)}</rdf:li></rdf:Alt></dc:description></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdf:Producer>${xmlText(meta.producer)}</pdf:Producer></rdf:Description>
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreatorTool>${xmlText(meta.creator)}</xmp:CreatorTool><xmp:CreateDate>${date}</xmp:CreateDate><xmp:ModifyDate>${date}</xmp:ModifyDate><xmp:MetadataDate>${date}</xmp:MetadataDate></rdf:Description>
<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>${meta.fileName}</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
<pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource">
<pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix>
<pdfaSchema:property><rdf:Seq>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentFileName</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The name of the embedded XML document</pdfaProperty:description></rdf:li>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentType</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The type of the hybrid document in capital letters, e.g. INVOICE or ORDER</pdfaProperty:description></rdf:li>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>Version</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The actual version of the standard applying to the embedded XML document</pdfaProperty:description></rdf:li>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>ConformanceLevel</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The conformance level of the embedded XML document</pdfaProperty:description></rdf:li>
</rdf:Seq></pdfaSchema:property>
</rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>
</rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

async function documentId(seed: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seed));
  return Array.from(new Uint8Array(hash).slice(0, 16), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Setzt Metadaten, Farbprofil und Dokument-ID (PDF/A-3b) und hängt – falls vorhanden – die E-Rechnung an. */
export async function finishInvoicePdfA(pdf: PDFDocument, meta: { title: string; author: string; subject: string; invoiceNo: string; date?: Date }, invoiceXml?: { name: string; xml: string }) {
  const ctx = pdf.context, catalog = pdf.catalog;
  const date = meta.date ?? new Date();
  date.setMilliseconds(0);
  const creator = 'FTG Schülerverwaltung', producer = 'FTG Schülerverwaltung (pdf-lib)';
  pdf.setTitle(meta.title, { showInWindowTitleBar: true }); pdf.setAuthor(meta.author); pdf.setSubject(meta.subject);
  pdf.setCreator(creator); pdf.setProducer(producer); pdf.setCreationDate(date); pdf.setModificationDate(date);
  pdf.setLanguage('de-DE');

  // Farbprofil (Output Intent) – PDF/A verlangt ein festes Farbverhalten.
  const icc = srgbIccProfile();
  const iccRef = ctx.register(ctx.flateStream(icc, { N: 3 }));
  catalog.set(PDFName.of('OutputIntents'), ctx.obj([ctx.obj({ Type: 'OutputIntent', S: 'GTS_PDFA1', OutputConditionIdentifier: PDFString.of('sRGB'), Info: PDFString.of('sRGB IEC61966-2.1'), DestOutputProfile: iccRef })]));

  // XMP-Metadaten: unkomprimiert, wie von PDF/A gefordert.
  const metadata = ctx.stream(new TextEncoder().encode(xmp({ title: meta.title, author: meta.author, subject: meta.subject, creator, producer, date, fileName: invoiceXml?.name ?? 'factur-x.xml' })), { Type: 'Metadata', Subtype: 'XML' });
  catalog.set(PDFName.of('Metadata'), ctx.register(metadata));

  if (invoiceXml) {
    const bytes = new TextEncoder().encode(invoiceXml.xml);
    const pdfDate = PDFString.fromDate(date);
    const fileRef: PDFRef = ctx.register(ctx.flateStream(bytes, { Type: 'EmbeddedFile', Subtype: 'text/xml', Params: { Size: bytes.length, ModDate: pdfDate, CreationDate: pdfDate } }));
    const specRef = ctx.register(ctx.obj({
      Type: 'Filespec', F: PDFString.of(invoiceXml.name), UF: PDFHexString.fromText(invoiceXml.name),
      Desc: PDFString.of('Factur-X/ZUGFeRD Rechnung'), AFRelationship: 'Alternative', EF: { F: fileRef, UF: fileRef },
    }));
    catalog.set(PDFName.of('Names'), ctx.obj({ EmbeddedFiles: { Names: [PDFString.of(invoiceXml.name), specRef] } }));
    catalog.set(PDFName.of('AF'), ctx.obj([specRef]));
  }

  const id = PDFHexString.of(await documentId(`${meta.invoiceNo}|${isoSeconds(date)}`));
  ctx.trailerInfo.ID = ctx.obj([id, id]);
}
