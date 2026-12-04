import {installmentReferenceMatch} from '@/lib/installment-reference';
import {assignBankInstallment} from '@/lib/bank-installments';
import {validDay} from '@/lib/installment-dates';
import { and, desc, eq, inArray, sum } from "drizzle-orm";
import { getDb } from "../../../../db";
import { bankEntries, bankImportRuns, invoices, installmentAgreements, paymentAllocations, students } from "../../../../db/schema";
import { refreshInvoicePaymentState } from "../../../../lib/payments";

type ImportRow = { bookingDate?: string; valueDate?: string; amountCents?: number; counterparty?: string; purpose?: string; iban?: string; bankReference?: string;sourceRowKey?:string;legacy?:ImportRow };
function clean(value: unknown, max = 240) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function normalize(value: string) { return value.toLocaleLowerCase("de-DE").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, ""); }
function fingerprint(raw: ImportRow) { const row={bookingDate:clean(raw.bookingDate,10),valueDate:clean(raw.valueDate,10),amountCents:raw.amountCents,counterparty:clean(raw.counterparty,120),purpose:clean(raw.purpose),iban:clean(raw.iban,34),bankReference:clean(raw.bankReference,80)};return normalize(`${row.bookingDate}|${row.valueDate}|${row.amountCents}|${row.counterparty}|${row.purpose}|${row.iban}|${row.bankReference}`); }

