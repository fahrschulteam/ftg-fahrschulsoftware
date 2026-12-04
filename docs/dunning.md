# FTG-Mahnwesen
Stand 22.10.2026. Bereich Abrechnung & DATEV → Zahlungen → Mahnwesen. Ratenverwaltung eigener Unterbereich.

- Schreibgeschützte Übersicht aus Rechnungen und tatsächlichen Zahlungszuordnungen; Teilzahlungen berücksichtigt, Originalrechnung unverändert.
- Dashboard führt mit Rechnungsschlüssel direkt zum Mahnvorgang. Ratenhinweise führen direkt zum bestehenden Plan. Alle überfälligen Rechnungen werden beobachtet; Raten, Stundung und strittige Forderungen getrennt kenntlich.
- Tagesaktueller manueller Bankabgleich mit Fingerabdruck der Rechnung und Zuordnungen. Neue Zahlungen/Änderungen sperren den alten Entwurf.
- Zahlungserinnerung, 1. Mahnung, letzte Zahlungsaufforderung als freiwilliger interner Ablauf; keine gesetzliche Drei-Mahnungen-Pflicht. Folge erst nach dokumentiertem Versand und abgelaufener Antwortfrist.
- Sieben Tage voreingestellte Antwortfrist ist eine App-Voreinstellung, keine Aussage über gesetzliche Angemessenheit im Einzelfall.
- Eindeutige Aufforderung zur Zahlung, Rechnung/Empfänger, ursprüngliche Fälligkeit, damaliger offener Betrag, Antwortfrist und Bankverbindung im gespeicherten Schreiben. Druck/PDF und E-Mail nutzen denselben gespeicherten Wortlaut.
- Kein automatischer Versand. E-Mail erst nach ausdrücklicher Freigabe des Empfängers und heutiger Zahlungsprüfung. Providerannahme ist kein Zugangsnachweis. Manueller Versand/Übergabe mit Datum und Nachweis dokumentierbar. Keine echte Nachricht im Implementierungstest.
- Atomarer Versand-Claim, parallele/offene Schreiben pro Rechnung gesperrt. Unsicherer Providerstatus bleibt zur manuellen Klärung gesperrt, kein automatischer Wiederholungsversand. Eine nach Prüfung beim Versanddienst nachweislich nicht versandte Nachricht kann mit Prüfnotiz verworfen und für einen neuen manuellen Entwurf freigegeben werden.
- Keine Gebühren oder Verzugszinsen berechnet (0 EUR). Kein automatischer gerichtlicher Schritt, keine Raten-Gesamtfälligstellung.
- Rechtlicher Rahmen: https://www.gesetze-im-internet.de/bgb/__286.html und https://www.gesetze-im-internet.de/bgb/__288.html, gelesen am 22.10.2026. Überfälligkeit nicht pauschal mit Verzug gleichgesetzt; Verbraucherhinweis bei 30-Tage-Regel nötig; 40-EUR-Pauschale nicht gegenüber Verbrauchern.
- Automatischer DATEV-Zahlungsabgleich weiterhin nicht vorhanden. Die App kann Fälligkeit, Vertragsgrundlage, Einwendungen und Zugang nicht eigenständig rechtlich feststellen. Diese Punkte bleiben sachlich im Einzelfall zu prüfen.
- Additive Tabellen dunning_cases, dunning_letters und offener-Entwurf-Index, Migrationen 0062/0063. Keine Änderung an Rechnungen, Leistungspositionen oder Zahlungszuordnungen. Gespeicherte Schreiben bleiben unveränderliche Momentaufnahmen; späterer Versandstatus/Prüfvermerk separat.

Prüfungen: tests/dunning-control.cjs (isoliertes SQLite, Versand simuliert), tests/dunning-worker.cjs (gebauter Worker, Zugriff und Same-Origin, Dashboard, Drucksperre nach Zahlung), vorhandene Raten- und Suchauswahltests. Keine Aussage einer vollständigen juristischen Abnahme.
