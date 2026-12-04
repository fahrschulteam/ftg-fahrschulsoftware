# Gemeinsames kompaktes FTG-Arbeitslayout

Einheitliche Bildschirmregeln in app/compact-workspace.css: Arial, abgestimmte Überschriftgrößen, 12px Kartenradius, 10–14px Arbeitsabstände, 36px Desktop-Eingaben/Schaltflächen und größere Mobil-Bedienflächen. Keine Skalierung der gesamten App, keine Verkleinerung des Dokumentdrucks und keine ausgeblendeten Pflichtfelder. Dashboard, Schülerliste/-akte, Finanzen, Raten, Mahnwesen, Einstellungen und Auswertungen nutzen dieselbe Dichte.

Doppelte Finanz-Einleitung entfernt. Die Finanz-Kennzeichnung nennt den tatsächlichen Modus (Light bzw. Buchhaltungserweiterung) statt pauschal eine kontrollierte Übergabe zu behaupten. Hauptnavigation bekommt beschriftete Icon-Schaltflächen mit aktuellem Bereich. Such- und Filterwerte, Geschäftsregeln, Datensätze, API-Übertragung und finanzielle Berechnungen bleiben gleich.

Das Beispiel Forderungen/Guthaben erhält eine schmale Filterleiste: Standort, Mindestbetrag und Guthabenoption nebeneinander, kurze Hauptaktionen, zusätzliche Erläuterung hinter „Berechnung & Hinweise“. Das sichtbare Ergebnis erläutert weiterhin die einbezogenen offenen Leistungen und den Berechnungsumfang. Geänderte Filter sperren den Ausdruck unverändert bis zur erneuten Erstellung. Keine automatische Zahlung/Verrechnung beim Lesen.

ContextHelp ist das gemeinsame progressive Erklärungsmuster mit Tastaturbedienung. DATEV-Übergabeerklärung nutzt es ebenfalls; Freigabefolgen, Fehlermeldungen und Warnungen bleiben sichtbar. Drucksteuerung und Dokumentgeometrie sind von den ausschließlich @media screen-Regeln getrennt.

Vorhermessung im realen Browser bei 1280px: Filterkarte Forderungen/Guthaben 353.17px hoch, Beginn bei 113.28px. Vergleich nach Veröffentlichung und Sichtkontrolle der Hauptbereiche protokolliert im Ausgabeordner.
