export function smsPhone(value: string): string | null {
  const compact = value.trim().replace(/[\s()./-]/g, '');
  if (!/^\+?\d+$/.test(compact)) return null;
  const number = compact.startsWith('+') ? compact.slice(1) : compact.startsWith('00') ? compact.slice(2) : compact.startsWith('0') ? '49' + compact.slice(1) : compact;
  if (!/^[1-9]\d{7,14}$/.test(number)) return null;
  if (number.startsWith('49') && !/^49(?:15|16|17)\d{7,10}$/.test(number)) return null;
  return number;
}

export function appointmentSmsText(date: string, start: string, end: string): string {
  const [year, month, day] = date.split('-');
  return `FTG: Deine Fahrstunde ist am ${day}.${month}.${year} von ${start} bis ${end} Uhr geplant. Bei Fragen melde dich bei deinem Fahrlehrer.`;
}

export type ArrivalKind = 'early' | 'here' | 'late';
export function arrivalSmsText(kind: ArrivalKind, firstName: string, date: string, start: string, instructorFirstName: string): string {
  const signature = instructorFirstName.trim() ? `Dein Fahrlehrer ${instructorFirstName.trim()}` : 'Bis bald!';
  const hello = firstName.trim() ? `Hallo ${firstName.trim().slice(0, 16)}!` : 'Hallo!';
  if (kind === 'here') return `${hello} Ich bin am vereinbarten Treffpunkt und freue mich auf unsere Fahrstunde. Bis gleich! ${signature}`;
  const offset = kind === 'early' ? -15 : 15;
  const time = new Date(`${date}T${start}:00Z`);
  time.setUTCMinutes(time.getUTCMinutes() + offset);
  const eta = time.toISOString().slice(11, 16);
  const dayChanged = time.toISOString().slice(0, 10) !== date;
  const day = dayChanged ? ` am ${time.toISOString().slice(8,10)}.${time.toISOString().slice(5,7)}.` : '';
  return kind === 'early'
    ? `${hello} Ich bin ca. 15 Minuten früher da (${eta} Uhr${day}). Wenn es dir passt, starten wir früher. Bis gleich! ${signature}`
    : `${hello} Ich komme ca. 15 Minuten später (${eta} Uhr${day}). Danke für dein Verständnis. Bis gleich! ${signature}`;
}

export function smsNeedsUnicode(text: string): boolean {
  const gsm = new Set("@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà^{}\\[~]|€");
  return [...text].some(character=>!gsm.has(character));
}
