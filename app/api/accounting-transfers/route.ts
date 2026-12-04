import { datevGate } from '@/lib/datev-policy';
import { desc } from "drizzle-orm";
import { getDb } from "../../../db";
import { accountingTransfers } from "../../../db/schema";

function clean(value: unknown, max = 120) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET() {
  try { return Response.json({ transfers: await getDb().select().from(accountingTransfers).orderBy(desc(accountingTransfers.bookingDate), desc(accountingTransfers.createdAt)) }); }
  catch { return Response.json({ transfers: [], error: "Umbuchungen konnten nicht geladen werden." }, { status: 500 }); }
}

export async function POST(request: Request) {
  const denied = await datevGate('bookingExports'); if (denied) return denied;
  try {
    const body = await request.json() as Record<string, unknown>; const amountCents = Math.round(Number(body.amountCents));
    const bookingDate = clean(body.bookingDate, 10); const fromAccount = clean(body.fromAccount, 8).replace(/\D/g, ""); const toAccount = clean(body.toAccount, 8).replace(/\D/g, "");
    if (!bookingDate || !Number.isInteger(amountCents) || amountCents <= 0 || !fromAccount || !toAccount || fromAccount === toAccount) return Response.json({ error: "Datum, Betrag und zwei unterschiedliche Konten sind erforderlich." }, { status: 400 });
    const transfer = { id: crypto.randomUUID(), bookingDate, amountCents, fromAccount, toAccount, receiptNo: clean(body.receiptNo, 40), description: clean(body.description, 120) || "Umbuchung", datevStatus: "nicht_exportiert", datevExportRunId: "", createdAt: new Date().toISOString() };
    await getDb().insert(accountingTransfers).values(transfer); return Response.json({ transfer }, { status: 201 });
  } catch { return Response.json({ error: "Umbuchung konnte nicht gespeichert werden." }, { status: 500 }); }
}
