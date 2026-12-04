# Gemeinsame Stammdaten – Pakete 1 bis 4

Einstellungen → Gemeinsame Stammdaten, Direktlink `/?bereich=einstellungen&abschnitt=masterdata`.

Dieser getrennte Prüfbereich arbeitet nur lesend. Der FTG-Lesestand wird beim Öffnen über einen ausdrücklich auf Büro-Identitäten beschränkten GET-Endpunkt geladen. Die eigentliche Schüler-/Fahrlehrer-App und bestehende Stammdatenformulare verwenden unverändert ihre bisherigen Quellen. Die produktiven Stammdatentabellen und ihre Verbraucher bleiben unverändert. Paket 2 ergänzt ausschließlich zwei getrennte Tabellen für Prüfentscheidungen und deren Änderungsverlauf (Migration 0073); es gibt weiterhin keine produktive Schreibanbindung zu den beiden Datenquellen.

## Daten und Vollständigkeit

`ftg-master-preview`, Version 1, enthält Quellsystem, Erfassungszeit, ausdrücklich bezeichneten Umfang und die Bereiche Personal, Fahrzeuge und Orte. Alle geladenen Originalfelder einschließlich unbekannter Erweiterungen bleiben unverändert. Originaldatei und Prüfliste sind vollständig herunterladbar; die Tabelle zeigt 30 Zeilen pro Seite. Ungültige, doppelte, zu große oder numerisch nicht verlustfrei lesbare Dateien werden vollständig abgewiesen. Die Dateigröße ist auf 20 MiB und jeder Bereich auf 10.000 Einträge begrenzt; es wird niemals ein Teilbestand still übernommen.

Der FTG-Endpunkt liest sämtliche gespeicherten Personal-/Fahrzeugfelder und die fünf bisherigen Zweigstellenbezeichnungen. Der SQL-Lesestand der Verwaltungsapp ist eine ausdrücklich bezeichnete geschäftliche Vergleichsansicht. Er exportiert keine Sozial-/Gesundheits-/Bank-Personaldaten oder Dokumentinhalte. Alle weiteren Felder, Dateien und Fachakten bleiben vollständig in der Quell-App. Diese Ansicht ist kein vollständiges Backup und ersetzt keine Wiederherstellungsprüfung.

Vergleichsdateien werden ausschließlich im Arbeitsspeicher des geöffneten Bürofensters verarbeitet. Kein Upload zum Server, keine Browser-Dauerspeicherung, keine Einbindung privater Datensätze in das öffentliche Site-Paket. Beim Neuladen muss die Datei erneut gewählt werden. Heruntergeladene Dateien geschützt aufbewahren.

## Zuordnungen

Namensgleichheit und normalisierte Kennzeichen erzeugen lediglich Vorschläge. Mehrdeutigkeiten auf beiden Seiten verhindern eine eindeutige Zuordnung. Die gefundenen Feldunterschiede werden nebeneinander angezeigt; Originalwerte werden nicht normalisiert überschrieben. Unterschiedliche Standorttypen – eigene Zweigstelle, anerkannter Schulungsort, Kundenbetriebsstätte – werden nicht miteinander gleichgesetzt. Zusätzliche Felder stehen in der Originalansicht. Der Vergleich ausgewählter Felder ist keine Aussage, dass sämtliche Attribute identisch sind.

Status „Nur FTG“ oder „Nur Verwaltung“ ist keine Lösch- oder Importempfehlung. Ein Zuordnungsvorschlag wird nicht als bestätigte gemeinsame Identität gespeichert.

## Quelle erneut lesen

`docs/master-data-readonly-export.sql` enthält ausschließlich SELECT und erstellt die Vergleichsansicht aus dem bestehenden Supabase-Projekt. Der erste echte Lesestand wurde separat außerhalb des Repositorys als geschützte lokale JSON-Datei abgelegt. Er ist nicht im veröffentlichten Paket enthalten. Keine Zugangsschlüssel werden benötigt oder in die Benutzeroberfläche eingegeben. Eine automatische dauerhafte Verbindung ist in diesem Paket noch nicht eingerichtet.

## Prüfung und nächste Freigaben

