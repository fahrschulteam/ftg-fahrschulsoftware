# DATEV Unternehmen online: Schüler-Barzahlungen

DATEV ist das führende Kassenbuch. FTG erfasst Schüler-Barzahlungen und nachvollziehbare Stornos von Fehlbuchungen. Andere Barausgaben werden in DATEV erfasst. Vorhandene FTG-Altbestände und Originalbelege bleiben erhalten.

## Übergabe

Abrechnung & DATEV → DATEV: Monat/Zeitraum und die tatsächliche DATEV-Zielkasse angeben. Ein Paket enthält noch nicht vorbereitete Schüler-Barzahlungen, gegebenenfalls Gegenbuchungen. Jede Zahlung kann genau einem Paket zugeordnet werden. Buchungen und Paketzuordnung werden atomar gespeichert. Wiederholte Anfragen verwenden dieselbe Paketkennung.

CSV entspricht dem Standard-ASCII-Format mit 13 Spalten gemäß DATEV Hilfe 1002367 (14.07.2026): UTF-8, Semikolon, Betrag mit Vorzeichen und Dezimalkomma, Datum TTMM. Maximal ein Monat pro Paket. Optionale Steuer- und Kontierungsfelder bleiben leer: Eine Zahlung ist keine zweite Erlösbuchung. Die Kanzlei klärt Rechnungszuordnung und Anzahlungen.

Das ZIP enthält die Import-CSV, Kontrollliste, interne Zahlungsnachweise und vorhandene hochgeladene Originalbelege. Fehlende Originale werden genannt. Die ZIP ist kein XML-Importpaket. CSV über Kassenübersicht → Optionen → Kassenbewegungen importieren einlesen. Originalbelege separat in Belege online hochladen und zuordnen.

Anzahl, Betrag und Belegnummern abgleichen, dann den Import in FTG mit Referenz/Notiz ausdrücklich bestätigen. DATEV prüft beim CSV-Import nicht auf Dubletten. Ein erneuter Download liefert dasselbe Paket; niemals erneut importieren, wenn der erste Import bereits erfolgreich war. Pakete und CSV-Prüfsumme bleiben gespeichert. Keine automatische Übertragung, kein Zugriff auf DATEV-Anmeldedaten.

## Altbestand und Korrekturen

Der frühere 15-Spalten-Vorbereitungsexport wird nicht mehr erzeugt; er ist kein Kassenbuch-online-Importformat. Frühere Übertragen-Markierungen bleiben erhalten und werden zum Abgleich angezeigt. Ein solcher Altstatus ist kein Importnachweis. Keine automatische Freigabe zur erneuten Übergabe.

Fehlbuchungen werden mit Grund und Datum als Gegenbuchung erfasst; der Ursprung bleibt unverändert. Zugeordnete Rechnungszahlungen werden gegengebucht. Ein Storno löst keine reale Auszahlung aus. Korrekturen bereits importierter Bewegungen mit DATEV abgleichen; den passenden Zeitraum dort beachten. Festschreibung und tatsächlicher Kassenbestand werden in DATEV geführt.

Bankumsätze und Rechnungen werden nicht zusätzlich als Kassenbewegungen übertragen. Eine Online-API oder ein separater Rechnungs-/Bankimport nach DATEV ist nicht Bestandteil dieses Kassenbuch-Workflows.

## Abnahme

Vor dem ersten regulären Import mit der Kanzlei Zielkasse, Zeitraum, Kontierung, Umgang mit Anzahlungen und Belegzuordnung abstimmen. Kein echter DATEV-Import wurde durch die Entwicklung ausgeführt. Die Implementierungsprüfung ersetzt diesen Abgleich nicht.

Quelle: https://wissensplattform.apps.datev.de/help/document/1002367
Prüfung: tests/datev-cash.cjs (Format, tatsächliche Migrationen, Atomizität, Dubletten, Quelldatenänderung, gespeicherte Dateien und Bestätigungsablauf); Browserprüfung des Ablaufs bei 390 px; TypeScript und Produktionsbuild.
