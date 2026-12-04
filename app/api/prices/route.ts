import { oldPriceWriteGuard } from '@/lib/shared-core/native';
import { isCombinationProfile, combinationProfile, priceClasses, priceVariants, specialProfiles, priceRows, additionalRows } from "../../../lib/price-display";
import { and, asc, desc, eq, lte, or, like } from "drizzle-orm";
import { getDb } from "../../../db";
import { priceCatalog } from "../../../db/schema";
import { assignedPriceListDate, ensurePriceCatalog } from "../../../lib/pricing";

function clean(value: unknown, max = 250) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET(request: Request) {
  try {
    await ensurePriceCatalog(); const db = getDb(); const studentId = new URL(request.url).searchParams.get("studentId") || "";
    if (!studentId) return Response.json({ prices: await db.select().from(priceCatalog).orderBy(asc(priceCatalog.effectiveFrom), asc(priceCatalog.profile), asc(priceCatalog.sortOrder), asc(priceCatalog.description)) });
    const effectiveDate = await assignedPriceListDate(studentId,new URL(request.url).searchParams.get("licenseClass")||undefined);
    const candidates = await db.select().from(priceCatalog).where(lte(priceCatalog.effectiveFrom, effectiveDate)).orderBy(desc(priceCatalog.effectiveFrom), asc(priceCatalog.profile), asc(priceCatalog.sortOrder));
    const seen = new Set<string>(); const prices = candidates.filter((row) => { const key = `${row.profile}:${row.category}`; if (seen.has(key)) return false; seen.add(key); return true; });
    return Response.json({ prices, effectiveDate });
  }
  catch { return Response.json({ prices: [], unavailable: true, error: "Die Preisliste konnte nicht geladen werden. Bitte erneut versuchen." }, { status: 500 }); }
}

export async function POST(request: Request) {
 const sharedGuard=await oldPriceWriteGuard();if(sharedGuard)return sharedGuard;
  try {
    const payload = await request.json() as Record<string, unknown>;
    if(payload.action==='custom-service'){
      const quantityUnit=payload.quantityUnit===undefined?'anzahl':String(payload.quantityUnit),referenceQuantity=Number(payload.referenceQuantity??1);
      if(!['anzahl','minuten'].includes(quantityUnit)||!Number.isSafeInteger(referenceQuantity)||referenceQuantity<1||referenceQuantity>(quantityUnit==='minuten'?1440:10000))return Response.json({error:'Bezugsgröße prüfen: Anzahl oder Minuten und eine positive ganze Menge.'},{status:400});
      const licenseClass=clean(payload.licenseClass,12);if(licenseClass&&![...priceClasses,...priceVariants].includes(licenseClass))return Response.json({error:'Bitte eine gültige Klasse auswählen.'},{status:400});
      const profile='Zusatzleistungen'+(licenseClass?'|'+licenseClass:'');
      const id=clean(payload.id,120),description=clean(payload.description,160),effectiveFrom=clean(payload.effectiveFrom,10),amount=Number(payload.grossAmountCents),tax=Number(payload.taxRate);
      if(!description||payload.taxRate===''||![0,7,19].includes(tax)||!Number.isSafeInteger(amount)||amount<0||amount>100000000||!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)||Number.isNaN(Date.parse(effectiveFrom))||new Date(effectiveFrom).toISOString().slice(0,10)!==effectiveFrom)return Response.json({error:'Bezeichnung, Datum, Bruttopreis und Steuersatz prüfen.'},{status:400});
      const db=getDb(),now=new Date().toISOString(),value={quantityUnit,referenceQuantity,profile,description,grossAmountCents:amount,taxRate:tax,effectiveFrom,saleEnabled:payload.saleEnabled===true,active:payload.saleEnabled===true,bookOnEnrollment:false,updatedAt:now};
      if(id){const changed=await db.update(priceCatalog).set(value).where(and(eq(priceCatalog.id,id),or(eq(priceCatalog.profile,'Zusatzleistungen'),like(priceCatalog.profile,'Zusatzleistungen|%')),eq(priceCatalog.updatedAt,clean(payload.expectedUpdatedAt,40)),...(payload.quantityUnit===undefined?[eq(priceCatalog.quantityUnit,'anzahl'),eq(priceCatalog.referenceQuantity,1)]:[]))).returning({id:priceCatalog.id});if(!changed.length)return Response.json({error:'Position wurde inzwischen geändert. Preisliste neu laden.'},{status:409});}
      else{const token=crypto.randomUUID();await db.insert(priceCatalog).values({id:'custom-'+token,category:'custom_'+token.replace(/-/g,''),source:'FTG Zusatzleistungen',sortOrder:200,...value});}
      return Response.json({ok:true},{status:id?200:201});
    }
    if(payload.action === "statutory") {
      const requestedProfile=clean(payload.profile,80);const profile=isCombinationProfile(requestedProfile)?combinationProfile(requestedProfile.split(' + ')):requestedProfile,category=clean(payload.category,80),effectiveFrom=clean(payload.effectiveFrom,10);
      const row=[...priceRows(profile),...additionalRows].find(r=>r[0]===category);
      const amount=Number(payload.grossAmountCents), taxRate=Number(payload.taxRate);
      if((![...priceClasses,...priceVariants,...specialProfiles].includes(profile)&&!isCombinationProfile(profile))||!row||!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)||!Number.isSafeInteger(amount)||amount<0||![0,7,19].includes(taxRate))return Response.json({error:"Klasse, Datum und Preis prüfen."},{status:400});
      await ensurePriceCatalog();const db=getDb();
      const found=await db.select().from(priceCatalog).where(and(eq(priceCatalog.profile,profile),eq(priceCatalog.category,category),eq(priceCatalog.effectiveFrom,effectiveFrom))).limit(1);
      const value={grossAmountCents:amount,taxRate,...(typeof payload.saleEnabled==="boolean"?{saleEnabled:payload.saleEnabled}:{}),active:payload.active===true,bookOnEnrollment:payload.bookOnEnrollment===true,updatedAt:new Date().toISOString()};
      if(found[0])await db.update(priceCatalog).set(value).where(eq(priceCatalog.id,found[0].id));
      else await db.insert(priceCatalog).values({id:`statutory-${profile}-${category}-${effectiveFrom}`.replace(/[^a-zA-Z0-9-]/g,'_'),profile,category,description:row[1],source:clean(payload.source,160)||'FTG Preisaushang',effectiveFrom,sortOrder:100,...value}).onConflictDoUpdate({target:priceCatalog.id,set:value});
      return Response.json({ok:true});
    }
    if (payload.action === "clone") {
      const effectiveFrom = clean(payload.effectiveFrom, 10); const source = clean(payload.source, 160);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom) || !source) return Response.json({ error: "Bezeichnung und Gültigkeitsdatum sind erforderlich." }, { status: 400 });
      const db = getDb(); await ensurePriceCatalog();
      const all = await db.select().from(priceCatalog).where(lte(priceCatalog.effectiveFrom, effectiveFrom)).orderBy(desc(priceCatalog.effectiveFrom), asc(priceCatalog.sortOrder));
      const latest = new Map<string, typeof all[number]>(); for (const row of all) { const key = `${row.profile}:${row.category}`; if (!latest.has(key)) latest.set(key, row); }
      const current = [...latest.values()];
      const rows = current.filter(row=>!row.profile.startsWith("Zusatzleistungen")).filter((row) => row.category !== "sonderfahrt" || !current.some((candidate) => candidate.profile === row.profile && candidate.category === "ueberland")).map((row) => ({ ...row, id: `${row.profile}-${row.category}-${effectiveFrom}-${crypto.randomUUID().slice(0, 8)}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), source, effectiveFrom, updatedAt: new Date().toISOString() }));
      for (let i = 0; i < rows.length; i += 8) await db.insert(priceCatalog).values(rows.slice(i, i + 8)).onConflictDoNothing();
      return Response.json({ ok: true, count: rows.length }, { status: 201 });
    }
    const profile = clean(payload.profile, 80); const description = clean(payload.description, 160);
    const taxRate = Number(payload.taxRate); const grossAmountCents = Math.max(0, Math.round(Number(payload.grossAmountCents) || 0));
    if (!profile || !description) return Response.json({ error: "Profil und Bezeichnung sind erforderlich." }, { status: 400 });
    if (![0, 7, 19].includes(taxRate)) return Response.json({ error: "Ungültiger Steuersatz." }, { status: 400 });
    const token = crypto.randomUUID(); const now = new Date().toISOString();
    await getDb().insert(priceCatalog).values({ id: `${profile}-aufnahme-${token}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), profile, category: `aufnahme_${token.replace(/-/g, "")}`, description, grossAmountCents, taxRate, source: "Eigene Startkosten", effectiveFrom: now.slice(0, 10), active: true, bookOnEnrollment: true, sortOrder: 50, updatedAt: now });
    return Response.json({ ok: true }, { status: 201 });
  } catch { return Response.json({ error: "Startkostenposition konnte nicht angelegt werden." }, { status: 500 }); }
}