Tests: unveränderte Originalwerte und lange Unicode-Texte, unbekannte Felder, Klassen-/Standortlisten, Mehrdeutigkeiten auf beiden Seiten, Standorttypen, ungültige/doppelte IDs, nicht sichere Ganzzahlen, Roundtrip der gesamten Datei, Büro-Berechtigung, no-store und ausschließlich GET. Vollständiges TypeScript-/Produktionsbuild prüfen. Oberfläche zusätzlich mit dem realen Lesestand überprüfen, ohne produktive Daten zu schreiben.

Vor einem Wechsel der führenden Quelle stehen noch aus: vollständige Sicherung aller Daten und Originaldateien einschließlich lokaler Bestände, Wiederherstellung in einer getrennten Umgebung, bestätigte reale ID-Zuordnung, Rechtevertrag je Feld, feldweise versionierte Schreibschnittstelle, paralleler Probelauf und geprüfter Rückweg. Historische Rechnungen, Zahlungsstände, Nachweise und ausstehende Offline-Vorgänge bleiben dabei unverändert. Diese Bedingungen dürfen nicht durch einen bloßen erfolgreichen Vergleich ersetzt werden.

## Paket 2: Prüfentscheidungen

Unter Prüfen lassen sich die zwei zugehörigen Quellkennungen auswählen und mit Begründung als bestätigt, nicht zugehörig oder später zu prüfen kennzeichnen. Bestätigungen können ausdrücklich zurückgenommen werden. Ein Paar erhält eine laufende Revision; sämtliche vorherigen Zustände bleiben im Ereignisverlauf. Produktive Stammdaten, Rechnungen und Dateien werden dadurch weder geändert noch zusammengeführt. Die Bestätigung betrifft die Identitätszuordnung anhand der ausgewählten Momentaufnahme, keine Feldübernahme und keine automatische Prüfung der Echtheit einer Vergleichsdatei.

Der Büro-Endpunkt prüft Anmeldung und Herkunft. Eine ausdrückliche Checkbox und eine vollständige Begründung sind erforderlich. Gespeichert werden Quellkennungen, Prüfsummen der geprüften Datensätze und der Vergleichsdatei, Erfassungszeit, Status, Begründung, Bearbeiter und Revision; keine zusätzlichen externen Personalakte-Inhalte. Beide Seiten dürfen im jeweiligen Bereich nur einer gleichzeitig bestätigten Zuordnung angehören. Auflösen bestehender Dubletten ist ein späterer eigener Vorgang, keine automatische Folge der Bestätigung.

Optimistische Revisionen und atomare Änderungen/Ereignisse verhindern stilles Überschreiben paralleler Entscheidungen. Ein eindeutiger Vorgangsschlüssel macht Wiederholung derselben Anfrage idempotent. FTG-Daten werden serverseitig frisch gelesen und auf denselben Prüffingerabdruck geprüft; zusätzlich schützt die Schreibbedingung den Zeitstand während der Transaktion. Ein geänderter FTG-Datensatz oder konkurrierende Entscheidung führt zu 409. Bei geändertem geladenem Quelldatensatz zeigt die Oberfläche eine erneute Prüfung an. Die Gegenseite bleibt eine benannte Momentaufnahme, keine live authentifizierte Schnittstelle.

## Paket 2: Prüfpaket sichern und wieder öffnen

Das Prüfpaket enthält den vollständigen geladenen FTG-Lesestand, den Originaltext der Verwaltungs-Momentaufnahme, den aktuell lesbaren Prüfverlauf und SHA-256-Prüfsummen. Beim Wiederöffnen werden die Prüfsummen und Formate kontrolliert, bevor die Lesestände im Fenster angezeigt werden. Vor neuen Entscheidungen sollte der FTG-Lesestand aktualisiert werden; serverseitig gilt ohnehin der aktuelle FTG-Fingerabdruck. Archivierte Prüfentscheidungen aus der Datei werden nicht automatisch in die Datenbank zurückgeschrieben.

Ein Prüfpaket ersetzt KEIN vollständiges Datenbank-/Dokumenten-/Offline-Backup. Die Prüfsummen weisen unveränderte Paketbestandteile nach, keine digitale Urheberschaft und keine vollständige Produktiv-Wiederherstellbarkeit. Ungültiges UTF-8 wird abgewiesen. Ein Paket über 20 MiB wird beim Sichern vollständig abgewiesen, statt eine verkürzte oder nicht wieder öffnungsfähige Datei auszugeben.

