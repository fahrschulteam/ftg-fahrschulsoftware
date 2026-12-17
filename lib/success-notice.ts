// Fahrlehrer-App: reine Erfolgsmeldungen („… gespeichert.“, „… zugeordnet.“) werden nicht angezeigt.
// Fehler, Warnungen und Hinweise (z. B. „wird übertragen, sobald wieder Internet da ist“) bleiben sichtbar.
const SUCCESS = /(gespeichert|zugeordnet|gelöst|gelöscht|verschoben|eingetragen|übernommen|aktualisiert|erfasst|gesendet|versendet|verschickt|kopiert|unterschrieben|angelegt|gebucht|storniert|abgesagt|protokolliert|hinzugefügt|entfernt|geändert|bestätigt)[.!]?\s*$/i;
const KEEP = /(nicht|fehl|fehler|bitte|offline|internet|übertragen|warn|achtung|konnte|keine|kein |sms)/i;
export function isSuccessNotice(message: string) {
  const text = message.trim();
  return Boolean(text) && SUCCESS.test(text) && !KEEP.test(text);
}
