# FTG – Sicherung und lokaler Wiederherstellungstest

Einstellungen → Gemeinsame Stammdaten → Sicherung & Wiederherstellung. Identitätszuordnungen können später erfolgen; dieser Baustein arbeitet unabhängig davon. Keine Synchronisation, keine Änderung produktiver Daten, keine neue Geschäftsdaten-Migration.

## Bedienung und Umfang

1. **Bestand prüfen** liest Tabellen-/Zeilenzahlen und Originaldateien.
2. **Sicherung erstellen** liest den vollständigen FTG-Bestand und vergleicht ihn in einem zweiten Durchlauf. Fortschritt und Abbrechen sind sichtbar.
3. **Fertige ZIP speichern** ist erst nach vollständigem Archivabschluss verfügbar. Bewusster Download-Klick statt eines nach langem Hintergrundlauf möglicherweise blockierten automatischen Downloads. Das fertige Archiv bleibt nur im geöffneten Fenster verfügbar; nach Speichern geschützt aufbewahren. Keine dauerhafte Browserablage.
4. **Prüfwerkzeug herunterladen** ermöglicht den getrennten lokalen Kopiertest mit Python 3.11+, ohne Zusatzpakete oder Netzwerk.

Enthalten sind alle anwendungseigenen D1-Tabellen einschließlich Einstellungen, historischer Importtabellen und gespeicherter Zugangstoken sowie sämtliche aktuellen DOCUMENTS-Objekte, auch noch nicht verknüpfte. Alle Felder bleiben erhalten. Der am 25.10.2026 gelesene echte Bestand: 82 Tabellen, 364.812 Zeilen und zehn Originaldateien. Nicht verschlüsselt; enthält persönliche Daten und Zugangstoken. Nicht in Git oder öffentliche Ablagen übernehmen.

## Schutz und technische Umsetzung

Nur angemeldete Büro-Identitäten. GET `/api/admin/backup` liefert das Inventar. POST `/api/admin/backup-read` transportiert private Leseparameter im Body und erlaubt ausschließlich `start`, `part`, `object`, `finish`; alle Aktionen sind lesend und prüfen zusätzlich die Herkunft. Kein PUT/DELETE und kein produktiver Restore-Endpunkt. Keine Zugangsfreigabe für Schüler-, Fahrlehrer- oder Beleg-Mitarbeiter-Token. Antworten privat/no-store. Der frühere Ein-Worker-Gesamtdownload ist abgeschaltet.

Der vollständige historische Bestand passt nicht in den Speicher eines einzelnen Worker-Vorgangs. Deshalb viele kleine Anfragen und ZIP-Zusammenbau im Büro-Browser. Höchstens vier Datenanfragen gleichzeitig. Bei rowid-Tabellen werden in der Datenbank nur Kennungen und numerische Zeilengrößen in einem Fenster aufsummiert; keine großen JSON-Inhalte zwischengespeichert. Je Anfrage höchstens 500 Zeilen bzw. ungefähr 4 MiB inklusive Kodierungsreserve, mindestens eine vollständige große Einzelzeile. Die nächste Abschnittsgröße passt sich dem tatsächlich gelesenen Umfang an. Kein pauschales Kürzen, kein LIMIT auf den Gesamtbestand. WITHOUT-ROWID-Tabellen nutzen eine anhand ihrer größten kodierten Zeile bestimmte Seitengröße.

INTEGER als Dezimaltext, REAL über `printf('%!.17g')`, BLOB als Hextext, unveränderter Text und NULL getrennt. Keine JavaScript-Rundung großer Ganzzahlen. rowid, generierte Spalten, sqlite_sequence, Schemaobjekte und vorhandene Foreign-Key-Probleme werden berücksichtigt. JSON-Zellen bleiben unter der D1-Funktionsargumentgrenze; ein balancierter Verkettungsbaum hält die Ausdruckstiefe auch bei breiten Tabellen unter der Live-Grenze 100.

Jeder tatsächliche Abschnitt erhält SHA-256 und wird im zweiten Durchlauf vollständig erneut gelesen und verglichen. Der Abschluss vergleicht Schema, Tabellenmengen, Sequenzen, Referenzprobleme und Dateimetadaten. Originale erhalten eigene Hashes und sichere technische Archivnamen; ursprüngliche Schlüssel und Metadaten bleiben im Manifest. ZIP-Endsatz und Inhaltsverzeichnis-Grenzen werden vor der Bereitstellung geprüft. Abbruch, fehlende Dateien, geänderte Werte oder unvollständige Inhalte erzeugen keine vermeintlich fertige ZIP. Vorübergehende 429/5xx-Lesefehler werden begrenzt wiederholt; Bestandskonflikte bleiben Abbruchgründe.

