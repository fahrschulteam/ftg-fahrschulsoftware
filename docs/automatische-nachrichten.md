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

## Täglicher Lauf

- `POST /api/automation/daily` auf der Portal-Adresse, nur mit dem Schlüssel aus
  `app_settings.automation_token` im Kopf `x-ftg-automation-token`.
- Aufgerufen täglich um 06:20 UTC von pg_cron im Supabase-Projekt „Fahrschulverwaltung“
  (Job `ftg-fahrschulsoftware-tageslauf`, Schlüssel in `privat.automation_token`).
  Schlüssel wechseln: in beiden Tabellen gleich ändern.
- Sicherheit wie bei den Raten-Erinnerungen: Anspruch in `app_settings` vor dem Versand,
  höchstens eine Nachricht je Fall, unklarer Versand wird nicht wiederholt, max. 40 je Lauf.

Test: `node tests/auto-messages.cjs` (nur lokale Testdaten, simulierter Versand).
