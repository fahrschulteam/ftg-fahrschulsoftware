// Read-only candidate. Project fields in SQL before data leave D1.
export async function limitedCoreRead(request: Request, db: any) {
 const url=new URL(request.url),scope=url.searchParams.getAll('scope');
 const headers={'Cache-Control':'no-store'};
 if(scope.length!==1||scope[0]!=='company-sites-prices'||[...url.searchParams.keys()].some(k=>k!=='scope'))
  return Response.json({error:'Unbekannter Leseumfang.'},{status:400,headers});
 try {
  const rows=await db.batch([
   db.prepare("SELECT key AS id,json_extract(value,'$.name') AS name,json_extract(value,'$.street') AS street,json_extract(value,'$.city') AS city,json_extract(value,'$.phone') AS phone,json_extract(value,'$.email') AS email,updated_at AS sourceRevision FROM app_settings WHERE key='invoice_issuer_details'"),
   db.prepare("SELECT id,profile,category,description,gross_amount_cents AS grossAmountCents,tax_rate AS taxRate,quantity_unit AS quantityUnit,reference_quantity AS referenceQuantity,sale_enabled AS saleEnabled,effective_from AS effectiveFrom,active,book_on_enrollment AS bookOnEnrollment,sort_order AS sortOrder,source,updated_at AS sourceRevision FROM price_catalog ORDER BY id")
  ]);
  if(rows.some((r:any)=>r.success!==true)||rows[0].results.length!==1)throw Error('Incomplete');
  const company=rows[0].results[0];
  if(typeof company.name!=='string'||!company.name||['street','city','phone','email'].some(k=>company[k]!==null&&typeof company[k]!=='string'))throw Error('Invalid');
  return Response.json({format:'limited-core-read-v1',scope:scope[0],source:'ftg',capturedAt:new Date().toISOString(),company,prices:rows[1].results,
   branchConfiguration:{kind:'compiled-configuration-not-database-identities',keys:['darme','bramsche','emsbueren','dalum','city'],
    evidence:'Existing explicit mapping in lib/lesson-booking.ts; compare deployed source revision before importing.'},
   completeForCompanyAndPrices:true,completeForSwitch:false},{headers});
 } catch {
  return Response.json({error:'Firmen- und Preisbestand konnte nicht vollständig gelesen werden.',unavailable:true},{status:503,headers});
 }
}
