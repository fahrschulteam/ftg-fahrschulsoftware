CREATE TABLE `diagram_materials` (
	`key` text PRIMARY KEY NOT NULL,
	`info` text DEFAULT '' NOT NULL,
	`images` text DEFAULT '[]' NOT NULL,
	`locations` text DEFAULT '[]' NOT NULL,
	`videos` text DEFAULT '[]' NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text DEFAULT '' NOT NULL,
	`actor` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `diagram_positions` (
	`id` text PRIMARY KEY NOT NULL,
	`profile` text NOT NULL,
	`section_id` text NOT NULL,
	`label` text NOT NULL,
	`archived` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `diagram_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`profile` text NOT NULL,
	`language` text NOT NULL,
	`day` text NOT NULL,
	`text` text NOT NULL,
	`html` text NOT NULL,
	`email` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE no action
);

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('assistenz.0','*Bedienung des Tempomaten*
 
*Aktivieren:*
 Drücken Sie die Set-Taste oder ziehen Sie den Bedienhebel am linken Lenkradhebel kurz in Richtung Fahrer, um die aktuelle Geschwindigkeit zu halten.

*Geschwindigkeit anpassen:* 
Drücken Sie den Hebel leicht nach oben (schneller) oder unten (langsamer) für kleine Schritte, oder drücken Sie fester für größere Schritte.

*Abstand regeln:*
Nutzen Sie den Distanzschalter am Hebel, um den Abstand zum Vordermann in mehreren Stufen einzustellen (gilt für den adaptiven Abstandsregeltempomaten).

*Deaktivieren:*
Drücken Sie den Hebel kurz nach vorne oder treten Sie auf die Bremse.','["/adk-images/d85c40256ee62ee00320ed41.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('assistenz.2','*Abstandsregelung*

*Aktivieren:*
Drücken Sie die SET-Taste am Bedienhebel links unter dem Lenkrad, um die aktuelle Geschwindigkeit und den Abstand zu übernehmen.

*Abstand einstellen:*
Nutzen Sie den Distanzschalter am selben Hebel, um den Abstand in mehreren Stufen zu verändern. Die gewählte Stufe sehen Sie im Kombiinstrument.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bab.1','nfädelungsstreifen auf Autobahn oder Kraftfahrstraße

Nutze den Einfädelungsstreifen, um Geschwindigkeit aufzubauen und dich dem fließenden Verkehr anzupassen. Beobachte frühzeitig den Verkehr auf der durchgehenden Fahrbahn und suche dir eine geeignete Lücke.

Wichtig bei einer Fahrzeugkolonne: Du musst nicht die komplette Kolonne vorbeilassen. Konzentriere dich auf ein Fahrzeug und triff eine klare Entscheidung:

„Fahre ich vor diesem Fahrzeug hinein oder ordne ich mich hinter diesem Fahrzeug ein?“

Passe danach deine Geschwindigkeit entsprechend an. Blinker links setzen, Spiegel beobachten, Schulterblick nach links und bei ausreichendem Abstand sicher einfädeln.

Merksatz:
Nicht die ganze Kolonne beobachten → ein Fahrzeug auswählen → Entscheidung treffen: davor oder dahinter → Geschwindigkeit anpassen → sicher einfädeln.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bab.2','Abfahren von der Autobahn

Sobald du auf dem Ausfädelungsstreifen bist, nimmst du das Gas weg und beginnst, deine Geschwindigkeit gleichmäßig und rechtzeitig zu reduzieren.

Achte dabei auch bewusst auf den Tacho. Vor der enger werdenden Kurve solltest du bereits unter 50 km/h sein und den 3. Gang eingelegt haben.

Wichtig: Die Kupplung ist anschließend wieder vollständig oben. Fahre nicht mit getretener Kupplung in die Kurve. So bleibt das Fahrzeug stabil und du kannst dich vollständig auf den Kurvenverlauf konzentrieren.

Merksatz:
Ausfädeln → Geschwindigkeit reduzieren → Tachokontrolle → unter 50 km/h → 3. Gang → Kupplung oben → ruhig durch die Kurve.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bab.3','Verhalten auf Rastanlagen

Auf Rastanlagen langsam und bremsbereit fahren. Achte besonders auf Fußgänger, ausparkende Pkw und rangierende Lkw.

Bei der Vorfahrt auf Verkehrszeichen achten. Ohne besondere Regelung gilt grundsätzlich rechts vor links.

Merke: Langsam fahren, gut beobachten und jederzeit mit unerwarteten Situationen rechnen','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bab.4','Die Autobahnausfahrt eignet sich sehr gut zum Umkehren. Verlasse die Autobahn zunächst ganz normal.

Während du abfährst, frage dich: „Auf welcher Seite verläuft die Autobahn jetzt neben mir?“

* Autobahn rechts von dir → am Ende der Ausfahrt rechts abbiegen.
* Autobahn links von dir → am Ende der Ausfahrt links abbiegen.

So gelangst du zur passenden Auffahrt und kannst anschließend in entgegengesetzter Richtung wieder auf die Autobahn fahren.

Merksatz:
👉 Wo liegt die Autobahn? Rechts = rechts abbiegen. Links = links abbiegen','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bab.5','*Umkehren am Autobahnkreuz*

Auch ein Autobahnkreuz eignet sich gut zum Umkehren. Verlasse deine Autobahn zunächst ganz normal.

Im Gegensatz zu einer normalen Ausfahrt teilt sich die Abfahrt am Kreuz. Nimm den zweiten Ausfädelungsstreifen und folge dem Kurvenverlauf.

Du wirst nun in Richtung der kreuzenden Autobahn geführt. Sobald du dort nach links auf die neue Autobahn wechseln könntest, bleibst du zunächst auf deinem Fahrstreifen. Wechselst du jetzt nach links, würdest du auf der anderen Autobahn weiterfahren.

Stattdessen folgst du deinem Fahrstreifen weiter durch die nächste Verbindungsschleife. Bei der nächsten Möglichkeit wechselst du nach links und gelangst dadurch wieder auf deine ursprüngliche Autobahn, jetzt in entgegengesetzter Fahrtrichtung.

Merke:
Zweite Abfahrt nehmen → erster Wechsel nach links: NEIN → Fahrstreifen weiter folgen → zweite Möglichkeit: nach links wechseln → ursprüngliche Autobahn zurück.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bab.6','Tipp: Geschwindigkeit nachfolgender Fahrzeuge einschätzen

Schau mehrmals kurz in den Rückspiegel und beobachte, wie sich der Abstand verändert:

* Fahrzeug wird schnell größer: Es ist deutlich schneller als du.
* Abstand bleibt etwa gleich: Ihr fahrt ungefähr gleich schnell.
* Fahrzeug wird kleiner: Du bist schneller.

Merke: Nicht nur einmal schauen. Zwei kurze Blicke mit etwas Abstand zeigen dir, ob sich ein Fahrzeug schnell nähert.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bab.7','Abstand auf der Autobahn

Halte mindestens den halben Tachowert in Metern Abstand.

Beispiel: 130 km/h → mindestens 65 Meter Abstand.

Als Orientierung dienen die Leitpfosten am Fahrbahnrand. Sie stehen in der Regel 50 Meter auseinander.

Merke: Bei schlechtem Wetter oder schlechter Sicht → Abstand deutlich vergrößern!','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bab.8','Spiegelbenutzung auf der Autobahn

Auf der Autobahn ist der regelmäßige Blick in die Spiegel besonders wichtig, weil sich Fahrzeuge mit hohen Geschwindigkeitsunterschieden nähern können.

Schau deshalb häufig kurz in Innen- und Außenspiegel, auch wenn du gerade keinen Fahrstreifen wechseln möchtest. So weißt du jederzeit, was hinter und neben dir passiert.

Besonders wichtig: Vor jedem Überholen, Fahrstreifenwechsel und Wiedereinscheren mehrfach beobachten.

Merke: Wer regelmäßig in die Spiegel schaut, wird von schnelleren Fahrzeugen nicht überrascht','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('besondere.0','In der Tankanzeige ist eine Zapfsäule abgebildet und daneben ein Pfeil, der dir sagt, auf welcher Seite der Tankdeckel ist. Am Tankdeckel selber sieht man die Kraftstoffart die getankt werden muss.','["/adk-images/1c63e5b013ebac1d0cbc8b78.jpg", "/adk-images/216e43e9b0b12c9b71579934.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bruecken.0','','["/adk-images/5108b7abc5760d925e315ebd.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bruecken.1','Wenn du oben auf der Südbrücke die Anweisung bekommst, an der zweiten Ampel rechts abzubiegen, musst du im weiteren Verlauf den Fahrstreifen nach rechts wechseln.

*Tipp:*
Wechselst du bereits vor der ersten Ampel einmal den Fahrstreifen nach rechts, gelangst du nach der Ampel automatisch in den passenden Fahrstreifen. So kannst du dich frühzeitig auf das spätere Rechtsabbiegen vorbereiten.','["/adk-images/eb597b9a532e070d7c293077.jpg", "/adk-images/c9c0bee97cd155c41b909810.jpg", "/adk-images/38871890951d96fbb0fa602a.jpg", "/adk-images/48f3e54471976f09a7839ca3.jpg", "/adk-images/ced8f536e6d6864cb5beebd9.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bruecken.2','*Bild 1:*
Bevor du den ersten Radweg überquerst, musst du diesen zu beiden Seiten sorgfältig absichern. Achte besonders auf Radfahrer, die sich von links oder rechts nähern.

*Bild 2:*
Nachdem du den ersten Radweg überquert hast, musst du sofort nach links beobachten. Jetzt ist entscheidend, ob sich im Kreisverkehr ein Fahrzeug nähert, das an deiner Einfahrt vorbeifahren möchte.

Sobald du dich zum Losfahren entschieden hast, richtet sich deine Aufmerksamkeit sofort auf den zweiten Radweg. Sichere ihn sorgfältig ab, bevor du ihn überquerst.','["/adk-images/09a4bd80de8fbcedf5934359.jpg", "/adk-images/62c254994fb5c4c73909c8e3.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bruecken.3','Auf dem gelben Vorwegweiser kannst du erkennen, dass im weiteren Verlauf aus einem Fahrstreifen zwei Fahrstreifen werden.

Entscheide dich bereits an dieser Stelle, welchen der beiden Fahrstreifen du nutzen möchtest, und ordne dich anschließend rechtzeitig entsprechend ein.','["/adk-images/6a35ef158b6e737b9c3e421a.jpg"]','[{"url": "https://maps.app.goo.gl/mCnPxSyffHwPLFMo7", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bruecken.4','Voraus siehst du, dass es zwei Linksabbiegestreifen gibt. Entscheide dich rechtzeitig, ob du den linken oder den rechten Fahrstreifen benutzen möchtest.

Hast du dich für den linken Linksabbiegestreifen entschieden, musst du beim Abbiegen den engen Bogen fahren.

Hast du dich für den rechten Linksabbiegestreifen entschieden, fährst du entsprechend den größeren Bogen.

Wichtig: Bleibe während des gesamten Abbiegevorgangs in deinem gewählten Fahrstreifen.','["/adk-images/af1c239d5f84aa03e1a949b9.jpg"]','[{"url": "https://maps.app.goo.gl/GF3fD4FURMXYijgbA", "name": ""}, {"url": "https://maps.app.goo.gl/TM4z2xy95Yi3pY7t6", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bruecken.6','*Annäherung*

Bleibe bis zuletzt möglichst weit rechts am Bordstein. Fahre die letzten ca. 5 Meter mit Schrittgeschwindigkeit und beobachte aufmerksam, ob dir Gegenverkehr entgegenkommt.

*Tipp:*
Nutze den Stillstand oder die langsame Annäherung, um rechts an der Brücke vorbeizuschauen. So kannst du möglichst früh erkennen, ob sich Gegenverkehr nähert.','["/adk-images/8cf1b697694a870ec59738e6.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bruecken.7','*Annäherung an die Brücke:*
Fahre möglichst weit rechts und mit Schrittgeschwindigkeit. Prüfe, ob die Brücke frei ist. Kommt dir ein Auto oder Fahrrad entgegen, halte vor der Brücke an und lass die Einmündung frei.','["/adk-images/3b3a72c60441f0240d449eee.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('bruecken.8','','["/adk-images/d27e25f756ee8ed7eca5a2ed.jpg", "/adk-images/d6ae2fcaf26f36a5e241b7b7.jpg", "/adk-images/f69e6a7cb87875c2c35054ed.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('dreissig.15','Ab dem Schild ist mit 30 km/h zu fahren. Die 400 m Länge ist ein Trugschluss. Danach kommt ein weiteres 30 Schild.','["/adk-images/77b590c6abf7391d5d17043a.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('dreissig.16','Diese rechts vor links Situation übersieht man gerne, dar direkt vor dieser Straße oftmals ein Fahrzeug parkt und sie sich in einer Kurve befindet. Die Engstelle zieht den Blick ebenfalls nach vorn, statt nach rechts abzusichern.','["/adk-images/108036816f15b8d55b923f57.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('dreissig.17','','["/adk-images/648751f3adf90768d0d7c249.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('dreissig.18','Hier musst du aufpassen. Das Schild abknickende Vorfahrtstraße ist schlecht zu sehen. Nach dem abbiegen wird die Vorfahrtstraße aufgehoben und die darauf folgende Kreuzung ist rechts vor links geregelt.','["/adk-images/4db83d81f4f5095c2be40f6d.jpg", "/adk-images/6928d18c2a6b424851837cdb.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('dreissig.3','','["/adk-images/dbcd1c40bf8298108f7043e3.jpg", "/adk-images/69617d8776b1fcd111c291d0.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('dreissig.5','In dieser 30 Zone haben wir auf der Straße „Am Telgenkamp“ Vorfahrt.','["/adk-images/232a57758727ee45b3e6014d.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('dreissig.8','Diese Straße wird auch gerne übersehen, da oftmals parkender Autos davor stehen.','["/adk-images/afafc8c8acebbb6dcee55573.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('dreissig.9','Die kleine Straße von rechts hat gegenüber der breiten Straße, auf der du dich befindest, Vorfahrt.','["/adk-images/66a9027feffba6a4944dd3aa.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('einbahn.0','','[]','[{"name": "", "url": "https://maps.app.goo.gl/XfyuSikUqX87S9CA7"}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('einbahn.1','Bild 1: hier siehst du am rechten und linken Verkehrszeichen das du in eine Einbahnstraße  fährst. Das rechte Verkehrszeichen signalisiert auch, dass dir Radfahrer entgegenkommen können. Solltest du in der Einbahnstraße links abbiegen, müsstest du links von dir so viel Platz lassen als eine Radfahrer an dir vorbeifahren kann.
Bild 2: hier siehst du per dreieckigen Verkehrszeichen, dass die Einbahnstraße aufgehoben ist. Solltest du die zweite Straße links abbiegen, musst du dich ganz rechts einordnen, damit der potenzielle Gegenverkehr fahren kann.','["/adk-images/12071849139eb891f5084da5.jpg", "/adk-images/fd6e05670fbdd36f82a495c2.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('einbahn.2','Bild 1: hier siehst du das so in die Einbahnstraße rein fährst.
Bild 2: das dreieckige Verkehrszeichen hebt die Einbahnstraße auf. Ab jetzt musst du wieder mit Gegenverkehr rechnen.','["/adk-images/65d547a575209b91869b9669.jpg", "/adk-images/1c097b09be3379187766c7cf.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('einbahn.3','','["/adk-images/5e636b26e1f4faf51e0278d2.jpg", "/adk-images/3261b340312990c6742d0504.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('einbahn.4','*Bild 1:*
Folge der Einbahnstraße nach links.

*Bild 2:*
Ordne dich zum Linksabbiegen ganz links ein, da du dich in einer Einbahnstraße befindest.

⚠️ Wichtig: Achte beim Einordnen besonders auf den Radweg, der vor dir herläuft. Kontrolliere sorgfältig, ob sich ein Radfahrer nähert.','["/adk-images/1984e19470688d16f113d31d.jpg", "/adk-images/68e38d7cfaee6a2c1ccf5a41.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('einbahn.6','Wir sind zwei Dinge wichtig. Es geht auf diesem Parkplatz natürlich um einzupacken. Dann wird gerne gesagt, dass du den Parkplatz verlassen sollst. Denk dran, es ist eine Einbahnstraße (Bild 1). Dann geht es in der Regel Richtung Ampel. Sollte diese rot sein, müsste in der deutlich vorgezogenen Haltelinie anhalten, die nur schwach auf dem Pflaster zu erkennen ist. Das Verkehrszeichen oben rechts im Bild sagt bei Rot hier halten (Bild 2).','["/adk-images/66bfb1bdeabb91e3a2c0b64d.jpg", "/adk-images/b85c2408fc5410450c063a9b.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.0','*Turnschuhe* sind am besten. Flache weiche Sohle.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.1','*So stellen Sie Ihren Sitz richtig ein:*
Die Rückenlehne sollte fast senkrecht zur Sitzfläche stehen.
Ihre Beine sind bei voll durchgetretenem Pedal noch leicht angewinkelt.
Bei normaler Fahrt passt zwischen Oberschenkel und Sitzfläche eine flache Hand.
Strecken Sie Ihre Arme aus. Ihre Handgelenke sollten Sie jetzt auf dem Lenkrad ablegen können, ohne dass Ihre Schulterblätter den Kontakt zur Rückenlehne verlieren.
Bei vielen Autos kann auch die Position des Lenkrads eingestellt werden. Nehmen Sie sich auch dafür Zeit.

Denken Sie an Ihren Kopf
So stellen Sie Ihre Kopfstütze richtig ein:
Die Oberkante der Kopfstütze sollte auf Scheitelhöhe eingestellt werden.
Der Abstand zwischen Hinterkopf und Kopfstütze sollte maximal 4 cm betragen. Stellen Sie dazu die Sitzlehne nahezu senkrecht und kippen Sie die Kopfstütze entsprechend nach vorne. Probe: Ihre flache Hand passt gerade zwischen Hinterkopf und Kopfstütze.
','["/adk-images/9b9a41148dfd2bccb2737e08.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.10','Die Schalter für die *elektrischen Fensterheber* befinden sich normalerweise in der Fahrertür. Von dort kann der Fahrer in der Regel alle vier Seitenscheiben bedienen.
*Fenster öffnen:*
Den jeweiligen Schalter nach unten drücken. Das Fenster fährt nach unten.
*Fenster schließen:*
Den jeweiligen Schalter nach oben ziehen. Das Fenster fährt nach oben.
Bei vielen Audi- und VW-Modellen gibt es zwei Stufen. Drückst oder ziehst du den Schalter nur leicht, bewegt sich das Fenster nur so lange, wie du den Schalter hältst. Drückst oder ziehst du stärker über den Druckpunkt hinaus, fährt das Fenster automatisch vollständig auf oder zu.
Bei vier Schaltern gilt grundsätzlich:
ein Schalter für das Fahrerfenster
ein Schalter für das Beifahrerfenster
zwei Schalter für die hinteren Fenster
Zusätzlich gibt es häufig eine Sperrtaste für die hinteren Fensterheber. Damit kann der Fahrer verhindern, dass die hinteren Mitfahrer ihre Fenster selbst bedienen.
Wichtig: Beim Schließen immer darauf achten, dass keine Hände, Finger oder Gegenstände eingeklemmt werden.
*Merksatz:*
*Drücken = Fenster auf. Ziehen = Fenster zu.*','["/adk-images/3b41a4e23695754717b518ef.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.11','*Die elektronische Feststellbremse*

Die elektronische Feststellbremse ersetzt die klassische Handbremse. Statt eines Handbremshebels gibt es einen kleinen Schalter mit dem (P)-Symbol.

_Feststellbremse anziehen:_
Den Schalter nach oben ziehen. Im Display erscheint die rote Kontrollleuchte mit dem (P). Das Fahrzeug ist jetzt gegen Wegrollen gesichert.

_Feststellbremse lösen:_
Bei vielen Fahrzeugen trittst du auf die Bremse und drückst den Schalter nach unten. Die rote Kontrollleuchte erlischt.

_Beim Anfahren_

Bei modernen Fahrzeugen musst du die Feststellbremse meistens nicht selbst lösen. Wenn du angeschnallt bist, einen Gang eingelegt hast und anfährst, löst sie sich automatisch.

Beim Schaltwagen bedeutet das:

Kupplung langsam bis zum Schleifpunkt kommen lassen.
Am Schleifpunkt kurz verharren.
Mit dem rechten Fuß etwas Gas geben.
Die Kupplung langsam weiter kommen lassen.
Die elektronische Feststellbremse löst sich automatisch und das Fahrzeug fährt an.

Das ist besonders an einer Steigung hilfreich, weil das Fahrzeug zunächst festgehalten wird und beim Anfahren nicht so leicht zurückrollen kann.

Merksatz für Fahrschüler:
Feststellbremse hält das Auto fest. Beim richtigen Anfahren löst sie sich normalerweise von selbst.

Wichtig ist nur: Je nach Fahrzeug können sich Bedienung und Automatik etwas unterscheiden. Deshalb immer auch auf die Kontrollleuchten im Fahrzeug achten.','["/adk-images/88a13ea993af1d4d31ff528e.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.12','Beginn deinen Fuß ganz langsam von der Kupplung zu nehmen (lass die Hacke am Boden (s. Bild)). Nimm deinen Fuß so lange von der Kupplung bis die Drehzahl des Motors beginnt abzunehmen und sich das Auto langsam vorwärts bewegt. Dies ist auch als der „Schleifpunkt/Druckpunkt” bekannt.
Sobald du den Schleifpunkt gefunden hast, ist es an der Zeit, das Gaspedal langsam und gefühlvoll zu drücken.
Wenn dein rechter Fuß beginnt, das Gaspedal zu drücken, solltest du mit dem linken Fuß die Kupplung weiterhin langsam loslösen. Dies sollte in einer synchronen Bewegung erfolgen.
_Tipp:_
Ferse bleibt am Boden.
Kupplung langsam kommen lassen und unter dem Vorderfuß entlanggleiten lassen.
So wird der Schleifpunkt fein und kontrolliert dosiert.','["/adk-images/704da14b60bc282d092ee1d6.jpg", "/adk-images/0a0a7a0a164d02acd0a31929.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.13','Die *Zielbremsübung* trainiert, das Fahrzeug genau an einem vorgegebenen Punkt sauber und gefühlvoll zum Stehen zu bringen – nicht mit maximaler Kraft (das ist die Gefahrbremsung), sondern kontrolliert und dosiert. Du lernst dabei, Geschwindigkeit und Entfernung richtig einzuschätzen und den Bremsdruck so zu dosieren, dass das Auto weich und punktgenau hält – genau das brauchst du im Alltag an jeder Ampel, Haltelinie und jedem Stoppschild.

*So läuft die Übung ab:*

Ziel früh in den Blick nehmen. Du fährst mit der vorgegebenen Geschwindigkeit (z. B. rund 30 km/h) auf den Zielpunkt zu, beide Hände am Lenkrad, Blick weit voraus auf die Stelle, an der du halten sollst.
Gas weg. Nimm den rechten Fuß vom Gas und setze ihn ruhig auf das Bremspedal.
Gleichmäßig bremsen. Baue den Bremsdruck ruhig und dosiert auf – nicht ruckartig. Über den Druck steuerst du, wo das Auto zum Stehen kommt.
Kupplung erst kurz vor dem Stillstand treten. So stirbt der Motor nicht ab. Zu früh auskuppeln nimmt dir die Kontrolle über die Bremswirkung des Motors.
Punktgenau und weich anhalten. Das Fahrzeug soll sanft genau am Ziel ausrollen – kein Nachrucken, kein Überfahren.
Sichern. Fahrzeug mit der Bremse halten bzw. Feststellbremse anziehen.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.2','1. Innenspiegel einstellen
2. linken Außenspiegel einstellen
3. rechten Außenspiegel einstellen
4. Kontrolle aus der normalen Sitzposition','["/adk-images/f9e38ebb155dfa5dfb0d7a56.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.3','Ist der gefährlichste Bereich! Alles was wir in den Spiegel sehen ist in der Regel hinter uns und in Entfernung. Die Toten Winkel sind direkt neben uns, lenken ohne vorher zu schauen kann daher fatale Folgen haben.','["/adk-images/da2d6e7f54be8c5c06416672.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.4','','["/adk-images/964eeb0b2aaad6b255122c7c.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.5','*9/3-Haltung*
Die richtige Lenkradhaltung ist entscheidend für die Sicherheit im Auto. Die 9/3-Haltung wird empfohlen, wobei die linke Hand auf der 9-Uhr-Position und die rechte auf der 3-Uhr-Position am Lenkrad positioniert ist. Diese Haltung ermöglicht eine bessere Kontrolle und Reaktionsfähigkeit, insbesondere bei plötzlichen Fahränderungen. Die Arme sollten dabei leicht angewinkelt und nicht durchgestreckt sein, um Verletzungen durch den aufgehenden Fahrerairbag zu vermeiden','["/adk-images/faba0a1e0b91bb1a54677938.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.6','*Fußstellungen beim Schalt-Pkw*

_Linker Fuß:_
Der linke Fuß ist nur für die Kupplung zuständig. Beim Kuppeln wird das Kupplungspedal mit dem Vorderfuß bedient. Die Ferse bleibt möglichst am Boden, damit die Kupplung fein und kontrolliert bewegt werden kann.

Wenn die Kupplung nicht gebraucht wird, steht der linke Fuß links neben dem Kupplungspedal auf der Fußablage. So wird verhindert, dass die Kupplung unbewusst leicht mitgetreten wird.

_Rechter Fuß:_
Der rechte Fuß bedient Bremse und Gaspedal. Die Ferse bleibt möglichst am Boden und dient als Drehpunkt. Der Vorderfuß wechselt je nach Situation zwischen Bremse und Gas.

Zum Bremsen steht der Fuß auf dem Bremspedal. Zum Gasgeben wird der Fuß über die Ferse nach rechts zum Gaspedal gedreht. So bleibt die Bewegung kurz, schnell und kontrolliert.

_Beim Anfahren_

Der linke Fuß bedient die Kupplung. Der rechte Fuß steht zunächst vor dem Gaspedal. Die Kupplung wird langsam bis zum Schleifpunkt kommen gelassen und dort kurz gehalten. Danach gibt der rechte Fuß etwas Gas und die Kupplung wird langsam weiter kommen gelassen.

_Während der Fahrt_

Wenn nicht geschaltet wird, steht der linke Fuß auf der Fußablage. Der rechte Fuß bedient je nach Fahrsituation Gas oder Bremse.

*Merksatz:*
Links = Kupplung. Rechts = Bremse und Gas. Die Ferse gibt Halt und Kontrolle.','["/adk-images/4bf5dafd5b5df8accb409051.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.7','*Kupplung*

Die Kupplung verbindet den Motor mit dem Getriebe. Du brauchst sie nur dann, wenn es notwendig ist:

+ beim Anfahren
+ beim Schalten
+ kurz vor dem Stillstand
+ beim Rangieren
+beim Starten des Motors, je nach Fahrzeug

_Wichtig:_ Wenn die Kupplung nicht gebraucht wird, nimmst du den Fuß vom Kupplungspedal und stellst ihn auf die Fußablage. So wird die Kupplung geschont.

*Bremse*

Mit der Bremse verringerst du die Geschwindigkeit oder bringst das Fahrzeug zum Stillstand.

Im normalen Fahrbetrieb ist *degressives Bremsen* erwünscht. Das bedeutet: Du bremst zuerst etwas kräftiger und nimmst den Bremsdruck zum Ende hin wieder zurück. So wird das Fahrzeug früh langsamer und kommt anschließend ruhig und komfortabel zum Stillstand.

*Progressives Bremsen* bedeutet: Du beginnst mit wenig Bremsdruck und erhöhst ihn immer weiter. Das kann nötig sein, wenn eine Situation plötzlich mehr Bremswirkung verlangt. Im normalen Fahrbetrieb solltest du aber möglichst früh und vorausschauend bremsen, damit du zum Ende hin den Bremsdruck wieder reduzieren kannst.

*Merksatz:*
Früh bremsen, Geschwindigkeit abbauen, zum Ende hin sanfter werden.

*Gas*

Mit dem Gaspedal bestimmst du, wie viel Leistung der Motor abgeben soll.

Je stärker du Gas gibst und je höher die Drehzahl ist, desto höher ist normalerweise der Kraftstoffverbrauch. Deshalb solltest du gleichmäßig beschleunigen, früh hochschalten und unnötig hohe Drehzahlen vermeiden.

Vorausschauendes Fahren spart ebenfalls Kraftstoff. Wenn du zum Beispiel früh erkennst, dass du langsamer werden musst, kannst du rechtzeitig vom Gas gehen.

*Schubabschaltung*

Wenn ein Gang eingelegt ist und du den Fuß vollständig vom Gaspedal nimmst, wird bei vielen modernen Fahrzeugen die Kraftstoffzufuhr unterbrochen. Das nennt man Schubabschaltung.

Der Motor bremst das Fahrzeug dabei mit ab und es wird in dieser Phase kein oder praktisch kein Kraftstoff eingespritzt.

_Deshalb gilt:_ *Gang eingelegt lassen, Gas wegnehmen und die Motorbremswirkung nutzen. Die Kupplung erst dann treten, wenn sie wirklich benötigt wird.*

_Kurz gesagt:_ *Kupplung nur benutzen, wenn nötig. Bremse früh und möglichst degressiv dosieren. Gas gleichmäßig und sparsam einsetzen.*','["/adk-images/79774ea71e8314be4c0c6a3e.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.8','Wenn die Kupplung nicht benötigt wird, steht der linke Fuß auf der Fußablage links neben dem Kupplungspedal. So wird die Kupplung nicht unbeabsichtigt betätigt und unnötiger Verschleiß vermieden.','["/adk-images/e084c145d6ffe5ce6f5aa366.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('erste.9','*Bedienung des Schalthebels beim Schalt-Pkw*

Der Schalthebel wird mit der rechten Hand bedient. Die linke Hand bleibt dabei am Lenkrad.

Bevor du schaltest, trittst du die Kupplung vollständig durch. Danach führst du den Schalthebel ruhig in den gewünschten Gang. Anschließend lässt du die Kupplung wieder kontrolliert kommen.

Die meisten Schaltwagen haben ein sogenanntes H-Schaltschema. Die genaue Anordnung der Gänge ist oben auf dem Schalthebel abgebildet.

Wichtig ist: Den Schalthebel nicht mit Kraft in einen Gang drücken. Er sollte sich leicht und geführt bewegen lassen.

Beim Wechseln zwischen den Gassen hilft es, den Schalthebel zunächst in die Leerlaufstellung zurückzuführen. Dort wird er durch Federn normalerweise automatisch in Richtung der mittleren Schaltgasse geführt. Von dort aus lässt sich der nächste Gang leichter finden.

Beispiel bei einem typischen 6-Gang-Getriebe:

1 Gang: links vorne
2 Gang: links hinten
3 Gang: Mitte vorne
4 Gang: Mitte hinten
5 Gang: rechts vorne
6 Gang: rechts hinten
Rückwärtsgang: je nach Fahrzeug unterschiedlich

Beim Schalten solltest du den Schalthebel nur so lange anfassen, wie du ihn wirklich brauchst. Danach kommt die rechte Hand wieder ans Lenkrad.

*Wichtig für Anfänger*

Nicht ständig auf den Schalthebel schauen. Versuche, die Gänge mit der Zeit zu fühlen. Der Blick gehört möglichst auf die Straße.

Beim Hochschalten gehst du meistens in den nächsthöheren Gang. Beim Herunterschalten wählst du einen Gang, der zur aktuellen Geschwindigkeit passt.

*Merksatz*

*Kupplung ganz treten – Gang ruhig einlegen – Kupplung kontrolliert kommen lassen – Hand zurück ans Lenkrad.*','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('fahrtechnisch.1','','[]','[]','[{"url": "https://www.youtube.com/watch?v=9aJU9KjKJzc", "name": ""}]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('fahrtechnisch.2','','[]','[]','[{"url": "https://www.youtube.com/watch?v=znygePYsPF4", "name": ""}]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('fahrtechnisch.3','','[]','[]','[{"url": "https://www.youtube.com/watch?v=cnyLfi9RubY", "name": ""}]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('fahrtechnisch.4','https://www.youtube.com/watch?v=7632RFh52TI&t=10s','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('fahrtechnisch.6','','[]','[]','[{"url": "https://www.youtube.com/watch?v=qbS_RRDAuFk&t=5s", "name": ""}]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('grundfahr.1','','[]','[]','[{"url": "https://www.youtube.com/watch?v=3YgMteuea_w", "name": ""}]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('grundfahr.2','','[]','[]','[{"url": "https://www.youtube.com/watch?v=Ugwj1ADA73E", "name": ""}]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('grundfahr.3','','[]','[]','[{"url": "https://www.youtube.com/watch?v=AGaqb-9kzTQ", "name": ""}]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('grundfahr.4','','[]','[]','[{"url": "https://www.youtube.com/watch?v=SHDNpVs8QTs&t=17s", "name": ""}]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('kfs.0','','["/adk-images/14f9409f9c0faeeb70ca2315.jpg", "/adk-images/b9b6c25d6f5f196f1799a8f5.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('kfs.1','*Bild 1:*
Wenn du die Anweisung bekommst, Richtung Meppen weiterzufahren, hilft dir der gelbe Vorwegweiser bei der Orientierung. Lies die Fahrtrichtung von unten nach oben. So erkennst du, dass du die zweite Auffahrt nehmen musst.

*Bild 2:*
Der grüne Pfeil in der Ampel zeigt dir, dass du in Pfeilrichtung freie Fahrt hast. Du musst in diesem Fall nicht mit Gegenverkehr rechnen. Auch die Fußgänger und Radfahrer, die deinen Fahrweg kreuzen würden, haben Rot und müssen warten.

Das blaue Verkehrszeichen mit dem weißen Pfeil schreibt dir die Fahrtrichtung vor. Es zeigt dir also, wo du entlangfahren musst.','["/adk-images/df72420ffd33f1a7f7ca5280.jpg", "/adk-images/d191a7234607c3a68b02ae6a.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('kfs.2','Nähere dich der Einmündung langsam und beobachte frühzeitig den Geh- und Radweg.

Möchtest du links abbiegen, ordnest du dich möglichst weit links ein. Als Rechtsabbieger bleibst du an der rechten Fahrbahnkante und folgst ihr beim Abbiegen.

Ist die Ampelanlage außer Betrieb, musst du am Stoppschild vollständig anhalten und die Vorfahrt beachten. Zeigt die für dich geltende, gegenüberliegende Ampel Grün, hat das Lichtzeichen Vorrang. Das Stoppschild ist dann nicht zu beachten. ','["/adk-images/94d214891f9a8f596efdf89f.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('kfs.4','Frühzeitig richtig einordnen

Möchtest du links abbiegen, ordnest du dich frühzeitig nach links ein:

Innenspiegel → Außenspiegel links → Blinker links → Schulterblick links → nach links einordnen.

Möchtest du rechts abbiegen, bleibst du konsequent weit rechts am Fahrbahnrand und folgst dem Straßenverlauf.

Merke: Früh entscheiden, deutlich einordnen und nicht erst kurz vor der Abzweigung reagieren.','["/adk-images/0912c13688a6ee5d6f75b0c9.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('kfs.5','','["/adk-images/7b5bdebd9a51c9b922ad8a3f.jpg", "/adk-images/226b21b62c5b1a0b7bfa9b53.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('kfs.6','','["/adk-images/4d697edcc8032966fdc1efc8.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('leistung.0','*Verhalten im Bereich von Schulen*

Im Bereich von Schulen musst du besonders aufmerksam und bremsbereit fahren.

Rechne jederzeit damit, dass Kinder plötzlich auf die Fahrbahn laufen oder zwischen parkenden Fahrzeugen hervorkommen.

➡️ Geschwindigkeit reduzieren
➡️ Bremsbereit sein
➡️ Straßenränder und Gehwege beobachten
➡️ Mit unerwartetem Verhalten rechnen

Merksatz:

Schule in Sicht = Tempo raus, Augen auf!','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('leistung.1','*Bus mit Warnblinklicht an der Haltestelle*

Steht ein Linien- oder Schulbus mit eingeschaltetem Warnblinklicht an einer Haltestelle, darfst du nur mit Schrittgeschwindigkeit vorbeifahren.

Das gilt auch für den Gegenverkehr auf derselben Fahrbahn.

➡️ Schrittgeschwindigkeit fahren
➡️ Ausreichend Abstand halten
➡️ Jederzeit bremsbereit sein
➡️ Fahrgäste nicht gefährden oder behindern

Wenn eine Gefährdung nicht ausgeschlossen werden kann, musst du anhalten.

Merksatz:

Bus steht und blinkt = Schrittgeschwindigkeit und höchste Aufmerksamkeit!','["/adk-images/1e2bd82f4814cbd8c0ea0b1b.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('leistung.2','*Das Reißverschlussverfahren*

Das Reißverschlussverfahren wird angewendet, wenn mehrere Fahrstreifen in eine Richtung kurz vor einer Engstelle zusammengeführt werden, zum Beispiel wenn ein Fahrstreifen endet.

So funktioniert es

Fahre zunächst auf deinem Fahrstreifen bis unmittelbar vor die Engstelle. Ordne dich nicht schon lange vorher ein. Am Ende des Fahrstreifens fädelt sich dann abwechselnd ein Fahrzeug von jedem Fahrstreifen ein – wie die Zähne eines Reißverschlusses.

➡️ Bis kurz vor die Engstelle fahren
➡️ Abwechselnd einfädeln lassen
➡️ Geschwindigkeit beibehalten und nicht abrupt bremsen
➡️ Ausreichend Abstand halten
➡️ Andere Verkehrsteilnehmer nicht behindern oder gefährden

Fahrzeuge auf dem durchgehenden Fahrstreifen müssen das Einfädeln ermöglichen. Das bedeutet jedoch nicht, dass sie stark abbremsen oder eine gefährliche Situation verursachen müssen. Wer den endenden Fahrstreifen benutzt, darf sich nicht bereits weit vor der Engstelle einordnen und dadurch den Verkehrsfluss behindern.

Wichtig

Das Reißverschlussverfahren gilt nur, wenn ein Fahrstreifen endet oder nicht weiter befahren werden kann. Es gilt nicht automatisch bei jeder Fahrbahnverengung oder wenn jemand freiwillig den Fahrstreifen wechseln möchte.

Merksatz:

Bis kurz vor die Engstelle fahren – dann abwechselnd einfädeln.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('leistung.3','*Annäherung an einen Bahnübergang*

Näherst du dich einem Bahnübergang, reduziere frühzeitig deine Geschwindigkeit und sei bremsbereit.

➡️ Tempo reduzieren
➡️ Verkehrszeichen, Lichtzeichen und Schranke beobachten
➡️ Bahnstrecke nach links und rechts absichern
➡️ Mit einem herannahenden Zug rechnen
➡️ Nur weiterfahren, wenn du den Bahnübergang vollständig überqueren kannst

Bei rotem Licht, geschlossener oder sich senkender Schranke musst du anhalten.

Überquere die Gleise anschließend zügig und ohne unnötig anzuhalten.

Merksatz:

Tempo raus → links und rechts absichern → freie Fahrt prüfen → zügig rüber.','["/adk-images/8efa9339d8e1ea0cde2323f0.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('leistung.4','*Einsatzfahrzeuge mit Blaulicht und Martinshorn*

Siehst oder hörst du ein Einsatzfahrzeug mit Blaulicht und Martinshorn, musst du ihm sofort freie Bahn schaffen.

➡️ Ruhe bewahren und feststellen, woher das Einsatzfahrzeug kommt
➡️ Geschwindigkeit reduzieren
➡️ Rechtzeitig und eindeutig Platz schaffen
➡️ Wenn nötig anhalten
➡️ Dabei keine anderen Verkehrsteilnehmer gefährden

An einer roten Ampel darfst du vorsichtig ein kleines Stück über die Haltlinie fahren, wenn dies notwendig ist, um Platz zu schaffen. Dabei darf niemand gefährdet werden.

Auf Autobahnen und Straßen mit mindestens zwei Fahrstreifen für eine Richtung musst du bei stockendem Verkehr oder Stau rechtzeitig eine Rettungsgasse bilden.

Merksatz:

Blaulicht + Martinshorn = freie Bahn schaffen!*','["/adk-images/9e69096a5df4839df36d14f4.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('leistung.5','*Verhalten in einer Fahrradstraße 🚲*

In einer Fahrradstraße haben Radfahrer Vorrang bei der Nutzung der Fahrbahn. Mit dem Auto darfst du nur hineinfahren, wenn ein Zusatzzeichen den Kraftfahrzeugverkehr erlaubt, zum Beispiel „Kfz frei“.

Für dich als Fahrschüler gilt:

* Maximal 30 km/h fahren. Wenn nötig, musst du deutlich langsamer fahren.
* Radfahrer dürfen nebeneinander fahren, auch wenn du dadurch nicht überholen kannst.
* Nicht drängeln oder dicht auffahren. Passe deine Geschwindigkeit an die Radfahrer an.
* Beim Überholen musst du ausreichenden Seitenabstand einhalten. Innerorts sind das grundsätzlich mindestens 1,5 m.
* Ist ein sicheres Überholen nicht möglich, bleibst du dahinter.
* Rechne besonders mit Radfahrern von hinten und neben dir. Deshalb vor dem Abbiegen oder Einordnen Spiegel und Schulterblick nicht vergessen.
* An Kreuzungen und Einmündungen gilt weiterhin die jeweilige Vorfahrtregelung. Eine Fahrradstraße bedeutet nicht automatisch, dass Radfahrer überall Vorfahrt haben.

Merksatz:
👉 Du bist mit dem Auto zu Gast: langsam fahren, Abstand halten und Radfahrer nicht behindern','["/adk-images/12fd8f8bd796ed8ffd52768a.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('leistung.6','*Abknickende Vorfahrtstraße*

Bei einer abknickenden Vorfahrtstraße zeigt dir das Zusatzzeichen, wie die Vorfahrtstraße weiterverläuft.

Wenn du der Vorfahrtstraße folgst:
Auch wenn du weiterhin auf der Vorfahrtstraße bleibst, änderst du deine Fahrtrichtung. Deshalb musst du blinken und den Abbiegevorgang sorgfältig absichern.

Besonders wichtig bei Radfahrern:
Folgt die Vorfahrtstraße zum Beispiel nach rechts, während ein Radfahrer geradeaus weiterfahren möchte, kann sich euer Fahrweg kreuzen.

👉 Der geradeaus fahrende Radfahrer hat Vorrang vor dir, wenn du beim Folgen der abknickenden Vorfahrtstraße seinen Fahrweg kreuzt. Du musst ihn durchfahren lassen.

Deshalb vor dem Folgen der Vorfahrtstraße:

Innenspiegel → Außenspiegel → Blinker → Schulterblick → Radfahrer durchlassen → abbiegen.

Merke:
Vorfahrt haben bedeutet nicht automatisch, dass du beim Abbiegen vor einem geradeaus fahrenden Radfahrer fahren darfst.','["/adk-images/610ae64d55b694a9dd0a6f51.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('leistung.7','Vorbeifahren an Radfahrern 🚲

Beim Überholen von Radfahrern gilt: Sicherheit geht vor Geschwindigkeit. Fahre nicht einfach vorbei, nur weil noch etwas Platz vorhanden ist.

Diese Abstände musst du einhalten:

* Innerorts: mindestens 1,5 Meter Seitenabstand
* Außerorts: mindestens 2 Meter Seitenabstand

Der Abstand wird zwischen deinem Fahrzeug und dem Radfahrer gemessen. Kannst du den vorgeschriebenen Abstand nicht sicher einhalten, bleibst du hinter dem Radfahrer.

Durchgezogene Linie:
Müsstest du zum Überholen eine durchgezogene Fahrstreifenbegrenzung überfahren, darfst du dort grundsätzlich nicht überholen. Bleibe hinter dem Radfahrer und warte auf eine geeignete Stelle.

Gegenverkehr:
Kommt dir Gegenverkehr entgegen und reicht der Platz dadurch nicht für den vorgeschriebenen Seitenabstand, wartest du hinter dem Radfahrer. Erst wenn der Gegenverkehr vorbei ist und du ausreichend Platz hast, darfst du überholen.

Merke:
👉 1,5 m innerorts · 2 m außerorts · Linie durchgezogen, oder Gegenverkehr und zu wenig Platz = auf die passende Lücke warten.','["/adk-images/4aa5f84f8bdc521e22527fb8.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('lza.0','Bild 1
Hier darf man nur rechts oder links abbiegen. Sollte die Fußgängerampel (stoppt die Vorfahrtstraße) rot sein ist das Rechtsabbiegen, mit Ausnahme der Radfahrer vor uns, problemlos. Linksabbiegen bei Rot ist auch eine gute Möglichkeit bis zur Haltelinie, direkt vor der Ampel, vorzufahren. Allerdings musst du noch auf Radfahrer vor dir, auf Gegenverkehr und die von rechtskommenden Linksabbieger, die in deine Straße wollen, aufpassen.

Bild 2
Hier darf man nur rechts oder links abbiegen. Sollte die Fußgängerampel (stoppt die Vorfahrtstraße) rot sein ist das Rechtsabbiegen gut möglich, allerdings musst du an der Haltlinie vor der Ampel anhalten. Bevor du zur Haltlinie vorfährst musst du noch auf Radfahrer vor dir aufpassen. Linksabbiegen bei Rot ist auch eine gute Möglichkeit. Achte auf Radfahrer vor dir, auf Gegenverkehr und die von links kommenden Linksabbieger, die in die gegenüberliegenden Straße einbiegen wollen.

Bild 1 + 2 
Sollte die Fußgängerampel grün sein, muss beim Rechtsabbiegen die gesamte Vorfahrtstraße (inkl. Radweg vor dir) frei sein. Beim Linksabbiegen muss zusätzlich der Gegenverkehr frei sein.','["/adk-images/3c8803c5105248c20578d236.jpg"]','[{"url": "https://maps.app.goo.gl/hs6u22Pxuhfg9WNf6", "name": "Bild 1"}, {"url": "https://maps.app.goo.gl/gmJf4zkDr6woezs36", "name": "Bild 2"}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('lza.2','Bild 1: Wenn Du hier an der Ampelanlage rechts abbiegen möchtest, musst du als erstes den Radweg absichern, um in den separaten Rechtsabbieger Streifen zu kommen. Direkt danach folgt der Fußgängerüberweg, der zu beiden Seiten abgesichert werden muss, um anschließend zu schauen, ob ein Geradeausfahrer von links oder von der gegenüberliegenden Straße ein Linksabbieger kommt, denen du Vorfahrt gewähren musst. Um das ganze Manöver in Ruhe zu schaffen solltest du hier im zweiten Gang mit langsamer Geschwindigkeit unterwegs sein. ','["/adk-images/2be88e2b780702bfa4e7f4c3.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('lza.5','*Ampel direkt nach dem Abbiegen*

Wichtig ist, frühzeitig zu erkennen, dass direkt nach dem Abbiegen eine Ampel folgt.

Zeigt die Ampel Rot, darfst du bis zur Haltlinie vorfahren und musst dort anhalten.

Aber Vorsicht: Konzentriere dich nicht nur auf die Ampel. Achte beim Abbiegen weiterhin darauf, ob Radfahrer vor dir fahren oder sich von links noch ein Fahrzeug nähert, bevor du bis zur Haltlinie vorfährst.','["/adk-images/7ecc371bd0a2d1e5a9a6a9ef.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('lza.7','Steht eine Geschwindigkeitsbegrenzung zusammen mit einem Gefahrzeichen am selben Pfosten, gilt die Geschwindigkeitsbegrenzung grundsätzlich so lange, wie die angezeigte Gefahr besteht.

Warnt das Gefahrzeichen zum Beispiel vor einer Ampel und gilt dort gleichzeitig 70 km/h, endet die Geschwindigkeitsbegrenzung, sobald die Gefahr durch die Ampel zweifelsfrei vorbei ist.

Kommt danach kein weiteres Geschwindigkeitsschild, gilt außerorts wieder die allgemeine Höchstgeschwindigkeit. Für einen Pkw bedeutet das in der Regel 100 km/h.','["/adk-images/18183e58cbf277e5ceb9ed2a.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('lza.8','*Vorgezogene Haltlinie*

Bei einer vorgezogenen Haltlinie musst du dort anhalten, sofern dies noch gefahrlos möglich ist.

Danach gilt: Warten! Du darfst weder bis zur eigentlichen Haltlinie vorfahren noch nach rechts oder links abbiegen, wenn du dafür die durchgezogene Linie überfahren müsstest.

Merke: Ist die Linie durchgezogen, darfst du sie nicht überfahren.

Wäre die Linie dagegen unterbrochen, dürftest du sie zum Rechts- oder Linksabbiegen überfahren, sofern dies durch die übrige Verkehrsregelung erlaubt ist.','["/adk-images/78debc2b779e4ae513fc3aac.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('nacherste.0','*Degressives Bremsen* heißt: am Anfang kräftig bremsen, zum Ende hin immer weniger. Der Bremsdruck nimmt also ab (lat. degressiv = abnehmend). Ziel ist ein sanftes, ruckfreies Anhalten – ohne dass das Auto am Schluss „nickt" oder die Insassen nach vorne geworfen werden.

_Der Ablauf_

*Gas weg*, Fuß rüber auf die Bremse.
*Kräftig anbremsen:* Solange das Auto noch schnell ist (50 → ca. 30 km/h), darf ordentlich Bremsdruck drauf. Hier baust du am meisten Geschwindigkeit ab.
*Druck kontinuierlich zurücknehmen:* Je langsamer das Auto wird, desto sanfter wird der Fuß auf der Bremse.
*Kurz vor dem Stillstand* nur noch ganz leicht bremsen und den Druck fast vollständig lösen.
*Beim Anhalten* den letzten Rest Druck wegnehmen → das Fahrzeug „setzt sich sanft hin", kein Ruck, kein Nicken.
','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('nacherste.1','Wenn wir beispielsweise auf eine Ampel zufahren, kann es sinnvoll sein, beim Bremsen die Gänge einzeln herunterzuschalten, um jederzeit fahrbereit zu sein.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('nacherste.2','In bestimmten Situationen, wie beispielsweise beim Einfädeln, ist es normal, länger im Gang zu bleiben. In solchen Fällen überspringen wir einen Gang und schalten beispielsweise direkt vom dritten in den fünften Gang.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('nacherste.3','*Anfahren in der Steigung mit Feststellbremse*
Die Feststellbremse hält das Fahrzeug sicher fest und verhindert, dass es zurückrollt.
Kupplung langsam bis zum Schleifpunkt kommen lassen.
Mit dem rechten Fuß etwas Gas geben.
Die Feststellbremse lösen.
Die Kupplung langsam weiter kommen lassen und ruhig anfahren.
Wichtig ist, nicht hektisch zu arbeiten. Das Fahrzeug wird zunächst von der Feststellbremse gehalten. Dadurch hast du Zeit, Kupplung und Gas sauber vorzubereiten.

*Anfahren in der Steigung mit Berganfahrhilfe*
Die Berganfahrhilfe hält das Fahrzeug nach dem Lösen der Bremse noch für kurze Zeit fest. Dadurch rollt es nicht sofort zurück.
Bevor du die Bremse löst, noch einmal die Bremse deutlich durchtreten.
Danach den rechten Fuß von der Bremse nehmen und vor das Gaspedal stellen.
Jetzt in Ruhe ganz normal anfahren: Kupplung bis zum Schleifpunkt kommen lassen, etwas Gas geben und die Kupplung langsam weiter kommen lassen.
Das Fahrzeug wird währenddessen für einen bestimmten Zeitraum von der Berganfahrhilfe weiterhin in der Steigung gehalten.
Die Berganfahrhilfe gibt dir also ein kleines Zeitfenster, um den rechten Fuß von der Bremse zum Gas zu bewegen und kontrolliert anzufahren.

*Merksatz:*
Mit Feststellbremse hältst du das Fahrzeug selbst fest. Mit Berganfahrhilfe hält das Fahrzeug nach dem Lösen der Bremse noch kurz automatisch fest.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('nacherste.4','*Tastgeschwindigkeit – ganz einfach*

Tastgeschwindigkeit brauchen wir, wenn wir uns ganz langsam in eine unübersichtliche Kreuzung oder Einmündung vortasten müssen. Auch an einer Steigung kann uns diese Technik helfen.

So geht’s:

1. Kupplung an den Schleifpunkt
Lass die Kupplung nur bis zum Anfang des Schleifpunktes kommen. Das Auto beginnt langsam zu rollen.

2. Antrieb wegnehmen
Wird das Auto schnell genug, trittst du die Kupplung nur etwa 1 cm. Nicht ganz durchtreten!

3. Wieder etwas Antrieb
Brauchst du wieder Antrieb, lässt du die Kupplung einfach wieder etwa 1 cm kommen.

4. Mit der Bremse kontrollieren
Der rechte Fuß ist bremsbereit an der Bremse. So kannst du jederzeit sofort anhalten.

Merksatz

1 cm treten = Antrieb weg.
1 cm kommen lassen = Antrieb wieder da.

So kannst du dich langsam und kontrolliert Stück für Stück vortasten.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('nacherste.5','*Fahrzeug sicher abstellen*

Wenn du das Fahrzeug sicher abstellen sollst, denk an diese drei Schritte:

1. Motor ausschalten
Zündung ausschalten.

2. Gang einlegen
Einen Gang einlegen, damit das Fahrzeug zusätzlich gegen Wegrollen gesichert ist.

3. Feststellbremse anziehen
Die Feststellbremse vollständig betätigen.

Merksatz:

Motor aus → Gang rein → Feststellbremse an.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('nacherste.6','*Lenkradschloss einlegen – Audi Q3*

Nachdem du das Fahrzeug sicher abgestellt und den Motor ausgeschaltet hast, kann die Lenkung verriegelt werden.

So geht’s:

1. Motor ausschalten.
2. Fahrertür öffnen.
3. Das Lenkrad etwas nach links oder rechts drehen, bis die Lenkradsperre einrastet.
4. Kontrolliere kurz: Lässt sich das Lenkrad nicht mehr normal drehen, ist die Lenkung verriegelt.

Bei Fahrzeugen mit Keyless-System und Startknopf wird die Lenksäulenverriegelung elektronisch gesteuert. Deshalb kann sich das genaue Verhalten je nach Baujahr und Ausstattung des Audi Q3 unterscheiden.

Merksatz:

Motor aus → Tür öffnen → Lenkrad drehen → Verriegelung prüfen.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('nacherste.7','*Rechtsabbiegen:* Erst rechts ran, dann rechts rum!

Bevor du rechts abbiegst, ordnest du dich möglichst weit rechts ein.

Beim Abbiegen bleibst du anschließend nah am rechten Fahrbahnrand und fährst einen engen Bogen.

So verhinderst du, dass du beim Rechtsabbiegen unnötig weit nach links ausholst oder auf der neuen Straße zu weit links herauskommst.

Merksatz:

Erst rechts ran → dann eng rechts rum.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('nacherste.8','*Linksabbiegen:* Zur Mitte und im großen Bogen!

Beim Linksabbiegen ordnest du dich frühzeitig zur Fahrbahnmitte ein.

So zeigst du deutlich, dass du nach links abbiegen möchtest und lässt rechts neben dir nicht unnötig viel Platz.

Beim Abbiegen fährst du anschließend einen großen, sauberen Bogen. Schneide die Kurve nicht zu früh.

Dein Ziel ist, auf der neuen Straße direkt im richtigen Fahrstreifen anzukommen.

Merksatz:

Zur Mitte ran → großen Bogen fahren → richtig ankommen.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('sonstige.e08d9796a-c345-49b6-b57f-7906a3f20602','','["/adk-images/81fd69532cd0f975e50e50ec.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('sonstige.e9441c190-7ebd-413b-a196-d99919d3f756','Wenn du von Brögbern Richtung Lingen unterwegs bist, solltest du an diesem Vorwegweiser besonders aufmerksam sein.

Möchtest du geradeaus weiterfahren, musst du rechtzeitig den Fahrstreifen nach links wechseln. Dein bisheriger Fahrstreifen wird im weiteren Verlauf zum Rechtsabbiegerstreifen.','["/adk-images/9b69550d0b5a803c057c4f2b.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('spiegel.0','Die in deutschen Fahrschulen standardmäßig gelehrte Abfolge hat sich über Jahrzehnte bewährt. Der Innenspiegel verschafft zunächst einen Überblick über den rückwärtigen Verkehr. Anschließend prüft der Außenspiegel die seitliche Verkehrssituation im gewünschten Fahrbereich. Der Blinker signalisiert anderen Verkehrsteilnehmern das geplante Manöver rechtzeitig. Abschließend kontrolliert der Schulterblick den toten Winkel, bevor die Lenkbewegung erfolgt.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('spiegel.1','Wichtig um sicher zu stellen, dass kein herannahendes Fahrzeug übersehen wurde und die Geschwindigkeit der nachfolgenden Fahrzeuge zu erfassen. Ggf. nach dem Abbiegen etwas mehr Gas geben um eine Behinderung auszuschließen.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('spiegel.2','*Spiegelbeobachtung beim Fahrstreifenwechsel*
Beim Fahrstreifenwechsel ist es entscheidend, die Verkehrslage sorgfältig zu beobachten und sicherzustellen, dass der Wechsel ohne Gefährdung anderer Verkehrsteilnehmer erfolgt. Hier sind die Schritte, die beim Fahrstreifenwechsel beachtet werden sollten:

*Innenspiegel:* Überprüfen Sie die Verkehrslage, indem Sie in den Innenspiegel schauen.
*Außenspiegel:* Setzen Sie sich mit dem Außenspiegel ab, um die Situation zu überblicken.
*Blinken*: Betätigen Sie den Blinker, um Ihr Vorhaben zum Spurwechsel anzukündigen.
*Schulterblick*: Überprüfen Sie den "Toten Winkel" über die Schulter, um sicherzustellen, dass der Wechsel ohne Gefährdung anderer Verkehrsteilnehmer erfolgt.
_Tipp:_
Werde anfänglich nicht langsamer, nur weil du den Fahrsteifen wechseln möchtest, denn gerade dann wenn andere Verkehrsteilnehmer neben dir sind, lassen diese dich als "langsame Ente" nicht mehr den Fahrstreifen wechseln.
Ggf. um ein Fahrzeug noch vorbeifahren zu lassen, kurzzeitig Fuß vom Gas.','["/adk-images/a979e47d35a1e1f56d211c95.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('spiegel.3','Der Innenspiegel verschafft zunächst einen Überblick über den rückwärtigen Verkehr. Anschließend prüft der Außenspiegel die seitliche Verkehrssituation im gewünschten Fahrbereich. Der Blinker signalisiert anderen Verkehrsteilnehmern das geplante Manöver rechtzeitig. Abschließend kontrolliert der Schulterblick den toten Winkel, bevor die Lenkbewegung erfolgt.
_Tipp:_ 
Wähle eine ausreichend große Lücke!!!','["/adk-images/1c87b44077026d8a58299a95.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.0','An der Haltelinie 100 % anhalten. Schau aufs Tacho, dass du wirklich die 0 km/h siehst. Bedenke das noch ein Radweg vor der Haltelinie herläuft. Siehe Zusatzschild über dem Stopschild.','["/adk-images/c29e81b45b626a33744e14e1.jpg"]','[{"url": "https://maps.app.goo.gl/eZRAXQmLe1SbHRz28", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.1','An der Haltelinie 100 % anhalten. Schau aufs Tacho, dass du wirklich die 0 km/h siehst. Die erste gestichelte Linie kennzeichnet einen Radweg, das ist nicht die Haltelinie. Nachdem du an der Haltelinie angehalten hast, kannst du den von links kommenden Verkehr über den links oben angebrachten Verkehrsspiegel beobachten.','["/adk-images/332fa060ec8fdfc5ac08566a.jpg"]','[{"url": "https://maps.app.goo.gl/9AxzLFEXyJzX53KC9", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.10','Achte darauf, dass du dich in den richtigen Fahrstreifen einordnest. Danach an der Haltelinie anhalten. Achte darauf, dass die Anzeige wirklich auf Null km/h steht. Beobachte die Querstraße, als Linksabbieger zusätzlich auch auf den Gegenverkehr. Bei einer ausreichende Lücke frühzeitig die Kupplung kommen lassen und die Kreuzung zügig verlassen.','["/adk-images/9f3f738a258c0f660d3dd163.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.11','','["/adk-images/a323bb278694a185e38cdc3f.jpg", "/adk-images/8f7e80d8d99cd4521d527aac.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.2','Im Zulauf auf das Stoppschild wirst du auf dieses Vorfahrt gewähren Schild (gegenüber den Radfahrern) geführt. Anschließend kommt das Stoppschild','["/adk-images/584878172f475e845f3c747b.jpg", "/adk-images/aca497d86f50848758c56912.jpg"]','[{"url": "https://maps.app.goo.gl/jNwdED2pFh89NaDNA", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.3','Hier ist das Stopschild deutlich vor der Querstraße. Zusätzlich befindest du dich hier in einer Einbahnstraße. Linksabbieger ordnen sich links ein, Rechtsabbieger und Geradeausfahrer rechts. 100 % anhalten an der Haltelinie (direkt an der Querstraße).','["/adk-images/243e68dd2ffa3d3abf8ee867.jpg"]','[{"url": "https://maps.app.goo.gl/9EDveKW8qGnRCayi9", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.4','An der Haltelinie 100 % anhalten. Schau aufs Tacho, dass du wirklich die 0 km/h siehst. Die abknickende Vorfahrtstraße ist zu beachten.','[]','[{"url": "https://maps.app.goo.gl/BPzixedgrZgN1XKx7", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.5','','["/adk-images/248c864c30db9a1e4eddbf08.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.6','Hier erst an der Haltlinie anhalten und dann weiter zur Sichtlinie. Sofern du beim Vorfahren merkst, dass die Vorfahrtstraße frei ist, brauchst du nicht  erneut anhalten. Gegenüber der Verkehrsspiegel wird dir für die Beobachtung nach links helfen.','["/adk-images/018b7eabf713f1512e68d65b.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.7','Hier musst du gegenüber der abknickenden Vorfahrtstraße „Halt“ Vorfahrt gewähren. Zwischen der Rechten und deiner Straße gilt rechts vor links.','["/adk-images/e15d2ac9e11ccb7e8d8219dc.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.8','','["/adk-images/48209267b1312ea37ce4e821.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.9','','["/adk-images/5d7bebb5ab15ed5e81f0ea46.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.ed49bc3be-02e3-49ad-b7d1-203ceca0d2a8','*Stoppschild*

1. An der Haltelinie vollständig anhalten: 0 km/h.
2. Anschließend vorsichtig bis zur Sichtlinie vorrollen. Dabei besonders auf Radfahrer achten.
3. Im Zweifel warten, da die Ampel relativ schnell umspringt. Beim Rechtsabbiegen die Ampel im Blick behalten.','["/adk-images/9595a2cac5e11d0d8028c708.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('stopp.ef5484b5b-4348-4fb6-84f8-80e3c380a9fa','Ganz zuletzt siehst du die Haltlinie an der Querstraße. Ordne dich richtig ein. Rechtsabbieger bleiben an der rechten Fahrbahnkante und Linksabbieger ordnen sich zur Mitte ein.','["/adk-images/416d1b33035720c9f68670cb.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('ueberland.1','*Geschwindigkeit bei Überlandfahrten*

Fahre außerorts zügig, aber immer der Straße, Sicht und Verkehrssituation angepasst. Die erlaubte Höchstgeschwindigkeit ist kein Muss.

Vor einer Kurve: Schau frühzeitig auf den Kurvenverlauf und reduziere die Geschwindigkeit bereits vor der Kurve. Wenn nötig, schalte vorher in einen passenden Gang. Bremsen und Schalten sollten möglichst vor der Kurve abgeschlossen sein.

In der Kurve: Kupplung oben lassen, ruhig lenken und möglichst nicht stark bremsen. Sobald du den weiteren Straßenverlauf sicher erkennen kannst, kannst du wieder gleichmäßig beschleunigen.

Merksatz:
Vor der Kurve bremsen → passenden Gang wählen → Kupplung oben → ruhig durch die Kurve → danach wieder beschleunigen','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('ueberland.6','*Überholen auf der Landstraße*

Überhole nur, wenn du die Strecke weit genug einsehen kannst und sicher bist, dass während des gesamten Überholvorgangs niemand gefährdet wird. Im Zweifel: nicht überholen.

Ablauf:

1. Abstand halten und die Verkehrssituation weit voraus beobachten.
2. Prüfen: Überholverbot? Kurve? Kuppe? Einmündung? Gegenverkehr?
3. Innenspiegel → Außenspiegel links → Blinker links → Schulterblick links.
4. Ausscheren und zügig beschleunigen. Nicht unnötig lange neben dem anderen Fahrzeug bleiben.
5. Ausreichenden Seitenabstand einhalten.
6. Erst wieder einscheren, wenn du das überholte Fahrzeug vollständig im Innenspiegel sehen kannst.
7. Innenspiegel → Außenspiegel rechts → Blinker rechts → Schulterblick rechts → einscheren.
8. Anschließend wieder ausreichenden Sicherheitsabstand herstellen.

Besonders wichtig: Vor dem Überholen immer überlegen: Reicht die sichtbare Strecke wirklich zum Überholen und zum sicheren Wiedereinscheren? Bei Gegenverkehr niemals darauf vertrauen, dass dieser abbremst','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('ueberland.8','*Fahren auf einer Allee*

Auf einer Allee stehen die Bäume sehr nah an der Fahrbahn. Dadurch gibt es wenig Platz für Fehler und häufig nur geringe Ausweichmöglichkeiten.

Achte deshalb besonders auf:

* Geschwindigkeit anpassen, vor allem bei engen Kurven.
* Ausreichend Abstand zum Gegenverkehr halten und nicht zu weit rechts fahren.
* Mit Wildwechsel, Radfahrern und langsamen Fahrzeugen rechnen.
* Bei Nässe, Laub oder Schatten kann die Fahrbahn überraschend glatt sein.
* Nicht auf den Baum schauen, sondern den Blick weit voraus auf deinen gewünschten Fahrweg richten.

Merke: Auf Alleen lieber etwas mehr Sicherheitsreserve einplanen. Blick weit voraus, Geschwindigkeit anpassen und sauber in der eigenen Fahrspur bleiben','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('umkehren.0','Umkehren über einer *großen Tankstelle*

Wenn der Prüfer sagt: „Bitte kehren Sie bei nächster Gelegenheit um“, kannst du zunächst ganz normal weiterfahren. Siehst du eine geeignete Tankstelle, kannst du diese zum Umkehren nutzen.

So gehst du vor:

1. Frühzeitig erkennen und vorbereiten
    Rechtzeitig Spiegel beobachten, blinken und die Geschwindigkeit reduzieren. Achte besonders auf Radfahrer und Fußgänger im Bereich der Einfahrt.
2. In die Tankstelle einfahren
    Fahre langsam und kontrolliert hinein. Auf dem Tankstellengelände musst du besonders mit Fußgängern, ausparkenden Fahrzeugen und Fahrzeugen an den Zapfsäulen rechnen.
3. Durch die Tankstelle fahren
    Suche dir einen sicheren Weg über das Gelände. Du musst nicht tanken und normalerweise auch nicht rückwärtsfahren. Ziel ist lediglich, die Fahrtrichtung sicher zu ändern.
4. Zur Ausfahrt gelangen
    Fahre so über das Gelände, dass du anschließend über eine geeignete Ausfahrt wieder auf die Straße gelangst und in die entgegengesetzte Richtung weiterfahren kannst.
5. Beim Ausfahren besonders aufpassen
    Hier liegt der wichtigste Punkt: Beim Verlassen des Tankstellengeländes musst du dich so verhalten, dass eine Gefährdung anderer Verkehrsteilnehmer ausgeschlossen ist. Fußgänger und Radfahrer auf Geh- oder Radwegen sind besonders zu beachten. Erst wenn alles frei ist, fährst du auf die Fahrbahn.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('umkehren.1','Umkehren in einer 30-Zone

Diese Aufgabe ist relativ einfach. Wenn du die Anweisung bekommst, umzukehren, fahre zunächst in Ruhe und vorausschauend weiter. Du musst nicht sofort reagieren.

Suche dir auf der rechten Seite eine geeignete, möglichst große Hofeinfahrt, Einmündung oder Zufahrt.

Sichere deine Umgebung sorgfältig ab und fahre langsam rückwärts in die ausgewählte Stelle hinein. Anschließend fährst du wieder vorwärts heraus und setzt deine Fahrt in entgegengesetzter Richtung fort.

Tipp:
Nimm dir Zeit bei der Auswahl. Eine große und gut einsehbare Stelle macht das Umkehren deutlich einfacher','[]','[]','[{"url": "https://www.youtube.com/watch?v=a9VtYklsrPs", "name": ""}]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('umkehren.2','Umkehren auf einer Vorfahrtstraße

Du bekommst die Aufgabe, bei nächster Gelegenheit umzukehren. Das bedeutet nicht, dass du sofort auf der Vorfahrtstraße wenden sollst. Fahre zunächst vorausschauend weiter und suche nach einer geeigneten Möglichkeit.

1. Abbiegemöglichkeit erkennen
Achte besonders auf Vorfahrtstraßenschilder. Diese signalisieren eine Einmündung oder Kreuzung an der du abbiegen kannst.

2. In eine geeignete Straße abbiegen
Biege sicher in die Seitenstraße ein. Achte dabei wie gewohnt auf Gegenverkehr, Fußgänger und Radfahrer.

3. Möglichkeit zum Rückwärtsfahren suchen
In der neuen Straße suchst du eine geeignete Stelle, in die du rückwärts hineinfahren kannst. Das kann zum Beispiel eine Hofeinfahrt, ein Feldweg, ein Wirtschaftsweg oder eine andere geeignete Zufahrt sein.

4. Rückwärts hineinfahren
Sichere die Umgebung sorgfältig ab und fahre langsam rückwärts in die ausgewählte Stelle hinein. Andere Verkehrsteilnehmer dürfen dabei nicht gefährdet werden.

5. In Gegenrichtung weiterfahren
Anschließend fährst du wieder vorwärts heraus und nutzt die Seitenstraße zurück zur Vorfahrtstraße. Dort angekommen kannst du in entgegengesetzter Richtung zurückfahren.

Merke:
Die eigentliche Aufgabe beginnt mit dem vorausschauenden Suchen einer geeigneten Stelle. Nicht hektisch irgendwo wenden, sondern planen → abbiegen → geeignete Stelle suchen → rückwärts hinein → sicher zurückfahren.','[]','[]','[{"url": "https://www.youtube.com/watch?v=a9VtYklsrPs", "name": ""}]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('umkehren.5','*Umkehren an der Verkehrsinsel*

Da hier kein Verkehrszeichen „Wenden verboten“ vorhanden ist und die Fahrstreifenbegrenzung hinter der Verkehrsinsel unterbrochen ist, kannst du diese Stelle zum Umkehren nutzen.

Fahre vorsichtig um die Verkehrsinsel herum, sodass du deine Fahrtrichtung um 180° änderst und anschließend in entgegengesetzter Richtung weiterfährst.

Wichtig: Beobachte dabei den übrigen Verkehr sorgfältig. Du darfst beim Umkehren niemanden gefährden.','["/adk-images/b6e7e19227fa10ea1bb1ec5a.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('umkehren.7','Hier ist die Vorfahrt rechts vor links geregelt','["/adk-images/903a82230517f4219d506c66.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('umkehren.8','Vor dem Anhalten rechtzeitig rechts blinken. Zum Umkehren eine geeignete Parkbucht oder eine rechtsseitige Firmenzufahrt nutzen. Dabei den rückwärtigen Verkehr beobachten.','["/adk-images/ca4bf4fab051e23a99a3a3cd.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('umkehren.e0feeafb4-67c5-4517-9f18-ffc87b231fbe','Schau frühzeitig auf das Vorfahrtstraßenschild und suche die Straße, über die du zum Parkplatz abbiegen kannst. Achte bei der Anfahrt darauf, den Parkplatz von der richtigen Seite zu erreichen. Das Schild „Einfahrt verboten“ zeigt dir, welche Zufahrt du nicht benutzen darfst.

Wenn du den Parkplatz nach dem Umkehren verlässt, musst du dem Verkehr auf der Straße Vorfahrt gewähren. Fahre erst los, wenn die Straße frei ist.','["/adk-images/3d34492d820dd340245d3af8.jpg", "/adk-images/d5c6b82512fe7c5e1c463cba.jpg", "/adk-images/df9f252913d2683f66317a3d.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('umkehren.e4341385b-bf3a-46fd-9de8-2012c491b691','Umkehren im Kreisverkehr

Ein Kreisverkehr eignet sich sehr gut zum Umkehren. Fahre ganz normal in den Kreisverkehr ein, bleibe darin und nimm anschließend die Ausfahrt, aus der du ursprünglich gekommen bist.

So kannst du ohne Rückwärtsfahren sicher in die entgegengesetzte Richtung weiterfahren.

Wichtig: Beim Verlassen rechtzeitig rechts blinken und besonders auf Radfahrer und Fußgänger achten.','[]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.0','Da wir aus einer Kurve auf das Verbotszeichen zufahren, ist es schwierig, das Verkehrszeichen frühzeitig zu erkennen.

Eine gute Orientierungshilfe ist das einzige Leuchtzeichen in Lingen. Wenn du dieses Leuchtzeichen siehst, solltest du sofort daran denken: Hier kommt das Verbotszeichen!

Das bedeutet für dich: Du musst hier selbstständig rechts abbiegen.','["/adk-images/5fa66ce8a4747eb3e6ae2cd6.jpg"]','[{"url": "https://maps.app.goo.gl/1GvoxPbxv4umPoj67", "name": ""}, {"url": "https://maps.app.goo.gl/JXcdmtsqBa7gkbTd8", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.1','Hier musst du gleich zweimal aufpassen. Als erstes wirst du auf eine Sackgasse zugeführt, wo du vor Sackgasse Schild selbstständig links abbiegen musst. In der neuen Straße angekommen wirst  du auf eine Verbotsschild zugeführt, wo du wiederum vor dem Verbotsschild links auf einen Parkplatz fahren musst.','["/adk-images/f3623cff3168f33e50ddbc27.jpg", "/adk-images/388f22b44eb2e3101fe5fe74.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.10','Schwer zu erkennen. Geradeaus kommt nur noch ein Geh- und Radweg (Fussgängerbrücke). Hier musst du selbstständig links abbiegen.','["/adk-images/a55355eabd5b2221f0447766.jpg"]','[{"url": "https://maps.app.goo.gl/iZT4Sp4waQzNRuC5A", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.11','Geradeaus steht in ca. 50 m Entfernung ein Verbotszeichen.  Links befindet sich eine Sackgasse. Daher musst du hier selbstständig rechts abbiegen.','[]','[{"url": "https://maps.app.goo.gl/XfHX1bAYWtUNM4r28", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.2','','["/adk-images/f14f39753d63da9b2f4a9725.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.3','Hier wirst du mit hoher Geschwindigkeit auf das Verbotsschild zugeführt (Vorausschauende Fahrweise ist hier besonders wichtig). Geradeaus verboten, links Firmengelände, daher kannst du hier nur rechts abbiegen.','["/adk-images/58e26ea5b40ab25605064d95.jpg"]','[{"url": "https://maps.app.goo.gl/HLHBG5FCT9ZZdhTq9", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.4','Hier wirst du nach dem Abbiegen direkt auf eine Verbotsstraße geführt. Hier musst du selbstständig rechts abbiegen.','[]','[{"url": "https://maps.app.goo.gl/QpPcfesur1fB3FM38", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.5','Geradeaus ist die Einfahrt für einspurige und mehrspurige Kraftfahrzeuge verboten. Daher musst du hier vor den Schildern rechts abbiegen. Da es sich hier um eine sehr enge Seitenstraße handelt, unbedingt den ersten Gang nutzen.','["/adk-images/8effb731f13e45535d09ca87.jpg"]','[{"url": "https://maps.app.goo.gl/qe3AnwNT3DtaV9Ja7", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.6','Hier musst du der vorgeschriebenen Fahrtrichtung rechts folgen. Blick weit voraus, dann erkennst du das Verkehrszeiten Einfahrt verboten. Das hat zur Folge das du die Insel zum Umkehren nutzen musst und in entgegengesetzter Richtung weiterfahren musst.','["/adk-images/7a7e8fb0d1a0a2e3de65cb4c.jpg"]','[{"url": "https://maps.app.goo.gl/17nYccHufpgQgGCe6", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.7','Geradeaus ist das Verkehrszeichen Fahrradstraße gut zu erkennen, das allerdings nur Anlieger (weißes Zusatzzeichen) mit Kfz dort hineinfahren dürfen, wird oftmals übersehen. Du musst hier selbstständig links abbiegen. Beachte vorher noch den Gegenverkehr.','["/adk-images/7a8df40b0df03a0d15eba4eb.jpg", "/adk-images/177c0b5d0a6fc24483baf25d.jpg"]','[{"url": "https://maps.app.goo.gl/EoZFHnroJ525yPBx9", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.8','Geradeaus ist die Einfahrt verboten, daher musst du hier selbstständig rechts abbiegen.','["/adk-images/8ab435f877f30e2879d5dcbe.jpg"]','[{"url": "https://maps.app.goo.gl/BdSfj19Te6vjVsxw7", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verbot.9','Geradeaus verboten! Hier musst du selbstständig links abbiegen.','[]','[{"url": "https://maps.app.goo.gl/SBHaLMkrmVswbgWL6", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verkehrsberuhigt.0','Ab jetzt Schrittgeschwindigkeit (5-7 km/h). Praktisch 1. Gang, Kupplung kommen lassen. Die 10 km/h sind ok. Wir müssten sonst permanent die Kupplung schleifen lassen (= hoher Verschleiß)','[]','[{"name": "", "url": "https://maps.app.goo.gl/dLAe4g7MSGLzRM6W8"}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verkehrsberuhigt.1','Bevor wir in den verkehrsberuhigten Bereich fahren, erst mal Rechts vor Links beachten. Im verkehrsberuhigten Bereich Schrittgeschwindigkeit (5-7 km/h). Praktisch 1. Gang, Kupplung kommen lassen. Die 10 km/h sind ok. Wir müssten sonst permanent die Kupplung schleifen lassen (= hoher Verschleiß).','["/adk-images/db67cfa6ae445a1978ea1ca3.jpg"]','[{"name": "", "url": "https://maps.app.goo.gl/bW3HRPEMqrkRBUaS8"}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verkehrsberuhigt.2','Nach dem Rechtsabbiegen, Schrittgeschwindigkeit (5-7 km/h).','[]','[{"url": "https://maps.app.goo.gl/QWioAKQj8f14hXth7", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verkehrsberuhigt.3','','["/adk-images/12d95c398c43bc48e851abc1.jpg"]','[]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_materials(key,info,images,locations,videos,actor) VALUES('verkehrsberuhigt.5','Schrittgeschwindigkeit (1. Gang, Kupplung kommen lassen). Innerhalb des verkehrsberuhigten Bereiches gilt Rechts vor Links.','[]','[{"url": "https://maps.app.goo.gl/Z6Ukr9bHXgQy894w6", "name": ""}]','[]','Original-ADK');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e4341385b-bf3a-46fd-9de8-2012c491b691','b','umkehren','Kreiverkehr','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e08d9796a-c345-49b6-b57f-7906a3f20602','b','sonstige','Darmer Esch','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('ef5484b5b-4348-4fb6-84f8-80e3c380a9fa','b','stopp','Panzerstraße','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e52ec1443-842d-41ac-9b6b-a620e02ea231','b','dreissig','Vennestraße','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e6356c666-8237-4e56-83e2-8f20a56aa38e','b','dreissig','Grabenkamp','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('eaa957862-5eee-408d-aa71-54ebc138f157','b','umkehren','Albering Brögbern','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e752e471d-61e9-4c06-a751-8c0e8e027b30','b','grundfahr','Umkehren','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e9fa53107-e6b0-4139-bafd-d29bd6ef3832','b','leistung','Abbiegetabelle','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e5fdffa68-55da-4348-ac3c-df040c9273df','b','sonstige','Klukkert','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e09f72966-4054-468c-a1cd-5ed27ff7d765','b','verbot','Reuterstraße','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e93df508f-5d94-482e-9f0c-3aea7b2f0ccc','b','verbot','BBS Wirtschaft','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e9441c190-7ebd-413b-a196-d99919d3f756','b','sonstige','Brögbern - Damaschke','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('ee756403a-44e4-4150-a10d-4d0e0cd2ee07','b','bab','Baustelle','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e5f05e13e-20b4-4fde-8de7-d560cfa94814','b','ueberland','Holthausen','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('ed2cf0466-e1f0-4e9e-a4ac-5f01d80ca256','b','ueberland','Lohne','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('eb136a1df-15ef-43f4-a030-f7145c2de69e','b','grundfahr','Albering Peters','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('ed413e89e-0435-4dcd-938b-fc057a056592','b','grundfahr','Albering Brögbern','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('ecc482a5c-e33c-4a68-ab93-5d3ebf8653e9','b','grundfahr','Dorsch jun.','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e48d6636a-135d-4d07-b184-2eee97050150','b','verkehrsberuhigt','Marienstraße','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('e0feeafb4-67c5-4517-9f18-ffc87b231fbe','b','umkehren','RWE Infocenter','2026-10-03T14:40:00Z');

--> statement-breakpoint
INSERT INTO diagram_positions(id,profile,section_id,label,created_at) VALUES('ed49bc3be-02e3-49ad-b7d1-203ceca0d2a8','b','stopp','Vennestraße','2026-10-03T14:40:00Z');
