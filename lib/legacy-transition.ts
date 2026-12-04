export type LegacyTransition = {
 balanceCents?:number|null; balanceAsOf?:string; balanceImportId?:string; balanceSource?:string; cutoff: string; checkedAt: string; unbilledCents: number | null; openInvoiceCents: number | null;
 note: string; closed: boolean; updatedAt: string; actor: string;
 history: Array<Omit<LegacyTransition, 'history'>>;
};
export function transitionOf(data: Record<string, unknown>): LegacyTransition | null {
 const value = data.legacyTransition;
 return value && typeof value === 'object' && !Array.isArray(value) ? value as LegacyTransition : null;
}
export function legacyNeedsCheck(data: Record<string, unknown>) { const state=transitionOf(data); return Boolean(state?.balanceImportId) && !state?.closed; }
export function currentBillingServices<T extends {serviceDate?:string;invoiceId?:string|null}>(data:Record<string,unknown>,services:T[]):T[]{
 const cutoff=transitionOf(data)?.cutoff;
 return services.filter(s=>!cutoff||Boolean(s.serviceDate&&s.serviceDate>=cutoff)||Boolean(s.invoiceId));
}
export function billingCutoffError(data: Record<string, unknown>, dates: string[]): string {
 const cutoff = transitionOf(data)?.cutoff;
 if (data.legacySourceId && !cutoff) return 'Bitte zuerst im Reiter „Altbestand / Umstellung“ den Abrechnungsstichtag festlegen.';
 if (cutoff && dates.some(date => !date || date < cutoff)) return 'Leistungen vor dem Umstellungsstichtag werden in der alten Software abgerechnet. Bitte die Auswahl bzw. das Leistungsdatum prüfen.';
 return '';
}
export function validDate(value: unknown): value is string {
 if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
 const d = new Date(value+'T12:00:00Z'); return Number.isFinite(d.valueOf()) && d.toISOString().slice(0,10) === value;
}
