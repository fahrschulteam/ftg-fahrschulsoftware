# Belegeingang und Kassenübernahme

Unter `/belege` können berechtigte Bürobenutzer Fotos oder PDFs hochladen,
auslesen lassen, prüfen und speichern. Einstieg: Abrechnung & DATEV → Kassenbuch
→ Belegeingang. Der Rückweg öffnet das Kassenbuch direkt.

Der Upload ist zunächst ein Entwurf. Erst nach Bestätigung der Angaben und einer
gesonderten Übernahme wird eine offene Barausgabe angelegt. Erforderlich sind
EUR, Barzahlung, tatsächliches Zahlungsdatum, Kassenkonto, Gegenkonto,
Umsatzsteuersatz und Bestätigung der Zahlung aus der betrieblichen Kasse.
Gemischte Steuersätze erfordern eine manuelle Aufteilung und werden nicht
automatisch in einen einzelnen Steuersatz umgerechnet. Die Übernahme verhindert
negative Kassenbestände, Buchungen in festgeschriebene Zeiträume und erneute
Übernahmen desselben Belegs. Originaldatei und Buchung bleiben verbunden.

Die öffentliche Schülerseite gibt keinen Zugriff auf diesen Bereich. Middleware
und Beleg-API prüfen die bestehende Bürofreigabe. Der serverseitige OpenAI-Zugang
wird ausschließlich über die Sites-Laufzeitumgebung bereitgestellt.

Migration: `0036_unknown_taskmaster.sql` ergänzt Beleg- und Ereignistabellen.
Bestehende Kasseneinträge werden nicht verändert. Die drei Belege aus dem
bisherigen Belegbüro sollen nach Veröffentlichung mit Original und Angaben als
Entwürfe übernommen werden; sie werden nicht automatisch gebucht.

Prüfung: TypeScript, Produktionsbuild, `node tests/receipt-booking.cjs` und
`node tests/portal-access.cjs`. Eine DATEV-Online-Anbindung ist nicht enthalten.