export async function PUT(request: Request) {
 const sharedGuard=await oldPriceWriteGuard();if(sharedGuard)return sharedGuard;
  try {
    const payload = await request.json() as Record<string, unknown>; const id = clean(payload.id, 120); if (!id) return Response.json({ error: "Preiseintrag fehlt." }, { status: 400 });
    const taxRate = Number(payload.taxRate); if (![0, 7, 19].includes(taxRate)) return Response.json({ error: "Ungültiger Steuersatz." }, { status: 400 });
    await getDb().update(priceCatalog).set({ grossAmountCents: Math.max(0, Math.round(Number(payload.grossAmountCents) || 0)), taxRate, active: payload.active !== false, bookOnEnrollment: payload.bookOnEnrollment === true, updatedAt: new Date().toISOString() }).where(eq(priceCatalog.id, id));
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Preis konnte nicht gespeichert werden." }, { status: 500 }); }
}

export async function DELETE(request: Request) {
 const sharedGuard=await oldPriceWriteGuard();if(sharedGuard)return sharedGuard;
  try {
    const payload = await request.json() as Record<string, unknown>; const id = clean(payload.id, 120);
    if (!id) return Response.json({ error: "Preiseintrag fehlt." }, { status: 400 });
    const rows = await getDb().select({ category: priceCatalog.category }).from(priceCatalog).where(eq(priceCatalog.id, id)).limit(1);
    if (!rows[0]) return Response.json({ error: "Preiseintrag wurde nicht gefunden." }, { status: 404 });
    if (!rows[0].category.startsWith("aufnahme_")) return Response.json({ error: "Standardpositionen können nur deaktiviert werden." }, { status: 409 });
    await getDb().delete(priceCatalog).where(eq(priceCatalog.id, id));
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Startkostenposition konnte nicht gelöscht werden." }, { status: 500 }); }
}
