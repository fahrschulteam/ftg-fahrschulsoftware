# Übungs-Zahlungseingänge am 23.10.2026 bereinigen

Ausdrücklicher Nutzerauftrag: alle angezeigten Zahlungseingänge waren Übungsdaten und sollen entfernt werden. Lesende Prüfung vorab: 159 positive Bankumsätze, alle offen, keine Rechnungszuordnung, kein verknüpfter Raten-Zahlungsnachweis und keine DATEV-Sperre; 134 negative Bankumsätze.

Migration 0066 betrifft ausschließlich die 159 bei der Prüfung ermittelten IDs. Vollständige Zeilen werden zuerst in `ftg_training_incoming_backup_20261023` gesichert. Entfernt werden ausschließlich weiterhin offene positive Bankeinträge ohne Rechnungs-/Raten-/DATEV-Verknüpfung, deren Änderungsstand und Betrag mit der Sicherung übereinstimmen. Neu hinzugekommene IDs werden nicht erfasst. Rechnungen, Ratenvereinbarungen, Barauszahlungen/-einzahlungen, Schülerdaten, Zahlungsausgänge, Importverlauf und vorhandene Zuordnungen werden nicht gelöscht oder neu berechnet.

Zusätzlich liegt eine lokale JSON-Sicherung vor der Bereinigung im Ausgabeordner; sie enthält den ursprünglichen Bankbestand mit Zuordnungsdaten. Die Sicherung wird nicht ins Quellrepository oder öffentlich als Site-Asset aufgenommen. Wiederherstellung ist aus der Datenbanktabelle möglich; das geprüfte SQL liegt ebenfalls nur im Ausgabeordner. Audit-Eintrag dokumentiert Auftrag, Sicherung und verbleibende Zielzeilen. Keine neue Löschoberfläche und kein automatisch wiederkehrender Bereinigungslauf.

Test: tests/training-bank-cleanup.cjs prüft die 159 IDs, vollständige Sicherung/Wiederherstellung, unveränderte 134 Ausgänge/Rechnungen, unveränderte neue Eingänge, begrenzte Wiederholung und Schutz später verknüpfter oder DATEV-gesperrter Einträge.
