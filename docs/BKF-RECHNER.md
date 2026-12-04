# BKF-Modul-Rechner in der Fahrlehrer-App

Stand: 10.10.2026. Telefonische Vorabauskunft, keine behördliche Anerkennungsentscheidung.

Der Rechner verwendet die fünf Module der DEGENER Runde 3 und unterscheidet bei den verkehrsartspezifischen Inhalten zwischen Güter- und Personenverkehr.

## Verifizierte Quellen

- [§ 5 BKrFQG](https://www.gesetze-im-internet.de/bkrfqg_2020/__5.html): Fünfjahresrhythmus, besondere Fristen, klassenübergreifende Geltung abgeschlossener Weiterbildung.
- [§ 4 BKrFQV](https://www.gesetze-im-internet.de/bkrfqv_2020/__4.html): 35 UE, selbstständige Ausbildungseinheiten ab 7 UE, Bereiche 1/2/3, eine Einheit Verkehrssicherheit; ADR und Tiertransport jeweils 7 UE, einmal je Zyklus, höchstens fünf Jahre seit Schulungsabschluss. Behördliche Anrechnung.
- [Anlage 1 BKrFQV](https://www.gesetze-im-internet.de/bkrfqv_2020/anlage_1.html): Unterkenntnisbereiche.
- [DEGENER Runde 3](https://www.degener.de/produkt-kategorie/berufskraftfahrer/weiterbildung/): Modul 1 „Risikobewusstsein und Verhalten“, Modul 2 „Rahmenbedingungen und Ereignisse“, Modul 3 „Gefahrensituationen, Stress und Unfälle“, Modul 4 „Firma – Fahrer – Fahrzeug“ sowie Modul 5G/5P „Recht und Dokumente“.
- DEGENER-Leseproben Runde 3 für Güter- und Personenverkehr: Zuordnung der Kenntnisbereiche 1.2 bis 3.8.
- [DEGENER Weiterbildung](https://www.degener.de/produkt-kategorie/berufskraftfahrer/weiterbildung/): UE mit 60 Minuten.

## Fachliche Abgrenzung

Eigene Module entsprechen Runde 3, jeweils 7 UE. Verkehrsartspezifische Unterbereiche werden für eigene Module getrennt geführt; Modul 5 wird als 5G beziehungsweise 5P bezeichnet. Externe Bescheinigungen sind keine vermeintlichen Modulnummern: Es werden die tatsächlich bescheinigten Unterbereiche und die abgeschlossene Einheit zur Verkehrssicherheit erfragt. Keine automatische Gleichsetzung von ADR/Tiertransport mit Kenntnisbereichen oder Verkehrssicherheit. Originalnachweise dürfen nicht doppelt oder in mehreren Zyklen erneut verwendet werden.

Eine abgeschlossene eigene Einheit mit 1.4/1.5/1.6 bzw. 3.1 zählt als Verkehrssicherheitsbezug; bei externen Einheiten erfolgt die ausdrückliche Abfrage des Nachweises. Die Auswahl des passenden Moduls ist eine Planungsentscheidung: alle Teilmengen noch nicht besuchter eigener Module werden verglichen. Zuerst müssen Umfang, drei Bereiche und Sicherheit erfüllt sein, dann wird die Anzahl der Buchungen minimiert, dann die zusätzliche inhaltliche Breite maximiert. Gleichwertige Kombinationen werden angezeigt. 35 UE allein erzeugen keine Fertigmeldung bei Inhaltslücken.

Ohne Beginn des aktuellen Zyklus gilt ausdrücklich nur eine vorläufige Rückschau von fünf Jahren bis zum Stichtag. Der Nutzer kann den tatsächlichen Beginn angeben, insbesondere bei Sonderfristen. Das Ablaufdatum des FQN wird nicht blind als Zyklusbeginn minus fünf Jahre interpretiert. Spezialschulungen werden nach ihrem Alter am Stichtag bewertet, auch wenn sie vor dem Beginn des Zyklus liegen; sie dürfen in diesem Zyklus nur einmal angerechnet werden. Zukünftige Schulungen zählen nicht als bereits abgeschlossen. Fehlende Abschlussdaten zählen für die schnelle Telefonplanung unter einem sichtbaren Vorbehalt. Unvollständige externe Angaben werden benannt; weniger als 7 oder mehr als 35 UE pro eingegebener Ausbildungseinheit blockieren die Ergebnisfreigabe.

## Integration und Prüfung

Eigenes Taschenrechnersymbol in der bestehenden Navigation und unveränderte Gerätezuordnung. Der Rechner lädt über einen schreibgeschützten mobilen Endpunkt alle nicht abgesagten Kurskalender-Termine der nächsten zwei Jahre. Die Zuordnung zu einem Modul erfolgt über Modulnummer oder Modultitel; alle Treffer werden chronologisch angezeigt. Gesprächszustand bleibt bei Navigation innerhalb der App im Arbeitsspeicher; Neuladen oder „Neues Gespräch“ leert ihn. CSS ist auf den Rechner begrenzt.

`node tests/bkf-calculator.cjs` prüft Berechnungen und Grenzfälle. Typprüfung und regulärer Produktionsbuild prüfen die Einbindung.
