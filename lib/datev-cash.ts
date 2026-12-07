// DATEV Hilfe 1002367, Standard-ASCII Kassenbuch online, Stand 14.07.2026.
export const cashColumns = ["Währung","VorzBetrag","RechNr","BelegDatum","Belegtext","UStSatz","BU","Gegenkonto","Kost1","Kost2","Kostmenge","Skonto","Nachricht"];
export type CashRow = { id:string; entry_no:number; entry_date:string; kind:string; amount_cents:number; tax_rate?:number; receipt_no:string; description:string; note:string; datev_status:string; account:string; contra_account:string; status:string };
export function metadata(row: CashRow): Record<string, unknown> { try { return JSON.parse(row.note || "{}"); } catch { return {}; } }
export function dateValid(value: string) { return /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value; }
export function period(from:string,to:string) {
  if (!dateValid(from) || !dateValid(to) || from > to || from.slice(0,7) !== to.slice(0,7)) throw new Error("Bitte einen gültigen Zeitraum innerhalb eines Monats wählen.");
}
export function isStudentCash(row:CashRow) { const m=metadata(row); return (row.kind === "einnahme" || (row.kind === "ausgabe" && !!m.reversalOf)) && !!String(m.customerId || "").trim(); }
/** Alle Kassenbewegungen des führenden FTG-Kassenbuchs außer dem Anfangsbestand (der wird in DATEV einmalig als Anfangsbestand der Zielkasse eingetragen). */
export function isExportableCash(row:CashRow){ return metadata(row).movementType!=="anfangsbestand"; }
function clean(value:unknown,max:number) { return String(value || "").replace(/[\r\n;\x00-\x1f]/g," ").replace(/\s+/g," ").trim().slice(0,max); }
const csv=(value:unknown)=>`"${String(value ?? "").replaceAll('"','""')}"`;
export function cashCsv(rows:CashRow[],from:string,to:string,packageNo:string) {
  period(from,to);
  const numbers=new Set<string>();
  const lines=rows.map(row=>{
    if(!isExportableCash(row) || !dateValid(row.entry_date) || row.entry_date<from || row.entry_date>to || !Number.isSafeInteger(row.amount_cents) || row.amount_cents<=0 || row.amount_cents>999999999999) throw new Error("Ungültige Kassenbewegung: K-"+row.entry_no);
    const number=row.receipt_no || `FTG-K-${row.entry_no}`;
    if(!/^[\p{L}\p{N}$&%*+\-/]{1,36}$/u.test(number) || numbers.has(number)) throw new Error(`Belegnummer ${number} ist ungültig oder doppelt. Bitte vor der Übergabe klären.`);
    numbers.add(number);
    // Schüler-Barzahlungen sind Zahlungseingänge (keine zweite Erlösbuchung): Steuer- und Kontofelder bleiben leer. Andere Bewegungen tragen Steuersatz und ggf. Gegenkonto.
    const student=isStudentCash(row),rate=Number(row.tax_rate||0),contra=/^\d{4,8}$/.test(row.contra_account||"")?row.contra_account:"";
    return ["EUR",(row.kind==="ausgabe"?"-":"+")+(row.amount_cents/100).toFixed(2).replace(".",","),number,row.entry_date.slice(8,10)+row.entry_date.slice(5,7),clean(row.description,60),!student&&[7,19].includes(rate)?String(rate):"","",student?"":contra,"","","","",clean(`${packageNo} / FTG-K-${row.entry_no}`,120)].map(csv).join(";");
  });
  const result=cashColumns.map(csv).join(";")+"\r\n"+lines.join("\r\n")+"\r\n";
  if(new TextEncoder().encode(result).length>6*1024*1024)throw new Error("Die Importdatei überschreitet 6 MB. Bitte Zeitraum verkleinern.");
  return result;
}
