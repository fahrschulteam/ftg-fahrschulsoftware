import {hasExternalPayer, isInstallmentPayer} from './payer-categories';
import {documentApplies} from './training-documents';
import { normalizeEnrollmentCharges } from './enrollment-charges';
import { azavMeasureById } from './azav-measures';
import { detectDriverAuthority, driverAuthorities } from './driver-authority';

export function intakeServiceRows(studentId: string, data: Record<string, unknown>, now: string) {
  const measure = String(data.payerType || '').toLocaleLowerCase('de-DE') === 'agentur für arbeit' ? azavMeasureById(data.azavMeasureId) : null;
  const charges = measure ? [{ key: `azav_${measure.id.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`, description: `AZAV-Gesamtmaßnahme · ${measure.title}`, grossAmountCents: measure.totalCostCents, taxRate: 0, selected: true }] : normalizeEnrollmentCharges(data.startCharges);
  return charges.filter(c => c.selected !== false).filter((c, i, a) => a.findIndex(x => x.key === c.key) === i).map(c => ({
    id: crypto.randomUUID(), studentId, kind: c.key, description: c.description, serviceDate: now.slice(0, 10), quantity: 1,
    unitPriceCents: c.grossAmountCents / (1 + c.taxRate / 100), taxRate: c.taxRate, status: 'offen',
    source: measure ? 'AZAV / Agentur für Arbeit' : 'Aufnahme', note: `Bei der Aufnahme bestätigter Bruttopreis: ${(c.grossAmountCents / 100).toFixed(2)} EUR`, createdAt: now, updatedAt: now,
  }));
}

export function suggestedIntakeDocuments(data: Record<string, unknown>) {
  const payer = String(data.payerType || '').toLocaleLowerCase('de-DE');
  const model = String(data.paymentModel || '').toLocaleLowerCase('de-DE');
  const authority = driverAuthorities[detectDriverAuthority(data.postalCode, data.city)].documentType;
  return ['ausbildungsvertrag', authority,
    ...(documentApplies('b96-vereinbarung',{licenseClass:'',data})?['b96-vereinbarung']:[]),
    ...([1, 2, 3].some(n => String(data[`bf17Companion${n}`] || '').trim()) ? ['bf17-anlage-1', 'bf17-anlage-2', 'bf17-anlage-3'] : []),
    ...((payer && hasExternalPayer(payer)) || ['kostenübernahme', 'mischfinanzierung'].includes(model) ? ['kostenuebernahme'] : []),
    ...((isInstallmentPayer(data) || model === 'mischfinanzierung') ? ['ratenzahlung'] : []),
  ];
}
