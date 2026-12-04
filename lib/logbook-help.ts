export const logbookHelp = [
  { category: 'Fahrtenbuch', title: 'Fahrtenbuch aktivieren oder ausschalten', summary: 'Der Schalter gilt je Fahrlehrer, einschließlich aller Kilometerabfragen.', steps: [
    'Fahrlehrer-App → Einstellungen → Fahrtenbuch aktivieren. Anschließend „Voreinstellungen speichern“ drücken.',
    'Im Kalender, unter Termine und unter Tätigkeiten erscheinen „Mein Fahrtenbuch“ und die vier Kacheln. Zuerst Fahrzeug und Tag wählen.',
    'Ausgeschaltet erscheinen keine Kilometerfelder, Fahrtenbuchhinweise oder neuen Einträge. Bestehende Nachweise bleiben in der Verwaltung erhalten.',
    'Vor dem Ausschalten möglichst den laufenden Tag abschließen. Ein offener Tag bleibt sonst als Prüfhinweis in der Verwaltung stehen.',
  ] },
  { category: 'Fahrtenbuch', title: 'Einen vollständigen Fahrtag erfassen', summary: 'Vom ersten tatsächlichen Start bis zur letzten Fahrt des Tages.', steps: [
    'Vor der ersten Fahrt „Tagesbeginn“ wählen. Kilometerstand am Fahrzeug ablesen und den tatsächlichen Startort eintragen. Vorschläge immer prüfen.',
    'Anfahrten zum Schüler, Fahrten zum Unterricht, Tanken, Werkstatt und Rückfahrten unter „Weitere Fahrt“ erfassen: Fahrtart, Zweck, tatsächliche Zeiten, Kilometer und bei betrieblichen Fahrten Startort und Ziel.',
    'Bei einer Fahrstunde tatsächliche Zeiten prüfen und Start- und Endkilometer vor der Schülerunterschrift eingeben. Beim Bestätigen entsteht die Lehrfahrt automatisch. Dieselbe Strecke nicht nochmals unter „Weitere Fahrt“ erfassen.',
    'Private Fahrten und Fahrten zwischen Wohnung und erster Tätigkeitsstätte ausdrücklich auswählen. Eine Heimfahrt oder Pausenfahrt wird nicht automatisch als betrieblich eingestuft.',
    'Erst nach der letzten Fahrt, auch nach einer Heimfahrt, „Tagesabschluss“ wählen und tatsächlichen Endstand und Standort eintragen. Kilometerlücken und offene Pausen vorher klären.',
    'Alle Fahrten zeitnah erfassen. Bei einem Fahrzeugwechsel zuerst das bisherige Fahrzeug abschließen und anschließend den Tag für das andere Fahrzeug eröffnen. Beim Fahrerwechsel darf für das Fahrzeug kein anderer Tagesnachweis offen sein.',
  ] },
  { category: 'Fahrtenbuch', title: 'Längere Pausen richtig dokumentieren', summary: 'Stehenbleiben und Pausenfahrten unterscheiden.', steps: [
    'Zu Beginn „Pause beginnen“ wählen und tatsächlichen Kilometerstand und Standort bestätigen.',
    'Bleibt das Fahrzeug stehen, nach der Pause „Pause beenden“ mit demselben Kilometerstand auswählen. Es entsteht keine erfundene Fahrt.',
    'Bei einer Fahrt während der Pause jede tatsächliche Strecke über „Weitere Fahrt“ erfassen. Beispiel: 12 km hin und 12 km zurück sind zwei Fahrten mit der passenden Fahrtart.',
    'Beim Wiederbeginn den tatsächlichen Stand und Standort bestätigen. Hat sich der Stand verändert, müssen die gefahrenen Kilometer zugeordnet sein.',
    'Der einstellbare Pausenhinweis erinnert nur. Er zeichnet keine Pause oder Fahrt automatisch auf.',
  ] },
  { category: 'Fahrtenbuch', title: 'Kilometerlücken und Fehler klären', summary: 'Originaleinträge bleiben erhalten; Änderungen werden sichtbar protokolliert.', steps: [
    'Bei „km ohne Fahrtzuordnung“ die tatsächlich fehlende Fahrt ermitteln und als weitere Fahrt ergänzen. Die App errechnet keinen geschäftlichen Fahrtzweck aus einer Differenz.',
    'Eine falsch erfasste Fahrt aufklappen → „Begründeten Nachtrag erfassen“. Tatsächliche Angaben berichtigen und einen konkreten Korrekturgrund nennen.',
    'Der ursprüngliche Eintrag bleibt unverändert. Vorher, nachher, Fahrlehrer, Grund und Zeitpunkt stehen in der Änderungshistorie und im Export.',
    'Ein Nachtrag im Fahrtenbuch ändert keine unterschriebene Fahrstunde oder Rechnung. Fehler in einer Leistung separat mit der Verwaltung klären.',
    'Falsche Tagesbeginn- oder Kontrollpunktangaben lassen sich nicht still überschreiben. Das Büro informieren; der Tag bleibt zur Klärung markiert. Keinen passenden Kilometerstand erfinden.',
    'Erst nach der Erfolgsmeldung ist gespeichert. Bei einer Fehlermeldung bleibt das Formular geöffnet; die Angaben prüfen und erneut speichern. Ohne Verbindung erfolgt keine verbindliche Speicherung.',
  ] },
  { category: 'Fahrtenbuch', title: 'Fahrtenbuch in der Verwaltung prüfen und ausgeben', summary: 'Offene Tage, Prüfhinweise und nachvollziehbare Nachweise.', steps: [
    'Verwaltung → Einstellungen → Fuhrpark → Fahrtenbuch. Monat, Fahrzeug und Fahrlehrer auswählen.',
    'Die Kacheln „Offene Tagesabschlüsse“, „Tage mit Prüfhinweisen“ und „Kilometerkette vollständig“ filtern die Tagesnachweise. Ältere offene Tage werden ebenfalls angezeigt.',
    'Tagesnachweise und Fahrten aufklappen, Kilometerkette und Zwecke prüfen und Unklarheiten mit dem Fahrer klären.',
    '„Drucken / PDF“ öffnet den Nachweis mit Originalen, Kontrollpunkten und sämtlichen Korrekturen. Im Druckdialog als PDF speichern. „Prüfdaten exportieren“ liefert die strukturierten Daten für die gewählte Auswahl.',
    'Originaldaten und exportierte Nachweise nachvollziehbar aufbewahren. Die App erkennt ohne Fahrzeuganbindung keine vollständig verschwiegene Fahrt.',
    'Eine rechnerisch vollständige Kilometerkette ist keine Garantie für die Anerkennung durch das Finanzamt. Einordnung der ersten Tätigkeitsstätte, zeitnahe Erfassung, Aufbewahrung und Export vor Nutzung mit dem Steuerberater abstimmen.',
  ] },
];