export async function GET() {
  try { return Response.json({ runs: await getDb().select().from(bankImportRuns).orderBy(desc(bankImportRuns.createdAt)).limit(20) }); }
  catch { return Response.json({ runs: [] }); }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { fileName?: string; rows?: ImportRow[];incomingOnly?:boolean;autoAssign?:boolean };
    if(Array.isArray(body.rows)&&body.rows.length>2000)return Response.json({error:"Bitte die Datei in Abschnitte mit höchstens 2.000 Umsätzen teilen."},{status:400});
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if(rows.some(r=>typeof r.purpose==='string'&&r.purpose.length>8000))return Response.json({error:"Ein Buchungstext überschreitet 8.000 Zeichen. Bitte die Spaltenzuordnung prüfen."},{status:400});
    if (!rows.length) return Response.json({ error: "Die Datei enthält keine importierbaren Umsätze." }, { status: 400 });
    const db = getDb();
    const [openInvoices, studentRows, allocated, plans] = await Promise.all([
      db.select().from(invoices).where(inArray(invoices.status, ["offen", "teilbezahlt"])),
      db.select().from(students),
      db.select({ invoiceId: paymentAllocations.invoiceId, amountCents: sum(paymentAllocations.amountCents) }).from(paymentAllocations).groupBy(paymentAllocations.invoiceId),
      db.select().from(installmentAgreements),
    ]);
    const paid = new Map(allocated.map((row) => [row.invoiceId, Number(row.amountCents || 0)]));
    const studentById = new Map(studentRows.map((row) => [row.id, row]));
    const runId = crypto.randomUUID();
    let importedCount = 0, duplicateCount = 0, matchedCount = 0, excludedCount=0, invalidCount=0,legacyDuplicateCount=0;
    for (const raw of rows) {
      const amountCents = Math.round(Number(raw.amountCents));
      const bookingDate = clean(raw.bookingDate, 10);
      if (!validDay(bookingDate)||!Number.isSafeInteger(amountCents)){invalidCount++;continue;}if(amountCents===0||body.incomingOnly!==false&&amountCents<0){excludedCount++;continue;}
      const row = { bookingDate, valueDate: clean(raw.valueDate, 10), amountCents, counterparty: clean(raw.counterparty, 120), purpose: clean(raw.purpose,8000), iban: clean(raw.iban, 34), bankReference: clean(raw.bankReference, 80) };
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(clean(raw.sourceRowKey,30000)||JSON.stringify(row))),fp='bank-v2:'+Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
      const legacy=raw.legacy,legacyFp=legacy&&legacy.bookingDate===row.bookingDate&&Number(legacy.amountCents)===amountCents?fingerprint({...legacy,purpose:clean(legacy.purpose)}):fingerprint({...row,purpose:clean(row.purpose)});
      const old=(await db.select().from(bankEntries).where(eq(bankEntries.fingerprint,legacyFp)).limit(1))[0];if(old&&old.bookingDate===row.bookingDate&&old.amountCents===row.amountCents){duplicateCount++;legacyDuplicateCount++;continue;}
      if ((await db.select({ id: bankEntries.id }).from(bankEntries).where(eq(bankEntries.fingerprint, fp)).limit(1)).length) { duplicateCount++; continue; }
      const rateMatch=installmentReferenceMatch(`${row.purpose} ${row.bankReference}`,plans);
      const ratePlan=rateMatch.plan&&['aktiv','pausiert'].includes(rateMatch.plan.status)?rateMatch.plan:null;
      const search = normalize(`${row.counterparty} ${row.purpose} ${row.bankReference}`);
      const candidates = amountCents > 0 ? openInvoices.map((invoice) => {
        const student = studentById.get(invoice.studentId);
        const openCents = Math.max(0, invoice.grossAmountCents - (paid.get(invoice.id) || 0));
        const invoiceHit = search.includes(normalize(invoice.invoiceNo));
        const studentHit = student ? search.includes(normalize(student.studentNo)) || search.includes(normalize(`${student.firstName}${student.lastName}`)) : false;
        const recipientHit = invoice.recipient ? search.includes(normalize(invoice.recipient)) : false;
        const amountHit = openCents === amountCents;
        const score = (invoiceHit ? 100 : 0) + (studentHit ? 45 : 0) + (recipientHit ? 35 : 0) + (amountHit ? 30 : 0);
        return { invoice, openCents, score, reason: invoiceHit ? "Rechnungsnummer erkannt" : amountHit && (studentHit || recipientHit) ? "Betrag und Zahler erkannt" : "" };
      }).filter((item) => item.openCents > 0).sort((a, b) => b.score - a.score) : [];
      const match = body.autoAssign===true && !rateMatch.present && candidates[0]?.score >= 65 && candidates[0].score > (candidates[1]?.score || 0) ? candidates[0] : null;
      const entryId = crypto.randomUUID();
      await db.insert(bankEntries).values({ id: entryId, ...row, invoiceId: match && Math.min(amountCents, match.openCents) === amountCents ? match.invoice.id : null, importRunId: runId, fingerprint: fp, matchNote: match?.reason || (rateMatch.present?(ratePlan?'Ratenreferenz erkannt – zur Zuordnung prüfen':'Ratenreferenz unklar, unbekannt oder Plan abgeschlossen – manuell prüfen'):amountCents < 0 ? "Zahlungsausgang – keine Zuordnung zu Zahlungseingängen" : "Keine eindeutige Zuordnung"), status: amountCents < 0 ? "ausgang" : match ? (amountCents <= match.openCents ? "zugeordnet" : "teilzugeordnet") : "offen", datevStatus: "nicht_exportiert", datevExportRunId: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      importedCount++;
      if(ratePlan&&body.autoAssign===true&&amountCents>0){
        try{await assignBankInstallment(entryId,ratePlan.id);matchedCount++;}catch{await db.update(bankEntries).set({matchNote:'Ratenreferenz erkannt – Zuordnung nicht erfolgt, bitte manuell prüfen'}).where(eq(bankEntries.id,entryId));}
      }
      if (match) {
        const allocation = Math.min(amountCents, match.openCents);
        await db.insert(paymentAllocations).values({ id: crypto.randomUUID(), bankEntryId: entryId, invoiceId: match.invoice.id, amountCents: allocation, createdAt: new Date().toISOString() });
        paid.set(match.invoice.id, (paid.get(match.invoice.id) || 0) + allocation);
        await refreshInvoicePaymentState(match.invoice.id);
        matchedCount++;
      }
    }
    await db.insert(bankImportRuns).values({ id: runId, fileName: clean(body.fileName, 160), recordCount: rows.length, importedCount, duplicateCount, matchedCount, status: "abgeschlossen", createdAt: new Date().toISOString() });
    return Response.json({ runId, recordCount: rows.length, importedCount, duplicateCount, matchedCount,excludedCount,invalidCount,legacyDuplicateCount }, { status: 201 });
  } catch { return Response.json({ error: "Der Kontoauszug konnte nicht importiert werden." }, { status: 500 }); }
}

