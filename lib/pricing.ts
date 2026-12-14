import { sharedActive } from './shared-core/native';
import { and, desc, eq, lte } from "drizzle-orm";
import { getDb } from "../db";
import { priceCatalog, students, legacyTrainings, legacyVehiclePrices, legacySnapshots, vehicles } from "../db/schema";
import { azavMeasureById } from "./azav-measures";
import { obj } from "./full-export";
import { agreedPriceList } from "./price-change";

type Row = [string, number, number, number, number, number, number, number];
const rows: Row[] = [
  ["A2 / A",400,78,88,55,145,99,49],["A1",400,77,87,55,145,99,49],["B196",250,77,0,0,0,0,0],["AM",400,76,0,55,145,99,49],["B",695,76,86,55,145,99,49],["BE",50,80,90,0,145,0,49],["B96",75,80,0,0,0,0,0],["C1",695,82,92,55,175,99,49],["C1E",50,87,97,0,185,0,49],["C",695,87,97,55,175,99,49],["CE",550,89,99,55,185,99,49],["D1",695,87,90,55,175,99,49],["D1E",150,87,90,0,185,0,49],["D",695,97,102,55,175,99,49],["DE",150,102,107,0,185,0,49],["L",550,0,0,55,0,99,0],["T",595,0,0,55,175,99,49],
];
const categories = [
  { category: "grundbetrag", description: "Grundbetrag", priceIndex: 1, bookOnEnrollment: true, sortOrder: 10 },
  { category: "uebungsfahrt", description: "Übungsfahrt", priceIndex: 2, bookOnEnrollment: false, sortOrder: 60 },
  { category: "ueberland", description: "Überlandfahrt", priceIndex: 3, bookOnEnrollment: false, sortOrder: 70 },
  { category: "autobahn", description: "Autobahnfahrt", priceIndex: 3, bookOnEnrollment: false, sortOrder: 71 },
  { category: "dunkelheit", description: "Nachtfahrt", priceIndex: 3, bookOnEnrollment: false, sortOrder: 72 },
  { category: "theoriepruefung", description: "Vorstellung Theorieprüfung", priceIndex: 4, bookOnEnrollment: false, sortOrder: 80 },
  { category: "praxispruefung", description: "Vorstellung praktische Prüfung", priceIndex: 5, bookOnEnrollment: false, sortOrder: 90 },
  { category: "lernmaterial", description: "Lernmaterial", priceIndex: 6, bookOnEnrollment: true, sortOrder: 20 },
  { category: "antrag", description: "Bearbeitung Fahrerlaubnisantrag", priceIndex: 7, bookOnEnrollment: true, sortOrder: 30 },
  { category: "unfallversicherung", description: "Fahrschüler-Unfallversicherung", priceIndex: null, bookOnEnrollment: true, sortOrder: 40 },
] as const;

