# Ersetzendes Scannen: technischer Ablauf und Freigabegrenzen

Stand 25.10.2026. Umsetzung folgt GoBD Rz. 136–141 und § 147 AO als technischer Arbeitsablauf; keine Zertifizierung oder pauschale rechtliche Vernichtungserlaubnis.

## Einstellungen

Einstellungen → DATEV-Bereitschaft → Ersetzendes Scannen. Standard gesperrt, auch nach Veröffentlichung. Kein vorhandener Beleg erhält automatisch eine Papierfreigabe.

Die Arbeitsvorlage für den gespeicherten Verfahrensstand kann als HTML heruntergeladen und gedruckt werden. Individuelle Verfahrensdokumentation mit Versions-/Ablagereferenz, betriebliche Verantwortung, tatsächliche fachliche Prüfung, führendes Archiv, Sicherung, dokumentierter Wiederherstellungstest und Originalpflicht-/Sperrprozess müssen ausgefüllt werden. Aktivierung verlangt explizite Bestätigung dieser tatsächlich vorhandenen organisatorischen Voraussetzungen. Diese Angaben werden vom Betrieb bestätigt; die App kann deren externe Umsetzung nicht selbst verifizieren.

Jeder gespeicherte Stand wird als neue, unveränderliche Datenbankzeile protokolliert. Änderungen an Eingaben setzen Freigabe/Bestätigungen im Formular zurück. Noch nicht vollzogene Papierfreigaben nach älteren Versionen sind danach gesperrt. Keine automatische Aktivierung, keine automatische Löschung alter Stände.

## Einzelner Beleg

1. Vollständige, lesbare Aufnahme; bei mehreren Seiten eine vollständige PDF. E-Rechnungen/elektronische Originale werden nicht durch Ausdruck und Foto ersetzt.
2. Verwaltung vergleicht am Papier, korrigiert Angaben und bestätigt den Beleg in FTG.
3. Tatsächliche Übernahme in DATEV und Abruf im führenden Archiv werden manuell geprüft und bestätigt. FTG sendet hierdurch nichts automatisch.
4. Schild-Piktogramm im Belegdetail öffnet die gesonderte Scanprüfung. Alle Prüfungen müssen ausdrücklich bestätigt sein: ursprünglich Papier, gewöhnlicher Buchungsbeleg, alle relevanten Seiten/Rückseiten, Lesbarkeit, relevante Farben, keine Originalpflicht/Beweisnotwendigkeit, keine offene Verfahrens- oder Aufbewahrungssperre, tatsächlicher Abruf im führenden Archiv. Dazu Seitenzahl, Ablagereferenz und digitale Aufbewahrungsplanung.
5. Server liest den geprüften Beleg und ggf. die separate Mitarbeiter-Originalkopie, vergleicht deren SHA-256 mit den gespeicherten Hashes und kontrolliert bei PDF die tatsächliche Seitenzahl. Archiv-ZIP enthält Beleg, ggf. Originalkopie, Manifest (Daten, Qualitätsprüfung, Hashes, Verantwortung, Ablagereferenz, Verfahrensversion), Verlauf und Verfahrensstand. Das Paket wird unter neuem Schlüssel geschrieben, zurückgelesen und erneut gehasht. Erst anschließend werden Archivverweis und Papierfreigabe atomar gespeichert; Belegrevision und weiterhin aktive Verfahrensversion müssen unverändert sein.
6. Die App hat keine Änderungs- oder Löschroute für diese Archivpakete. Das ist eine Anwendungssperre, kein nachgewiesener WORM-Speicher und keine Garantie für Provider-Backup, manipulationssichere Hosting-Administration oder jahrzehntelange Verfügbarkeit. Führendes Langzeitarchiv, Datensicherung, Wiederherstellung, Zugriff und Systemwechsel sind durch den dokumentierten Betrieb abzusichern.
7. Tatsächliche Vernichtung wird separat erst nach Durchführung durch den Verantwortlichen mit Methode/Begründung dokumentiert. Dabei werden Freigabe, aktuelle Version, Belegrevision und Archivintegrität erneut geprüft. Es wird keine physische Vernichtung ausgelöst und keine digitale Datei gelöscht.

Korrektur nimmt eine noch nicht vollzogene Freigabe mit Grund zurück. Frühere Ereignisse/Archivversionen bleiben zugänglich. Bereits dokumentierte Vernichtung kann nicht rückgängig gemacht werden. Neue Verfahrensstände oder eine korrigierte DATEV-Bestätigung blockieren offene Freigaben. Das dritte Piktogramm zeigt Papier aufbewahren/gesperrt bzw. gesonderte Freigabe/Vernichtung dokumentiert; Bedeutung per Antippen/Tooltip. Fahrlehrer haben nur lesenden Zugriff auf den Status eigener Einreichungen.

## Aufbewahrung

Für gewöhnliche Buchungsbelege nennt § 147 AO regelmäßig acht Jahre ab Jahresende; offene Verfahren und andere Vorschriften können verlängern. Die App plant konservativ mindestens bis 31.12. des späteren Beleg-/Erfassungsjahrs plus acht Jahre. Das ist keine abschließende Fristberechnung für jeden Einzelfall. Es gibt keinen automatischen Fristablauf-Löschlauf. Archivversionen können einzeln heruntergeladen und auf Integrität geprüft werden.

## Prüfung und noch erforderlich

Lokale Tests `tests/receipt-scanning.cjs`: standardmäßige Sperre, fehlende organisatorische Bestätigungen, Versionskonflikt, Scanprüfungen/Originalpflicht, DATEV-Voraussetzung, Fristplanung, PDF-Seitenzahl, Hashabweichung, fehlgeschlagene Rücklesung, DB-Rollback und Dateiaufräumen, konkurrierende Verfahrensänderung auch unmittelbar vor Vernichtungsprotokoll, Rücknahme und Historie, physische Vernichtung nur als manuell bestätigter Protokolleintrag, unveränderte Belegdaten und erhaltene Dateien, Office-only Einstellungen. `tests/employee-receipts.cjs` prüft weiterhin getrennte Mitarbeiterrechte und DATEV-Status.

Nicht durch diese Tests nachgewiesen: eure individuelle Verfahrensdokumentation/fachliche Freigabe, tatsächliche DATEV-Langzeitarchivierung, Backup-/Wiederherstellungsprozess, externe Originalpflichten oder reale Scanqualität. Vor Inbetriebnahme mit Steuerberater und Verantwortlichen konkret dokumentieren. Bei Veröffentlichung bleiben der Ablauf und die Papierfreigaben gesperrt.

Quellen: https://amtliche-handbuecher.bundesfinanzministerium.de/ao/2025/Anhaenge/BMF-Schreiben-und-gleichlautende-Laendererlasse/Anhang-33/anhang-33.html ; https://www.gesetze-im-internet.de/ao_1977/__147.html ; GoBD-Änderung vom 14.07.2025 zur Aufbewahrung elektronisch empfangener Originalformate.