Die Sicherung ist ausdrücklich **keine atomare Momentaufnahme** über alle Leseanfragen und die Dateiablage. Vor einem Systemwechsel ruhiges Wartungsfenster, Belegverknüpfungen und laufende Funktionen in einer getrennten Cloud-Umgebung prüfen. Prüfsummen belegen Integrität, keine digitale Urheberschaft.

Grenzen: 95 Anwendungstabellen, 10.000 Originaldateien, maximal 10.002 ZIP-Einträge insgesamt, 1 GiB Archiv-Nutzdaten, 32 MiB je Original, 8 MiB je kodiertem Datenabschnitt, 16 MiB Schema-Metadaten. Virtuelle Tabellen oder nicht verlustfrei lesbare Strukturen verlangen einen gesonderten Export. Bei Überschreitung Abbruch, keine gekürzte Sicherung. Automatische Nachtsicherung: siehe docs/nachtsicherung.md.

## Lokaler Wiederherstellungstest

`public/tools/ftg_restore_backup.py BACKUP.zip NEUER_ORDNER`. Ziel muss noch nicht existieren. Das Werkzeug prüft ZIP-Struktur, Manifest und SHA-256 sämtlicher Bestandteile, erstellt nur eine neue lokale SQLite-Datei und Originaldateikopien und vergleicht anschließend alle Tabellenwerte, generierten Werte und Schemaobjekte. Zusätzlich SQLite-Integritätsprüfung und Vergleich der Foreign-Key-Probleme mit dem Original. Bereits vorhandene Probleme werden ausgewiesen, niemals still repariert.

Sichere technische Dateinamen verhindern Pfadausbruch; Originalschlüssel werden nicht als Zielpfade verwendet. Schema-SQL wird nur in der neuen Datei ausgeführt. ATTACH/DETACH, Dateifunktionen und fremde PRAGMAs sind blockiert; Erweiterungsladen ist nicht aktiviert. Keine aktiven App-Prozesse, kein E-Mail-/SMS-Versand. Vorhandene Verzeichnisse werden nie überschrieben. Ein fehlgeschlagener Testordner bleibt zur Prüfung erhalten.

Ergebnis `Wiederherstellung-Pruefergebnis.json`: Archivhash, Tabellen-/Zeilen-/Dateizahlen, vollständiger Wertevergleich, Integrität und Grenzen. `productionModified=false` und `migrationReady=false`. Der lokale Kopiertest ersetzt keinen funktionalen Gesamttest in einer getrennten D1/R2-Site. Kein produktives Rücksichern angeboten.

## Weiterhin separat erforderlich

- Zweite Verwaltungsapp: PostgreSQL inklusive benötigter Rollen/RLS/Policies/Funktionen, Auth-Konfiguration/-Bestände und originale Storage-Dateien. Nur inventarisiert: 70 öffentliche Basistabellen, vier private Buckets, 53 Objekte, 75.115.339 Bytes (25.10.2026). Das ist keine Sicherung oder Wiederherstellungsbestätigung.
- Noch ungesendete IndexedDB-/Offline-Vorgänge auf jedem Handy/Tablet und lokale Browserbestände beider Apps. Serverzugriff kann andere Geräte nicht lesen. Vor Wechsel synchronisieren und pro Gerät kontrollieren. Quellcode-Inventar der betroffenen Speicherbereiche separat erstellt, keine Gerätewerte gelesen.
- Quellcode, Laufzeit-Secrets, Provider-/Domain-/E-Mail-/SMS-/DATEV-Konfiguration geschützt getrennt sichern.

## Prüfungen und Nachweise

`tests/backup.cjs`: bestehendes Migrationsschema und synthetische Randfälle, große INTEGER, REAL/BLOB/NULL/Unicode, lange Zusatz-JSONs und große Einzeltexte, 80-spaltige Tabelle und Ausdruckstiefe bei 100 Spalten, rowid/Sequenz/generierte Spalten/WITHOUT ROWID/View/Trigger, Dateipagination, unsichere Originalnamen, fehlende/geänderte Dateien, beschädigtes Archiv, Schema-/Werteänderungen, kein Überschreiben, Büro-/Herkunftsschutz. Tatsächlicher Browser-Koordinator mit Read-API gegen lokale Daten, anschließend Python-Wiederherstellung. Großbestandstest mit 364.812 synthetischen Zeilen und vollständigem Wertevergleich. TypeScript und Produktionsbuild.

Echte Downloads und lokale Wiederherstellung werden getrennt protokolliert; nur tatsächlich abgeschlossene Prüfungen gelten als erfolgreich. Produktiver Cloud-Restore, zweites System und Gerätebestände sind noch offen.

Grundlagen: [D1-Limits](https://developers.cloudflare.com/d1/platform/limits/), [R2-Pagination/Metadaten](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/), [Supabase-Backupumfang](https://supabase.com/docs/guides/platform/backups).
