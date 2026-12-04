# E-Mail aus der Fahrschülerliste

Die E-Mail-Adresse bleibt gespeichert und suchbar, wird aber nicht mehr als zusätzliche Kontaktzeile in der Liste ausgegeben. Im Drei-Punkte-Menü öffnet „E-Mail senden“ ein FTG-Nachrichtenfenster. Es enthält den ausgewählten Schüler und dessen E-Mail-Adresse. Fehlt sie, kann sie für die Nachricht eingetragen werden; dadurch werden keine Stammdaten überschrieben.

Betreff, Nachricht und die Prüfung von Empfänger/Inhalt sind vor dem expliziten Senden erforderlich. Öffnen oder Schließen erzeugt keine Nachricht. Versand läuft über den vorhandenen serverseitigen /api/communications-Endpunkt und wird in dessen Verlauf gespeichert. Kein mailto-Umweg und keine automatische Nachricht. Keine Anhänge oder Rechnungszuordnungen werden durch den Schnellzugriff hinzugefügt.

Doppelklickschutz während des Requests; nach einer bestätigten Übergabe bleibt der Versandknopf gesperrt. Ein unklarer Ausgang wird nicht automatisch wiederholt und erfordert vorherige Kontrolle beim Versanddienst. Übergabe an den Anbieter ist keine Zustellbestätigung (grauer Status). Validierungsfehler erlauben eine Korrektur. Es werden keine Kontaktdaten entfernt und keine API-/Datenbankschemata geändert.

Prüfung: TypeScript, Produktionsbuild, tests/student-email.cjs mit simuliertem Versand (Pflichtangaben, exakter Schüler/Empfänger, Bestätigung, Provider-ID, Validierungsfehler, Timeout, kein Retry) sowie vorhandener Rechnungshinweis-Test. Browserprüfung beschränkt sich auf Öffnen, vorbefüllten Empfänger, fehlende E-Mail-Zeile und Schließen ohne Versand. Keine echte Test-E-Mail.

## Dokumente anhängen
Im E-Mail-Fenster „Dokumente anhängen“ wählen. PDF, JPG, PNG, TXT, DOCX und XLSX; maximal fünf Dateien, zusammen 5 MiB. Namen und Größen erscheinen vor dem Versand, einzelne Dateien können entfernt werden. Bei Änderungen muss die Prüfung erneut bestätigt werden. Erst „E-Mail senden“ übergibt Nachricht und Dateien gemeinsam an Brevo. Server validiert Anzahl, Dateinamen, Base64, Größe und Dateisignatur. Anhänge werden nicht als eigene Schülerakten-Dokumente archiviert; lokale Originale aufbewahren. Keine automatische Wiederholung bei unklarem Versand. Anbieterannahme ist kein Zustellnachweis.