function id(profile: string, category: string) { return `${profile}-${category}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
// Nutzfahrzeugklassen sind umsatzsteuerfrei (§ 4 Nr. 21 UStG), siehe Migration 0080.
const NUTZFAHRZEUG_STEUERFREI = new Set(["C", "CE", "C1", "C1E", "T", "D", "DE", "D1", "D1E"]);
export function defaultPrices() { return rows.flatMap((row) => categories.map(({ category, description, priceIndex, bookOnEnrollment, sortOrder }) => { const gross = category === "unfallversicherung" ? 5 : priceIndex === null ? 0 : row[priceIndex]; return { id: id(row[0], category), profile: row[0], category, description, grossAmountCents: Math.round(gross * 100), taxRate: NUTZFAHRZEUG_STEUERFREI.has(row[0] as string) ? 0 : category === "lernmaterial" ? 7 : 19, source: "FTG Preisliste 2025.xlsx", effectiveFrom: "2025-01-01", active: priceIndex === null ? true : gross > 0, bookOnEnrollment, sortOrder, updatedAt: new Date().toISOString() }; })); }
let catalogReady: Promise<void> | undefined;
async function seedPriceCatalog() {
  const db = getDb();
  const existing = new Set((await db.select({ id: priceCatalog.id }).from(priceCatalog)).map((entry) => entry.id));
  const missing = defaultPrices().filter((entry) => !existing.has(entry.id));
  // D1 accepts only a bounded number of parameters per statement. Seven rows
  // keep the insert safely below that limit and make interrupted seeding resumable.
  for (let index = 0; index < missing.length; index += 7) {
    await db.insert(priceCatalog).values(missing.slice(index, index + 7)).onConflictDoNothing();
  }
  // Confirmed supplementary KVA tariffs; never replace office-managed amounts.
  for(const [profile,category,amount] of [['B197','nachweisfahrt_b197',3000],['A','grundbetrag_aufstieg',5000],['A2','grundbetrag_aufstieg',5000]] as const){
    if(!(await db.select({id:priceCatalog.id}).from(priceCatalog).where(and(eq(priceCatalog.profile,profile),eq(priceCatalog.category,category))).limit(1)).length)await db.insert(priceCatalog).values({id:'kva-'+profile+'-'+category,profile,category,description:category==='nachweisfahrt_b197'?'B197-Nachweisfahrt':'Grundbetrag Motorradaufstieg',grossAmountCents:amount,taxRate:19,source:'Von Thorsten Gels bestätigt am 09.10.2026',effectiveFrom:'2026-10-09',active:true,bookOnEnrollment:false,sortOrder:120,updatedAt:new Date().toISOString()}).onConflictDoNothing();
  }
  // Preserve every old version and amount. Native class copies are idempotent.
  const all = await db.select().from(priceCatalog);
  for (const [target,legacy] of [['A','A2 / A'],['A2','A2 / A'],['B197','B']]) {
    const copies=all.filter(p=>p.profile===legacy&&!all.some(q=>q.profile===target&&q.category===p.category&&q.effectiveFrom===p.effectiveFrom)).map(p=>({...p,id:`class-${target}-${p.id}`,profile:target}));
    for(let i=0;i<copies.length;i+=7)await db.insert(priceCatalog).values(copies.slice(i,i+7)).onConflictDoNothing();
  }

}
export async function ensurePriceCatalog() {
  if (await sharedActive()) return;
  if (!catalogReady) catalogReady = seedPriceCatalog().catch((error) => { catalogReady = undefined; throw error; });
  return catalogReady;
}
export function profileForClass(licenseClass: string) { return ({B78:"B",BF17:"B"} as Record<string,string>)[licenseClass] || licenseClass; }
export async function assignedPriceListDate(studentId?: string,licenseClass?:string,serviceDate = new Date().toISOString().slice(0, 10)) {
  if (!studentId) return new Date().toISOString().slice(0, 10);
  const [student] = await getDb().select({ data: students.data, createdAt: students.createdAt }).from(students).where(eq(students.id, studentId)).limit(1);
  if (!student) return new Date().toISOString().slice(0, 10);
  const data = JSON.parse(student.data || "{}") as Record<string, unknown>;
  const agreed = agreedPriceList(data, serviceDate);
  if (agreed) return agreed;
  const byClass=(data.classTraining||{}) as Record<string,Record<string,string>>;const classDate=licenseClass?byClass[licenseClass]?.priceListEffectiveFrom:'';if(classDate&&/^\d{4}-\d{2}-\d{2}$/.test(classDate))return classDate;
  return typeof data.priceListEffectiveFrom === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.priceListEffectiveFrom)
    ? data.priceListEffectiveFrom
    : String(data.trainingStart || student.createdAt).slice(0, 10);
}
export async function resolvePrice(licenseClass: string, category: string, studentId?: string,serviceDate?:string,vehiclePlate?:string) {
  if (studentId) {
    const [student] = await getDb().select({ data: students.data }).from(students).where(eq(students.id, studentId)).limit(1);
    if (student) {
      const data = JSON.parse(student.data || "{}") as Record<string, unknown>;
      if (String(data.payerType || "").toLocaleLowerCase("de-DE") === "agentur für arbeit") {
        const measure = azavMeasureById(data.azavMeasureId);
        if (!measure) return { unitPriceCents: 0, taxRate: 0, note: "AZAV-Maßnahme in der Fahrschülerakte auswählen" };
        return {
          unitPriceCents: 0,
          taxRate: 0,
          note: `AZAV-Leistungsnachweis ohne Einzelberechnung · Gesamtmaßnahme ${measure.classification} · ${measure.id} bereits vollständig erfasst`,
        };
      }
    }
  }
  const db = getDb();
  if (studentId) {
    const [student] = await db.select({ data: students.data }).from(students).where(eq(students.id, studentId)).limit(1);
    const data = obj(student ? JSON.parse(student.data || '{}') : {});
    const agreed = agreedPriceList(data, serviceDate || new Date().toISOString().slice(0, 10));
    if (!agreed) {
      const history = await db.select().from(legacyTrainings).where(and(eq(legacyTrainings.studentId, studentId), eq(legacyTrainings.licenseClass, licenseClass)));
      const date = serviceDate || new Date().toISOString().slice(0, 10);
      const training = history.filter(row => !row.startDate || row.startDate <= date).sort((a,b) => b.startDate.localeCompare(a.startDate))[0];
      if (training) {
        const fields: Record<string,string> = { grundbetrag:'GrundbetragAllgemein', theoriepruefung:'VorstellungsentgeltTheoriepruefung', uebungsfahrt:'Uebungsfahrt', ueberland:'Ueberlandfahrt', autobahn:'Autobahnfahrt', dunkelheit:'Beleuchtungsfahrt', praxispruefung:'VorstellungsentgeltPraktischePruefung', unterweisung:'Unterweisung', versaeumt:'Versaeumt' };
        const field = fields[category];
        if (field) {
          let rows: Array<{vehicleSourceId:string;prices:string}> = [];
          if (['grundbetrag','theoriepruefung'].includes(category)) rows = [{vehicleSourceId:'',prices:training.basePrice}];
          else rows = await db.select({vehicleSourceId:legacyVehiclePrices.vehicleSourceId,prices:legacyVehiclePrices.prices}).from(legacyVehiclePrices).where(eq(legacyVehiclePrices.trainingId,training.id));
          if (vehiclePlate && rows.length > 1) {
            const [vehicle] = await db.select({id:vehicles.id}).from(vehicles).where(eq(vehicles.plate,vehiclePlate)).limit(1);
            if (vehicle) {
              const sourceVehicles=await db.select({sourceKey:legacySnapshots.sourceKey}).from(legacySnapshots).where(and(eq(legacySnapshots.kind,'vehicle'),eq(legacySnapshots.linkedId,vehicle.id)));
              const ids=new Set(sourceVehicles.map(v=>v.sourceKey));
              const exact=rows.filter(row=>ids.has(row.vehicleSourceId));
              if(exact.length)rows=exact;
            }
          }
          const amounts=[...new Set(rows.map(row=>Number(obj(JSON.parse(row.prices))[field])).filter(n=>Number.isFinite(n) && n>0))];
          if (amounts.length===1) {
            const gross=Math.round(amounts[0]*100), rate=Number.parseFloat(training.taxRate)||19;
            return {unitPriceCents:gross/(1+rate/100),taxRate:rate,note:`Übernommener Vertragspreis · ${training.priceListName || 'DEGENER'} · brutto ${(gross/100).toFixed(2)} EUR`};
          }
          return {unitPriceCents:0,taxRate:19,note:amounts.length>1?'Mehrere Fahrzeugpreise im Altvertrag: passenden Preis prüfen':'Für diese Leistung ist im Altvertrag kein Preis hinterlegt'};
        }
      }
    }
  }
  await ensurePriceCatalog(); const effectiveDate = await assignedPriceListDate(studentId,licenseClass,serviceDate);
  const find = async (key: string) => (await db.select().from(priceCatalog).where(and(eq(priceCatalog.profile, profileForClass(licenseClass)), eq(priceCatalog.category, key), lte(priceCatalog.effectiveFrom, effectiveDate))).orderBy(desc(priceCatalog.effectiveFrom)).limit(1))[0];
  const price = await find(category) || (["ueberland", "autobahn", "dunkelheit"].includes(category) ? await find("sonderfahrt") : undefined);
  if (!price || !price.active) return { unitPriceCents: 0, taxRate: 19, note: "Preis aus der zugeordneten Preisliste ergänzen" };
  const net = price.taxRate ? price.grossAmountCents / (1 + price.taxRate / 100) : price.grossAmountCents;
  return { unitPriceCents: net, taxRate: price.taxRate, note: `Bruttopreis laut ${price.source} (gültig ab ${price.effectiveFrom}): ${(price.grossAmountCents / 100).toFixed(2)} EUR` };
}
