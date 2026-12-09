// Chronologie der Schülerakte: alle Vorgänge eines Fahrschülers in zeitlicher Reihenfolge –
// Ausbildung, Leistungen, Rechnungen, Zahlungen, E-Mails/SMS, Briefe, Mahnungen, Ratenzahlung, Verträge, Änderungen.
// Reine Logik (ohne Datenbank), damit gut testbar. Briefe und E-Mails werden mit ihrem gespeicherten Wortlaut
// und den Versanddaten (Zeitpunkt, Empfänger, Versandweg, Nachrichten-ID, Zustellung, Bearbeiter) als Nachweis gezeigt.
import { dunningStages, dunningStatus } from './dunning-labels';
export type TimelineCategory = 'ausbildung' | 'leistung' | 'rechnung' | 'zahlung' | 'nachricht' | 'raten' | 'vertrag' | 'akte';
export const timelineCategories: { key: TimelineCategory; label: string }[] = [
  { key: 'nachricht', label: 'E-Mails & Briefe' },
  { key: 'raten', label: 'Ratenzahlung' },
  { key: 'rechnung', label: 'Rechnungen' },
  { key: 'zahlung', label: 'Zahlungen' },
  { key: 'leistung', label: 'Leistungen' },
  { key: 'ausbildung', label: 'Ausbildung' },
  { key: 'vertrag', label: 'Verträge & Antrag' },
  { key: 'akte', label: 'Änderungen' },
];
export type TimelineProof = {
  channel?: string; recipient?: string; status?: string; providerMessageId?: string; deliveredAt?: string;
  actor?: string; subject?: string; content?: string; note?: string; documentHref?: string;
};
export type TimelineEntry = {
  id: string; at: string; category: TimelineCategory; title: string; detail?: string;
  amountCents?: number; tone?: 'ok' | 'warn' | 'bad' | ''; proof?: TimelineProof;
};

