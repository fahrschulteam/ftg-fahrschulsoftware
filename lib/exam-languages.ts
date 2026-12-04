// Foreign theory examination languages: TÜV NORD, FAQ Führerscheinprüfung.
export const examLanguages = [
  { code: 'de', label: 'Deutsch', native: 'Deutsch' },
  { code: 'en', label: 'Englisch', native: 'English' },
  { code: 'fr', label: 'Französisch', native: 'Français' },
  { code: 'el', label: 'Griechisch', native: 'Ελληνικά' },
  { code: 'ar', label: 'Hocharabisch', native: 'العربية' },
  { code: 'it', label: 'Italienisch', native: 'Italiano' },
  { code: 'pl', label: 'Polnisch', native: 'Polski' },
  { code: 'pt', label: 'Portugiesisch', native: 'Português' },
  { code: 'ro', label: 'Rumänisch', native: 'Română' },
  { code: 'ru', label: 'Russisch', native: 'Русский' },
  { code: 'hr', label: 'Kroatisch', native: 'Hrvatski' },
  { code: 'es', label: 'Spanisch', native: 'Español' },
  { code: 'tr', label: 'Türkisch', native: 'Türkçe' },
] as const;
export type ExamLanguage = typeof examLanguages[number]['code'];
export function getExamLanguage(value: unknown) {
  const key = typeof value === 'string' ? value.trim().toLowerCase() : '';
  const aliases:Record<string,string>={arabisch:'ar',arabic:'ar',english:'en',german:'de',turkish:'tr'};
  return examLanguages.find(item => item.code === (aliases[key]||key) || item.label.toLowerCase() === key || item.native.toLowerCase() === key || item.code === key.split('-')[0]);
}
