# Eine einzelne unbezahlte Rate verschieben

Unter Ratenverwaltung die Vereinbarung öffnen, in der Ratentabelle „Rate verschieben“ wählen. Neuer Monat (immer der 10., später als bisher, nicht vor heute), Bestätigungsdatum, Grund und Zustimmung sind erforderlich. Die Hilfe steht im Formular und in der allgemeinen Ratenhilfe unter Punkten 6 und 7.

Nur vollständig unbezahlte Raten aktiver oder pausierter Pläne sind änderbar. Teilzahlungen bleiben geschützt. Gesamtbetrag, Rate, Rechnungen, Zahlungsnachweise und andere Termine werden nicht geändert. Eine bestehende Pause bleibt bestehen. Gleicher neuer Termin wie eine andere Rate bedeutet zwei fällige Beträge; die Benutzeroberfläche weist darauf hin.

Zahlungen werden nach aktueller Fälligkeit und bei gleichen Terminen nach Ratennummer verteilt. Bereits zugeordnete Zahlungseingänge bleiben erhalten. Vollständig unbezahlte Raten nach hinten zu verschieben verändert keine bereits bezahlten Raten. Die Stichtagsansicht nutzt den aktuell vereinbarten Ratenplan, kein historisch eingefrorenes Vertragsabbild.

Eine additive Migration ergänzt Originaldatum und Revisionsnummer und eine unveränderliche Änderungshistorie. Der Speichervorgang prüft Revision, Datum, Planstand und tatsächlichen Zahlbetrag erneut innerhalb einer atomaren D1-Batch. Änderung, Historie, Prüfstand und Audit werden gemeinsam gespeichert oder gar nicht. Ein laufender Versand blockiert das Verschieben. Der Versand prüft die aktuelle Fälligkeit und Revision erneut. Neue Terminrevisionen haben getrennte Erinnerungskennungen, damit ein alter Versand die neue Frist nicht dauerhaft unterdrückt; alte Nachrichten werden weder gelöscht noch zurückgenommen. Keine Erinnerung beim Speichern; anschließend ist ein neuer Zahlungsabgleich erforderlich. Die 5-Tage-Regel zählt ab dem neuen Termin. Ein täglicher Hintergrundlauf wird hier nicht aktiviert.

Aktualisierte Ausdrucke sind gekennzeichnet und nennen das Originaldatum. Die gespeicherte Zustimmung ersetzt keinen erforderlichen unterschriebenen Nachtrag. Eine ausbleibende Rate beendet den Plan nicht automatisch.

Validierung: tests/installment-deferral.cjs prüft ungültige Eingaben, unveränderte Beträge und andere Termine, ursprüngliche Fälligkeit bei mehrfacher Änderung, unveränderliche Historie, Zahlungsreihenfolge, Teil-/Vollzahlungssperre, konkurrierende Zahlung, veraltete Revision, laufenden Versand, Rückrollen einer fehlgeschlagenen Batch, Planpause, Rechnungsanfangssaldo, neue Erinnerungsfristen und Dublettenschutz. Bankzuordnung und Druckstruktur werden zusätzlich mit vorhandenen Tests geprüft. Keine echten Vereinbarungen oder Nachrichten werden zum Test geändert/versandt.

DATEV Light & Freigaben wurde außerdem von Einstellungen/Übersicht unter Einstellungen/DATEV-Bereitschaft verschoben. Freigaben und Stammdatenwerte bleiben unverändert.