Erweiterte lokale Tests decken unveränderte Stammdaten/Rechnungen, Rücknahmehistorie, eindeutige aktive Bindungen, Wiederholungen, Versionskonflikte, Quelländerung im Schreibmoment, Rollback bei Ereignisfehler, Berechtigungen, Herkunftsschutz sowie vollständiges Wiederöffnen mit langen Zusatzfeldern und Manipulationserkennung ab. In der Live-Oberflächenprüfung werden keine echten Zuordnungen stellvertretend bestätigt.

## Paket 3: Übernahmeplan (noch ohne produktive Übernahme)

Der aufklappbare Übernahmeplan liest FTG-Daten und den Büro-Prüfverlauf erneut. Nur ausdrücklich bestätigte Identitäten erscheinen als Paare. Fehlende oder seit der Bestätigung geänderte Datensätze, doppelte Kennungen und unterschiedliche Standorttypen sperren Vorschläge. Nicht bestätigte Einträge werden gezählt, niemals als Lösch-/Neuanlageauftrag behandelt.

Der erste Feldvertrag umfasst Personal-Vorname/Nachname/E-Mail/Telefon, Fahrzeug-Kennzeichen/Marke/Modell und die Bezeichnung eigener Zweigstellen. Keine semantische Gleichsetzung von Rollen, Status, Klassen, Standortlisten, Preisen, Einheiten, Datums-/HR-Feldern. Unbekannte und app-spezifische Originalfelder bleiben in beiden Snapshots vollständig erhalten. Für unterschiedliche Werte wählt das Büro ausdrücklich FTG, Verwaltung oder getrennte Beibehaltung. Es gibt keinen vorausgewählten Sieger. Ein leerer führender Wert oder ein anderes Datenformat ergibt keinen Änderungsvorschlag; fehlende Ziel-Texte dürfen mit einem ausdrücklich gewählten nichtleeren Quelltext vorbereitet werden. Die Vorschau zeigt Ziel, Feld, Vorher und Nachher.

Der vollständige Entwurf enthält beide geladenen Snapshots (Verwaltungsdatei im Originaltext), Prüfentscheidungen, Feldwahl, Änderungsvorschläge, offene Punkte und Prüfsumme. Er ist ausdrücklich nicht ausführbar. Vor dem Sichern werden aktuelle FTG-Daten und Prüfentscheidungen erneut gelesen; veränderte Entscheidungen verlangen erneute Prüfung. Beim Wiederöffnen über denselben Dateiöffner werden Paket und Feldvertrag geprüft. Archivierte Entscheidungen werden niemals in die Datenbank geschrieben. Feldwahlen werden erst nach Abgleich mit unverändertem aktuellem Prüfverlauf angeboten. Wiederöffnen stellt keinen Nachweis aktueller Daten der Verwaltungsapp dar; diese bleibt eine Momentaufnahme.

20-MiB-Grenze vollständig, keine Kürzung. Quelldaten werden weder geschrieben noch gelöscht; es gibt keinen neuen Server-Schreibendpunkt und keine zusätzliche Migration. Der Browser speichert keine Entwürfe dauerhaft. Der vollständige Plan kann trotz offener Punkte lokal gesichert werden und ist keine vollständige Sicherung oder digitale Signatur. Vor echtem Betrieb bleiben vollständige Sicherung/Wiederherstellung, authentifizierte Verbindung, Feldrechte, versionierte Schreibschnittstellen und Parallel-/Rückwegtest erforderlich. Tests: `node tests/master-data-plan.cjs`, bestehende Prüfbereichs-/Reviewtests, TypeScript und Produktionsbuild.

## Paket 4: Sicherung unabhängig von Identitätszuordnungen

Geschützter Download der FTG-Datenbank und Originaldateien, lokal wiederherstellbares Archiv sowie ausführbares Offline-Prüfwerkzeug. Umfang, Grenzen und verbleibende Sicherungen: [master-data-backup.md](master-data-backup.md). Produktive Synchronisation bleibt aus.