type Row = Record<string, unknown>;
const s = (v: unknown) => (v == null ? '' : String(v));
const n = (v: unknown) => Number(v) || 0;
const json = (v: unknown): Row => { try { const d = JSON.parse(s(v) || '{}'); return d && typeof d === 'object' ? d : {}; } catch { return {}; } };
const euro = (c: number) => (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const de = (iso: string) => iso ? new Date(iso.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' }) : '';
/** Zeitpunkt zum Sortieren: volle Uhrzeit, wenn vorhanden; reine Tagesangaben auf 12:00 Uhr. */
// Datenbank-Zeitstempel („2026-01-04 09:15:00“) sind UTC → als UTC kennzeichnen, damit die Uhrzeit in deutscher Zeit stimmt.
const stamp = (...values: unknown[]) => { const v = values.map(s).find(Boolean) || ''; return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T12:00:00' : /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(v) ? v.replace(' ', 'T') + 'Z' : v; };

const eventLabels: Record<string, string> = {
  theorie_grundstoff: 'Theorieunterricht Grundstoff', theorie_zusatzstoff: 'Theorieunterricht Zusatzstoff', uebungsfahrt: 'Übungsfahrt',
  ueberland: 'Überlandfahrt', autobahn: 'Autobahnfahrt', dunkelheit: 'Fahrt bei Dunkelheit', grundfahraufgabe: 'Grundfahraufgaben',
  testfahrt: 'Testfahrt', perfektionsfahrt: 'Perfektionsfahrt', unterweisung: 'Unterweisung', pruefung_theorie: 'Theorieprüfung',
  pruefung_praxis: 'Praktische Prüfung', pruefungsfahrt: 'Prüfungsfahrt', beratung: 'Beratung', notiz: 'Notiz', unterlage: 'Unterlage',
  b197_schaltung: 'B197 Schaltkompetenz', b197_test: 'B197 Testfahrt',
};
const channelLabel = (c: string) => c === 'email' ? 'E-Mail' : c === 'sms' ? 'SMS' : c === 'brief' ? 'Brief' : c;
const messageTone = (status: string): TimelineEntry['tone'] => ['versendet', 'zugestellt', 'gesendet', 'sent'].includes(status) ? 'ok' : ['fehlgeschlagen', 'abgelehnt'].includes(status) ? 'bad' : ['unklar', 'gestoppt'].includes(status) ? 'warn' : '';

export type TimelineSources = {
  student: Row; events: Row[]; services: Row[]; invoices: Row[]; payments: Row[]; messages: Row[]; dunningLetters: Row[];
  agreements: Row[]; schedules: Row[]; receipts: Row[]; deferrals: Row[]; officeRecords: { key: string; value: string }[];
  contracts: Row[]; audits: Row[];
};

export function buildTimeline(src: TimelineSources): TimelineEntry[] {
  const out: TimelineEntry[] = [];
  const student = src.student, data = json(student.data);
  const invoiceNo = new Map(src.invoices.map(i => [s(i.id), s(i.invoiceNo)]));

  // Akte
  if (student.createdAt) out.push({ id: 'akte:angelegt', at: stamp(student.createdAt), category: 'akte', title: 'Schülerakte angelegt', detail: s(student.source) ? `Quelle: ${s(student.source)}` : '' });
  if (s(data.contractSignedAt)) out.push({ id: 'vertrag:unterschrieben', at: stamp(data.contractSignedAt), category: 'vertrag', title: 'Ausbildungsvertrag unterschrieben', tone: 'ok' });
  for (const [cls, fields] of Object.entries((data.classTraining || {}) as Record<string, Row>)) {
    if (s(fields.applicationSubmittedAt)) out.push({ id: `antrag:${cls}`, at: stamp(fields.applicationSubmittedAt), category: 'vertrag', title: `Antrag abgegeben · Klasse ${cls}`, detail: s(fields.deadlineSource) ? `Übernommen aus ${s(fields.deadlineSource)}` : '' });
  }

  // Ausbildung
  for (const e of src.events) {
    const kind = s(e.kind), result = s(e.result).replace('_', ' ');
    out.push({
      id: 'event:' + s(e.id), at: stamp(e.eventDate), category: 'ausbildung',
      title: (eventLabels[kind] || kind) + (s(e.licenseClass) ? ` · Klasse ${s(e.licenseClass)}` : ''),
      detail: [s(e.topic), n(e.durationMinutes) ? `${n(e.durationMinutes)} Min.` : '', s(e.instructor), result ? `Ergebnis: ${result}` : '', s(e.note)].filter(Boolean).join(' · '),
      tone: kind.startsWith('pruefung') ? (result === 'bestanden' ? 'ok' : result.includes('nicht') ? 'bad' : '') : '',
    });
  }

  // Leistungen
  for (const x of src.services) {
    const gross = Math.round(n(x.quantity) * n(x.unitPriceCents) * (1 + n(x.taxRate) / 100));
    out.push({ id: 'leistung:' + s(x.id), at: stamp(x.serviceDate, x.createdAt), category: 'leistung', title: s(x.description) || s(x.kind), amountCents: gross,
      detail: [n(x.quantity) !== 1 ? `${n(x.quantity).toLocaleString('de-DE')} × ${euro(Math.round(n(x.unitPriceCents) * (1 + n(x.taxRate) / 100)))}` : '', s(x.status) === 'storniert' ? 'storniert' : s(x.invoiceId) ? `abgerechnet mit ${invoiceNo.get(s(x.invoiceId)) || 'Rechnung'}` : 'noch nicht abgerechnet'].filter(Boolean).join(' · '),
      tone: s(x.status) === 'storniert' ? 'warn' : '' });
  }

  // Rechnungen
  for (const i of src.invoices) {
    if (s(i.status) === 'entwurf') continue;
    const storno = s(i.documentType).toLowerCase().includes('storno') || n(i.grossAmountCents) < 0;
    out.push({ id: 'rechnung:' + s(i.id), at: stamp(i.issueDate, i.createdAt), category: 'rechnung', title: `${storno ? 'Stornorechnung' : 'Rechnung'} ${s(i.invoiceNo)}`, amountCents: n(i.grossAmountCents),
      detail: [s(i.recipient) ? `an ${s(i.recipient)}` : '', s(i.dueDate) ? `fällig am ${de(s(i.dueDate))}` : '', s(i.status) === 'storniert' ? 'storniert' : ''].filter(Boolean).join(' · '),
      tone: s(i.status) === 'storniert' ? 'warn' : '' });
  }

  // Zahlungen
  for (const p of src.payments) {
    out.push({ id: 'zahlung:' + s(p.id), at: stamp(p.bookingDate, p.createdAt), category: 'zahlung', title: `Zahlungseingang ${s(p.source) === 'kasse' ? 'bar (Kasse)' : 'per Bank'}`, amountCents: n(p.amountCents), tone: 'ok',
      detail: [s(p.invoiceId) ? `für ${invoiceNo.get(s(p.invoiceId)) || 'Rechnung'}` : '', s(p.counterparty), s(p.purpose)].filter(Boolean).join(' · ') });
  }

  // E-Mails / SMS (inkl. automatischer Erinnerungen) – mit Wortlaut und Versanddaten
  for (const m of src.messages) {
    const ch = channelLabel(s(m.channel)), status = s(m.status), inbound = s(m.direction) === 'eingehend';
    out.push({ id: 'nachricht:' + s(m.id), at: stamp(m.sentAt, m.createdAt), category: s(m.relatedContractId).startsWith('rate:') ? 'raten' : 'nachricht',
      title: `${ch} ${inbound ? 'empfangen' : status === 'versendet' ? 'versendet' : status === 'entwurf' ? '(Entwurf)' : `– ${status || 'Status offen'}`}${s(m.subject) ? `: ${s(m.subject)}` : ''}`,
      tone: s(m.deliveredAt) ? 'ok' : messageTone(status),
      proof: { channel: ch, recipient: s(m.recipient), status: s(m.deliveredAt) ? 'zugestellt' : status, providerMessageId: s(m.providerMessageId), deliveredAt: s(m.deliveredAt), subject: s(m.subject), content: s(m.body) } });
  }

  // Mahnwesen zu Rechnungen (Zahlungserinnerung / Mahnungen) – mit gespeichertem Schreiben
  for (const l of src.dunningLetters) {
    const snap = json(l.snapshot), status = s(l.status), sent = status === 'sent';
    if (status === 'void') continue;
    out.push({ id: 'mahnung:' + s(l.id), at: stamp(l.sentOn, l.createdAt), category: 'nachricht',
      title: `${dunningStages[s(l.stage)] || 'Mahnschreiben'} zu ${invoiceNo.get(s(l.invoiceId)) || 'Rechnung'} – ${dunningStatus[status] || status}`,
      amountCents: n(snap.openCents) || undefined, tone: sent ? 'ok' : 'warn',
      proof: { channel: s(l.recipientEmail) ? 'E-Mail' : 'Brief', recipient: s(l.recipientEmail) || s(snap.recipient), status: dunningStatus[status] || status, providerMessageId: s(l.providerMessageId), note: [s(l.deliveryNote), s(l.deadline) ? `Zahlungsfrist ${de(s(l.deadline))}` : ''].filter(Boolean).join(' · '), subject: s(snap.subject), content: s(snap.text), documentHref: '/mahnschreiben/' + encodeURIComponent(s(l.id)) } });
  }

  // Ratenzahlung
  const rateOf = new Map(src.schedules.map(r => [s(r.id), r]));
  const planIds = new Set(src.agreements.map(a => s(a.id)));
  for (const a of src.agreements) {
    out.push({ id: 'raten:angelegt:' + s(a.id), at: stamp(a.createdAt), category: 'raten', title: 'Ratenvereinbarung angelegt', amountCents: n(a.totalCents),
      detail: [`${n(a.rateCount)} Raten à ${euro(n(a.rateCents))}`, s(a.recipientName) ? `Zahlungspflichtig: ${s(a.recipientName)}` : ''].filter(Boolean).join(' · '), proof: { documentHref: '/ratenvereinbarung/' + encodeURIComponent(s(a.id)) } });
    if (s(a.signedOn)) out.push({ id: 'raten:bestaetigt:' + s(a.id), at: stamp(a.signedOn), category: 'raten', title: 'Ratenvereinbarung unterschrieben / bestätigt', tone: 'ok' });
  }
  for (const r of src.receipts) {
    if (!planIds.has(s(r.agreementId))) continue;
    out.push({ id: 'raten:zahlung:' + s(r.id), at: stamp(r.paymentDate, r.createdAt), category: 'raten', title: s(r.reversedAt) ? 'Ratenzahlung (später zurückgenommen)' : 'Ratenzahlung eingegangen', amountCents: n(r.amountCents), tone: s(r.reversedAt) ? 'warn' : 'ok', detail: s(r.reference) });
  }
  for (const d of src.deferrals) {
    if (!planIds.has(s(d.agreementId))) continue;
    out.push({ id: 'raten:verschoben:' + s(d.id), at: stamp(d.createdAt, d.agreedOn), category: 'raten', title: `Rate verschoben vom ${de(s(d.oldDueDate))} auf ${de(s(d.newDueDate))}`, detail: [s(d.reason), s(d.agreedOn) ? `vereinbart am ${de(s(d.agreedOn))}` : ''].filter(Boolean).join(' · '), proof: { actor: s(d.actor) } });
  }
  const officeTitle: Record<string, string> = { draft: 'Mahnung vorbereitet (noch nicht versendet)', sent: 'Mahnung versendet', hold: 'Klärung vereinbart', handoff: 'Zur rechtlichen Prüfung übergeben', reminder: 'Zahlungserinnerung' };
  for (const rec of src.officeRecords) {
    const [, rateId] = rec.key.split(':'), rate = rateOf.get(rateId);
    if (!rate || !planIds.has(s(rate.agreementId))) continue;
    const events = (json(rec.value).events || []) as Row[];
    events.forEach((e, index) => {
      const action = s(e.action), channel = s(e.channel), letter = (e.letter || {}) as Row;
      // Per E-Mail versendete Schreiben stehen bereits mit Wortlaut als E-Mail in der Chronologie.
      if (channel === 'E-Mail' && (action === 'reminder' || action === 'sent')) {
        out.push({ id: `raten:buero:${rec.key}:${index}`, at: stamp(e.at), category: 'raten', title: `${officeTitle[action] || action} per E-Mail · Rate ${s(rate.sequenceNo)}`, tone: 'ok', detail: s(e.note), proof: { actor: s(e.actor) } });
        return;
      }
      const isLetter = action === 'reminder' || action === 'sent';
      out.push({ id: `raten:buero:${rec.key}:${index}`, at: stamp(e.at), category: 'raten',
        title: `${officeTitle[action] || action}${isLetter ? ` als ${channel || 'Brief'}` : ''} · Rate ${s(rate.sequenceNo)}`,
        amountCents: n(letter.amountCents) || undefined, tone: isLetter ? 'ok' : action === 'handoff' ? 'bad' : '',
        detail: [s(e.sentOn) ? `versendet am ${de(s(e.sentOn))}` : '', s(e.deadline) ? `Frist ${de(s(e.deadline))}` : ''].filter(Boolean).join(' · '),
        proof: { channel: channel || (isLetter ? 'Brief' : ''), recipient: s(letter.recipient), actor: s(e.actor), note: s(e.note), subject: s(letter.subject), content: s(letter.text),
          documentHref: letter.text ? `/ratenmahnung/${encodeURIComponent(rateId)}?revision=${s(rate.revision) || '0'}&plan=${encodeURIComponent(s(rate.agreementId))}${s(letter.kind) === 'reminder' ? '&art=erinnerung' : ''}` : '' } });
    });
  }

  // Verträge
  for (const c of src.contracts) {
    out.push({ id: 'vertrag:' + s(c.id), at: stamp(c.createdAt), category: 'vertrag', title: `${s(c.contractType) || 'Vertrag'} ${s(c.contractNo)} erstellt`, amountCents: n(c.amountCents) || undefined, detail: s(c.licenseClass) ? `Klasse ${s(c.licenseClass)}` : '' });
    if (s(c.sentAt)) out.push({ id: 'vertrag:gesendet:' + s(c.id), at: stamp(c.sentAt), category: 'vertrag', title: `${s(c.contractType) || 'Vertrag'} ${s(c.contractNo)} versendet` });
    if (s(c.signedAt)) out.push({ id: 'vertrag:signiert:' + s(c.id), at: stamp(c.signedAt), category: 'vertrag', title: `${s(c.contractType) || 'Vertrag'} ${s(c.contractNo)} unterschrieben`, tone: 'ok' });
  }

  // Änderungen an der Akte (Protokoll)
  for (const a of src.audits) out.push({ id: 'akte:' + s(a.id), at: stamp(a.createdAt), category: 'akte', title: s(a.summary) || s(a.action), proof: { actor: s(a.actor) } });

  return out.filter(e => e.at).sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
}
