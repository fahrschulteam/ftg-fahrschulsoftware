# Zustellungskontrolle für Raten-Erinnerungen

Die Tabelle zeigt einen grauen Haken für vom Anbieter angenommenen Versand und einen grünen Haken ausschließlich für ein bestätigtes delivered-Ereignis. Details und Zeitpunkt sind als Titel und zugängliche Beschriftung hinterlegt. Fehler oder unklarer Versand erhalten ein Warnsymbol. Ein fehlendes Ereignis beweist keinen Zustellfehler.

Abruf beim Öffnen/Aktualisieren bzw. mit „Zustellung prüfen“, kein Hintergrundzeitplan. Bestehender Brevo-Schlüssel wird nur serverseitig verwendet. Keine Webhooks oder neuen Zugangsdaten erforderlich. Je Abruf maximal zehn noch unbestätigte Nachrichten; fünf Minuten Abfrageabstand je Nachricht. Bei vielen Einträgen mehrmals aktualisieren. SMS: höchstens 100 delivered-Ereignisse für die Nummer in 90 Tagen; außerhalb dieses Fensters bzw. bei mehr Ereignissen bleibt ein nicht gefundenes Ereignis unbestätigt. Kein künstliches Grün und kein erneuter Versand. API-Rechte/Anbieteraufbewahrung können Bestätigungen begrenzen.

E-Mail: exakte Anbieter-ID plus E-Mail-Adresse. SMS: exakte Anbieter-ID plus normalisierte Empfängernummer. Zeitstempel nur aus passenden gültigen Ereignissen. Versandstatus und bisherige Annahmelogik bleiben erhalten, deliveredAt wird separat ergänzt. Keine Datenbankmigration nötig.

Technische Zustellmeldung ist kein Lese- oder rechtlicher Zugangsnachweis.

Quellen: https://developers.brevo.com/reference/get-email-event-report und https://developers.brevo.com/reference/get-sms-events

Tests: tests/mail-delivery.cjs prüft echte Zuordnung, falsche IDs/Empfänger, sent/accepted/opened ohne delivered, Cache, SMS, Bereichsfilter und Providerfehler. Keine echten Nachrichten werden zu Testzwecken versendet. Livebestätigung einer neuen Raten-Erinnerung setzt eine tatsächlich bereits versandte Nachricht und die Rückmeldung des Anbieters voraus.
