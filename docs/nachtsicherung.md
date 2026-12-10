# Nachtsicherung (täglich ab 01:00 Uhr)

- **Was:** vollständige Sicherung wie „Sicherung erstellen → Fertige ZIP speichern“ (alle Tabellen + alle Originaldateien,
  zweiter Lesedurchlauf mit Wertevergleich, Manifest mit SHA-256). Wiederherstellungstest unverändert mit
  `public/tools/ftg_restore_backup.py`.
- **Wo:** EU-Dateiablage `ftg-verwaltung-dateien` unter `nightly-backups/<JJJJ-MM-TT>/`. Diese Ordner werden von
  jeder Sicherung ausgenommen. Es bleiben immer die **zehn neuesten** fertigen Sicherungen; ältere werden gelöscht.
- **Wann/wie:** pg_cron im Supabase-Projekt „Fahrschulverwaltung“, Job `ftg-fahrschulsoftware-nachtsicherung`,
  jede Minute von 23:00–04:59 UTC → `POST /api/automation/backup` `{"action":"step"}` mit Kopf
  `x-ftg-automation-token` (Tageslauf-Schlüssel). Begonnen wird erst ab 01:00 Uhr Berlin (Sommer-/Winterzeit
  automatisch), höchstens eine Sicherung je Tag. Jeder Aufruf arbeitet ca. 20 Sekunden und merkt sich den Stand in
  `nightly-backups/_state.json`. Ändert sich der Bestand während des Laufs, wird abgebrochen und bis zu dreimal neu
  begonnen – nie eine falsche Sicherung gespeichert.
- **Büro-PC (Ordner 57):** `{"action":"list"}` und `{"action":"download","id":"JJJJ-MM-TT"}` mit Kopf
  `x-ftg-backup-token` (Schlüssel `app_settings.backup_download_token`, darf nur lesen/herunterladen).
  Das PowerShell-Programm `FTG-Sicherung-holen.ps1` im Ordner „57 Fahrschülerverwaltung\Backup-Programm“
  lädt neue Sicherungen als `FTG-Sicherung_JJJJ-MM-TT.zip` nach „57 Fahrschülerverwaltung\Backups“ und behält
  dort ebenfalls nur die zehn neuesten. Windows-Aufgabe „FTG Nachtsicherung holen“: täglich 05:30 Uhr, bei
  Anmeldung und nachgeholt, wenn der PC zur Zeit aus war.
- **Achtung Datenschutz:** Die ZIP ist nicht zusätzlich verschlüsselt und enthält Schülerdaten und Zugangstoken.
  Ablage nur im geschützten OneDrive-Ordner, nicht weitergeben.

Test: `node tests/nightly-backup.cjs`.
