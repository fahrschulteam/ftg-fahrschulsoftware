// Texte für Zahlungserinnerung und Mahnung bei Ratenvereinbarungen.
// Derselbe Text wird für den Brief (DIN 5008, FTG-Briefkopf) und für die E-Mail (FTG-Mailvorlage) verwendet.
export type RateLetterKind = 'reminder' | 'dunning';
export type RateLetterInput = {
  kind: RateLetterKind;
  recipientName: string;
  studentNo: string;
  paymentReference: string;
  sequenceNo: number;
  dueDate: string;
  amountCents: number;
  deadline: string;
  issuer: { name: string; phone: string; email: string; iban: string; accountHolder: string };
};

const euro = (cents: number) => (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const day = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
const iban = (value: string) => value.replace(/\s/g, '').match(/.{1,4}/g)?.join(' ') || '';

export function rateLetter(a: RateLetterInput) {
  const subject = a.kind === 'reminder'
    ? `Zahlungserinnerung zu Ihrer Ratenvereinbarung · Rate ${a.sequenceNo}`
    : `Mahnung zu Ihrer Ratenvereinbarung · Rate ${a.sequenceNo}`;
  const intro = a.kind === 'reminder'
    ? 'bei unserem Zahlungsabgleich haben wir festgestellt, dass die folgende Rate Ihrer Ratenvereinbarung noch nicht vollständig bei uns eingegangen ist. Sicher handelt es sich nur um ein Versehen.'
    : 'für die folgende Rate Ihrer Ratenvereinbarung ist nach unserem geprüften Zahlungsstand trotz unserer Zahlungserinnerung weiterhin ein Betrag offen.';
  const ask = a.kind === 'reminder'
    ? `Bitte überweisen Sie den offenen Betrag bis zum ${day(a.deadline)}.`
    : `Wir bitten Sie, den rückständigen Betrag von ${euro(a.amountCents)} bis spätestens ${day(a.deadline)} zu überweisen.`;
  const bank = a.issuer.iban
    ? `Empfänger: ${a.issuer.accountHolder || a.issuer.name}\nIBAN: ${iban(a.issuer.iban)}\nVerwendungszweck: ${a.paymentReference}`
    : `Bitte nutzen Sie das in Ihrer Vereinbarung angegebene Konto.\nVerwendungszweck: ${a.paymentReference}`;
  const closing = a.kind === 'reminder'
    ? 'Falls Sie inzwischen bezahlt haben, betrachten Sie dieses Schreiben bitte als gegenstandslos. Bei Fragen oder Zahlungsschwierigkeiten rufen Sie uns gerne an – gemeinsam finden wir eine Lösung.'
    : 'Sollte die Zahlung bereits erfolgt sein, teilen Sie uns bitte Zahlungsdatum und Verwendungszweck mit. Bei Rückfragen oder Zahlungsschwierigkeiten melden Sie sich bitte umgehend bei uns.\n\nDieses Schreiben betrifft ausschließlich die genannte fällige Rate. Die übrigen vereinbarten Fälligkeiten bleiben unverändert.';
  const text = `Guten Tag ${a.recipientName},\n\n${intro}\n\nSchülernummer: ${a.studentNo}\nRate: ${a.sequenceNo}\nFällig seit: ${day(a.dueDate)}\nNoch offen: ${euro(a.amountCents)}\n\n${ask}\n${bank}\n\n${closing}\n\nMit freundlichen Grüßen\n${a.issuer.name}\n${[a.issuer.phone, a.issuer.email].filter(Boolean).join(' · ')}`;
  return { subject, text };
}
