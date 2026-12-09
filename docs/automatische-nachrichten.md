# Automatische Nachrichten

Einstellungen → **Automatische Nachrichten**. Beide Nachrichten sind ab Werk **ausgeschaltet**.
Die Seite zeigt zusätzlich einen Probelauf ohne Versand.

## Wochenhinweis an die Fahrlehrer

- Montags eine E-Mail je Fahrlehrer mit seinen Fahrschülern, deren letzte Fahrstunde
  mindestens 14 Tage zurückliegt und für die keine Fahrstunde geplant ist – mit Handynummer.
- Zuständig ist die Hauptzuordnung (Schülerakte), sonst eine andere Zuordnung, sonst der
  Fahrlehrer der letzten Fahrstunde.
- Kein Hinweis mehr nach bestandener Praxisprüfung oder „Ausbildung abgeschlossen“.
  Doppelklassen-Fälle (erste Klasse bestanden, weitere nicht begonnen) laufen stattdessen
  über die Doppelklassen-Liste.
- Jeder Fahrlehrer kann den Hinweis in der Fahrlehrer-App unter Voreinstellungen abschalten.

## Doppelklassen

- Liste: Auswertungen → **Doppelklassen** (erste Klasse praktisch bestanden, weitere Klasse
  ohne Fahrstunde). Druckbar wie die anderen Listen.
- Nachricht an den Fahrschüler (E-Mail und SMS) einmalig 30 Tage nach der Prüfung mit Bitte
  um Rückmeldung. Fälle älter als 120 Tage werden nicht mehr angeschrieben.
- Ohne Klassenangabe zählt eine Praxisprüfung für die Hauptklasse der Schülerakte.
- `data.autoMessagesOptOut = true` sperrt die Nachricht für einen Schüler; die SMS beachtet
  zusätzlich `data.smsAppointmentsOptOut`.
- Jeder Versand steht im Kommunikationsverlauf des Schülers.

## Fristablauf-E-Mail an den Fahrschüler

- Schalter „Fristablauf: E-Mail an den Fahrschüler“ (ab Werk aus).
- Fristablauf je Klasse = Antragsabgabe + 1 Jahr; nach bestandener Theorieprüfung = Theorieprüfung + 1 Jahr
  (`lib/application-deadline.ts`).
- Einmalig ab 3 Monate vor Fristablauf (Schlüssel `auto:frist:<Schüler>:<Frist>`); mehrere Klassen mit
  gleicher Frist in einer E-Mail. Nicht bei abgelaufener Frist, bestandener Praxisprüfung,
  abgeschlossener Ausbildung oder archivierten Schülern. Ohne E-Mail-Adresse: nur im Probelauf sichtbar.

Test: `node tests/deadline-reminder.cjs`.

## Täglicher Lauf

- `POST /api/automation/daily` auf der Portal-Adresse, nur mit dem Schlüssel aus
  `app_settings.automation_token` im Kopf `x-ftg-automation-token`.
- Aufgerufen täglich um 06:20 UTC von pg_cron im Supabase-Projekt „Fahrschulverwaltung“
  (Job `ftg-fahrschulsoftware-tageslauf`, Schlüssel in `privat.automation_token`).
  Schlüssel wechseln: in beiden Tabellen gleich ändern.
- Sicherheit wie bei den Raten-Erinnerungen: Anspruch in `app_settings` vor dem Versand,
  höchstens eine Nachricht je Fall, unklarer Versand wird nicht wiederholt, max. 40 je Lauf.

Test: `node tests/auto-messages.cjs` (nur lokale Testdaten, simulierter Versand).

## Push-Erinnerung Prüfungsanforderung (Fahrlehrer-App)

- Schalter „Montags: Push-Erinnerung Prüfungsanforderung“ (ab Werk aus).
- Montags 09:00 Uhr Berlin an alle aktiven Fahrlehrer, deren Handy Benachrichtigungen
  eingeschaltet hat (Fahrlehrer-App → Voreinstellungen → Push-Benachrichtigungen).
- Text: Prüfungsanforderung für in 2 Wochen, mit KW und Datum Mo–Fr.
- `POST /api/automation/weekly-push` (gleicher Schlüssel wie der Tageslauf), aufgerufen von pg_cron
  Job `ftg-fahrschulsoftware-montag-push` montags 07:00 und 08:00 UTC; gesendet wird nur
  zwischen 9 und 12 Uhr Berlin und höchstens einmal je Montag (`app_settings` push:exam-request:DATUM).
- Web Push ohne Fremdbibliothek (`lib/web-push.ts`), VAPID-Schlüssel in `app_settings` webpush:vapid.
- Eigene Töne sind bei Web-Push technisch nicht möglich; es klingt der normale Mitteilungston.
