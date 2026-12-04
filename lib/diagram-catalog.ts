import type {DiagramPosition} from './diagram-material';
// Ausbildungsinhalte aus der vom Inhaber bereitgestellten ADK Lingen.
export type DiagramProfile = 'b' | 'c' | 'd';
export type DiagramItem = string | {label: string; lr?: boolean; id?:string};
export type DiagramSection = {id: string; title: string; items: DiagramItem[]};
export const diagramSections: Record<DiagramProfile, DiagramSection[]> = {
  "b": [
    {
      "id": "erste",
      "title": "Erste Fahrstunde(n)",
      "items": [
        "Auf Schuhwerk achten",
        "Sitzeinstellungen",
        "Spiegeleinstellungen",
        "Sichtgrenzen (toter Winkel)",
        "Gurteinstellung (incl. Höhe)",
        "Lenkradhaltung",
        "Fußstellung an den Pedalen",
        "Kupplung/Bremse/Gas erläutern",
        "Abstellen des linken Fuß",
        "Bedienung Schalthebel im Stand",
        "Blinker und Fensterheber erklären",
        "Feststellbremse erklären",
        "Anfahrübungen",
        "Zielbremsübungen"
      ]
    },
    {
      "id": "spiegel",
      "title": "Spiegelbeobachtung",
      "items": [
        "Vor dem Abbiegen (Eule)",
        "Nach dem Abbiegen (Innenspiegel)",
        "Beim Fahrstreifenwechsel (Eule)",
        "Beim Anfahren (Eule)"
      ]
    },
    {
      "id": "besondere",
      "title": "Besondere Ausbildungsinhalte",
      "items": [
        "Tanken",
        "Parkscheibe",
        "Parkplatz REWE (Finanzamt)",
        "Baustelle"
      ]
    },
    {
      "id": "nacherste",
      "title": "Nach der ersten Fahrstunde(n)",
      "items": [
        "Degressives Bremsen bei 50 km/h",
        "Bremsen und schalten",
        "Gänge überspringen",
        "Anfahren in der Steigung",
        "Fahren mit Tastgeschwindigkeit",
        "Fahrzeug parksicher abstellen",
        "Lenkradsperre lösen und einlegen",
        "Einordnen zum Rechtsabbiegen",
        "Einordnen zum Linksabbiegen"
      ]
    },
    {
      "id": "leistung",
      "title": "Leistungsstufe",
      "items": [
        "Verhalten an Schulen",
        "Bus mit Warnblinklicht",
        "Reißverschlussverfahren",
        "Verhalten an Bahnübergängen",
        "Fahrzeuge mit Sonderrechten",
        "Verhalten in Fahrradstraßen",
        "Abknickende Vorfahrtstraße",
        "1,5 m Radfahrerabstand"
      ]
    },
    {
      "id": "ueberland",
      "title": "Überlandfahrt",
      "items": [
        "Hinweis Fahrschulfux",
        "Geschwindigkeitsverhalten",
        "Abstandsverhalten",
        "Auffahren auf KFS",
        "Abfahren von KFS",
        "Umkehrübungen",
        "Überholen",
        "Einschätzen von Kurven",
        "Besonderheiten von Alleen",
        "Bramsche",
        "Baccum"
      ]
    },
    {
      "id": "bab",
      "title": "BAB",
      "items": [
        "Hinweis Fahrschulfux",
        "Auffahren „v“ und Beobachtung",
        "Ausfahren mit Tachokontrolle",
        "Verhalten auf Rastanlagen",
        "Umkehren an BAB Abfahrt",
        "Umkehren an BAB Kreuz",
        "V-Einschätzung nachfolgender Fz",
        "Abstand",
        "Spiegelbeobachtung"
      ]
    },
    {
      "id": "beleuchtung",
      "title": "Beleuchtungsfahrt",
      "items": [
        "Hinweis Fahrschulfux",
        "Beleuchtung nochmals erklären",
        "Blickschulung (incl. Blendung)",
        "„orangene Leitpfosten“",
        "Wildwechselzeiten (Dämmerung)",
        "Fahren a.g.O."
      ]
    },
    {
      "id": "grundfahr",
      "title": "Grundfahraufgaben",
      "items": [
        "Hinweis Fahrschulfux",
        "Rückwärts um die Ecke",
        "Gefahrenbremsung",
        "Parken rückwärts längs",
        "Parken rückwärts quer rechts",
        "Parken rückwärts quer links",
        "Parken vorwärts quer rechts",
        "Parken vorwärts quer links",
        "Anfahren in der Steigung"
      ]
    },
    {
      "id": "fahrtechnisch",
      "title": "Fahrtechnische Vorbereitung",
      "items": [
        "Hinweis Fahrschulfux",
        "Motorraum",
        "Bereifung",
        "Beleuchtung vorn",
        "Beleuchtung hinten",
        "Lenkung",
        "Bremsanlage",
        "Kontrollleuchten"
      ]
    },
    {
      "id": "assistenz",
      "title": "Fahrassistenzsysteme",
      "items": [
        "Tempomat",
        "Limiter",
        "Abstandsregelung",
        "Kontrolle Reifenluftdruck"
      ]
    },
    {
      "id": "verbot",
      "title": "Verbotsschilder",
      "items": [
        "Raffinerie",
        "Friedhof (Pestalozzistraße)",
        "Darmer Kirchweg (Helming rechts)",
        "EMP",
        "Marthastraße",
        "Wulwer Esch",
        "Euromaster",
        "Feldstraße",
        "Sandstraße (Fahrschule Scherpenberg)",
        "Büro Müllmann",
        "Fußgängerbrücke im Strootgebiet",
        "Feuerwehr/DRK"
      ]
    },
    {
      "id": "stopp",
      "title": "Stoppschilder",
      "items": [
        "Am Grabenkamp (Darme)",
        "Am Bahndamm (Darme)",
        "Gauerbach (an der Fußgängerampel)",
        "Klimm (Telefonladen)",
        "Marienschule",
        "Brunnenstraße (Strootgebiet)",
        "Zwischen den Brücken (Schepsdorf)",
        "Darme McDonalds",
        "Brockhauser Weg",
        "Brockhauser Weg (Sportplatz)",
        "Im Brooke (Altenlingen)",
        "Laxten Sportplatz „Am Sender“"
      ]
    },
    {
      "id": "einbahn",
      "title": "Einbahnstraßen",
      "items": [
        "BBS kaufmännisch",
        "Fahrschule Scherpenberg",
        "Nordbrücke",
        "Klimm",
        "BBZ (Handwerk)",
        "Gebrüder Grimm Schule",
        "Parkplatz Schilder Gerlach"
      ]
    },
    {
      "id": "bruecken",
      "title": "Brücken",
      "items": [
        "Südbrücke geradeaus",
        "Südbrücke rechts ab",
        "BVL → Südbrücke",
        "Kino → Nordbrücke",
        "Post links ab",
        "Post rechts ab",
        "Zwischen den Brücken (Darme → Stadt)",
        "Zwischen den Brücken (Stadt → Darme)",
        "Schepergerdes"
      ]
    },
    {
      "id": "lza",
      "title": "LZA",
      "items": [
        "Mexikaner Kreuzung",
        "Miquelstr. / Elisabethstraße",
        {
          "label": "Fahrschule Hofschröer",
          "lr": true
        },
        "Ford Jansen",
        "Links ab auf Fußgängerampel",
        "Rechts ab auf Fußgängerampel",
        "In den Sandbergen (Fahrschule H.G.)",
        "70 mit Gefahrzeichen",
        "vorgezogene Haltelinie"
      ]
    },
    {
      "id": "umkehren",
      "title": "Umkehren",
      "items": [
        "Tankstellen",
        "30er Zonen",
        "Vorfahrtstraße",
        "BBZ",
        "BvL / Schepsdorf",
        "Joker",
        "Gauerbach",
        "Kreisverkehr Hedonklinik",
        "Schillerstraße"
      ]
    },
    {
      "id": "dreissig",
      "title": "30er Zonen",
      "items": [
        "Gauerbach",
        {
          "label": "Ramsel",
          "lr": true
        },
        "Hannoveraner Straße",
        "Thüringer Straße",
        "Vogelsiedlung (FS Scherpenberg)",
        "Telgenkamp",
        "Schwedenschanze (allgemein)",
        "Strootgebiet",
        "Dietrichstraße",
        "Hubertusstraße",
        "BBZ → kaufmännische BBS",
        "Altenlingen (Peter Friesen)",
        "Damaschke",
        "Brögbern",
        "Pöttkerdiek",
        "Darme (Kiesberg)",
        "Darme (Bernhard-Lohmann-Str.)",
        "TÜV Parkplatz",
        "Hüsinger Hook",
        "Langschmitzweg"
      ]
    },
    {
      "id": "verkehrsberuhigt",
      "title": "Verkehrsberuhigte Bereiche",
      "items": [
        "Schepsdorf",
        "Darme an der Kapelle",
        "Darme Alter Jagdweg",
        "Harzstraße",
        "Hotel Waldhotel",
        "Auf der Loos → Berg"
      ]
    },
    {
      "id": "kfs",
      "title": "Kraftfahrstraße",
      "items": [
        "Auffahrt Meppen von Haselünner Str.",
        "Auffahrt Meppen von Frerener Str.",
        "Abfahrt Rheine von Laxten aus",
        "Abfahrt Rheine von Nordhorn aus",
        "Abfahrt Haselünne von Rheine aus",
        "Abfahrt Laxten von Rheine aus",
        "Abfahrt Altenlingen von Rheine aus"
      ]
    },
    {
      "id": "sonstige",
      "title": "Sonstige Örtlichkeiten",
      "items": [
        "Ulanenstraße Richtung Altenlingen"
      ]
    }
  ],
  "c": [
    {
      "id": "jede",
      "title": "Jede Fahrstunde(n)",
      "items": [
        "Auf Schuhwerk achten",
        "Sitzeinstellungen",
        "Lenkradeinstellung",
        "Spiegeleinstellungen",
        "Sichtgrenzen (toter Winkel)",
        "Gurteinstellung",
        "Lenkradhaltung"
      ]
    },
    {
      "id": "spiegel",
      "title": "Spiegelbeobachtung",
      "items": [
        "Vor dem Abbiegen",
        "Kurvenäußere Spiegel (Überhang)",
        "Nach dem Abbiegen (linker Außenspiegel)",
        "Beim Fahrstreifenwechsel",
        "Beim Anfahren (incl. Türenbeobachtung)"
      ]
    },
    {
      "id": "besondere",
      "title": "Besondere Ausbildungsinhalte",
      "items": [
        "Tanken (beide Tanks + Tankbuch)",
        "TÜV Parkplatz",
        "Ausfahrt TÜV (Schaper)"
      ]
    },
    {
      "id": "erstefs",
      "title": "Erste Fahrstunde",
      "items": [
        "Betriebshof erklären",
        "Tachograph erklären",
        "Bedieneinrichtungen erklären",
        "Länge, Breite, Höhe vom Fahrzeug",
        "Aushändigung Kopie Zul.-Besch. Teil I"
      ]
    },
    {
      "id": "verbot",
      "title": "Verbotsschilder",
      "items": [
        "EMP",
        "Brögbern Lenzfeld 3,5 t",
        "Feldstraße",
        "Büro Müllmann",
        "Klimm",
        "Burger King"
      ]
    },
    {
      "id": "lza",
      "title": "LZA",
      "items": [
        "Mexikaner Kreuzung",
        "Miquelstr. / Elisabethstraße",
        "Fahrschule Hofschröer",
        "Ford Jansen",
        "In den Sandbergen (Fahrschule H.G.)",
        "Vorgezogene Haltelinie",
        "Einfahren in die Kreuzung"
      ]
    },
    {
      "id": "verkehrsberuhigt",
      "title": "Verkehrsberuhigte Bereiche",
      "items": [
        "Schepsdorf",
        "Darme Alter Jagdweg",
        "Hotel Waldhotel"
      ]
    },
    {
      "id": "stopp",
      "title": "Stoppschilder",
      "items": [
        "Am Grabenkamp (Darme)",
        "Gauerbach (an der Fußgängerampel)",
        "Klimm (Telefonladen)",
        "Marienschule",
        "Brunnenstraße (Strootgebiet)",
        "Darme McDonalds",
        "Brockhauser Weg",
        "Brockhauser Weg (Sportplatz)",
        "Im Brooke (Altenlingen)",
        "Panzerstraße",
        "Friedensweg"
      ]
    },
    {
      "id": "uebung",
      "title": "Übungsfahrten",
      "items": [
        "6 km/h bei Rechtsabbiegen",
        "Abstand Fahrradfahrer auf Fahrbahn",
        "Bögen beim Rechtsabbiegen",
        "Bögen beim Linksabbiegen",
        "Rechtsfahrgebot i.g.O."
      ]
    },
    {
      "id": "ueberland",
      "title": "Überlandfahrt",
      "items": [
        "Geschwindigkeitsverhalten",
        "Abstandsverhalten",
        "Auffahren auf KFS",
        "Abfahren von KFS",
        "Umkehrübungen",
        "Überholen",
        "Einschätzen von Kurven",
        "Besonderheiten von Alleen"
      ]
    },
    {
      "id": "bab",
      "title": "BAB",
      "items": [
        "Auffahren „v“ und Beobachtung",
        "Ausfahren mit Tachokontrolle",
        "Verhalten auf Rastanlagen",
        "Umkehren an BAB Abfahrt",
        "Umkehren an BAB Kreuz",
        "V-Einschätzung nachfolgender Fz",
        "Abstand",
        "Spiegelbeobachtung"
      ]
    },
    {
      "id": "beleuchtung",
      "title": "Beleuchtungsfahrt",
      "items": [
        "Beleuchtung (auch innen) erklären",
        "Blickschulung (incl. Blendung)",
        "„orangene Leitpfosten“",
        "Wildwechselzeiten (Dämmerung)",
        "Innenbeleuchtung erklären"
      ]
    },
    {
      "id": "einbahn",
      "title": "Einbahnstraßen",
      "items": [
        "BBS kaufmännisch",
        "Nordbrücke",
        "BBZ (Handwerk)",
        "Gebrüder Grimm Schule"
      ]
    },
    {
      "id": "dreissig",
      "title": "30er Zonen",
      "items": [
        "Gauerbach",
        "Ramsel",
        "Vogelsiedlung (FS Scherpenberg)",
        "Telgenkamp",
        "Schwedenschanze (allgemein)",
        "Strootgebiet",
        "Darme (Kiesberg)",
        "Darme (Bernhard-Lohmann-Str.)",
        "BBZ → kaufmännische BBS",
        "Altenlingen (Roosmann)",
        "Damaschke",
        "Pöttkerdiek",
        "Laxtener Sportplatz Stoppschild"
      ]
    },
    {
      "id": "kfs",
      "title": "Kraftfahrstraße",
      "items": [
        "Auffahrt Meppen von Haselünner Str.",
        "Auffahrt Meppen von Frerener Str.",
        "Abfahrt Rheine von Laxten aus",
        "Abfahrt Rheine von Nordhorn aus",
        "Abfahrt Haselünne von Rheine aus",
        "Abfahrt Laxten von Rheine aus",
        "Abfahrt Altenlingen von Rheine aus"
      ]
    },
    {
      "id": "gfa-rueck",
      "title": "Grundfahraufgaben C · Rückwärts um die Ecke",
      "items": [
        "BP, Waldstr.",
        "Weggert, Bramsche",
        "Pöttkerdiek",
        "Hundesand"
      ]
    },
    {
      "id": "gfa-laengs",
      "title": "Grundfahraufgaben C · Parken rückwärts längs",
      "items": [
        "Veltwisch, Schillerstr.",
        "Hundesand",
        "Volvo Paertmann",
        "Laxtener Sand"
      ]
    },
    {
      "id": "gfa-rampe",
      "title": "Grundfahraufgaben C · Rampe",
      "items": [
        "Spedition Peters"
      ]
    },
    {
      "id": "gfa-ce",
      "title": "Grundfahraufgaben CE",
      "items": [
        "Rückwärts links um die Ecke",
        "Rampe"
      ]
    },
    {
      "id": "verbinden",
      "title": "Verbinden und Trennen",
      "items": [
        "Verbinden",
        "Trennen"
      ]
    },
    {
      "id": "bruecken",
      "title": "Brücken",
      "items": [
        "Südbrücke geradeaus",
        "Südbrücke rechts ab",
        "BVL → Südbrücke",
        "Kino → Nordbrücke",
        "Post links ab",
        "Post rechts ab"
      ]
    },
    {
      "id": "bushaltestellen",
      "title": "Bushaltestellen",
      "items": [
        "Baccum",
        "Bramsche",
        "Gebrüder Grimm Schule",
        "ZOB Lingen"
      ]
    },
    {
      "id": "kreuzungen",
      "title": "Kreuzungen",
      "items": [
        "Krankenhaus → Waldstr.",
        "Waldstr. → Krankenhaus",
        "Wilhelmstr. → Waldstr.",
        "Waldstr. → Wilhelmstr.",
        "Waldstr. → Marienschule",
        "KFS → TÜV"
      ]
    },
    {
      "id": "abfahrt",
      "title": "Abfahrtkontrolle",
      "items": [
        "Karte 1",
        "Karte 2",
        "Karte 3",
        "Karte 4",
        "Karte 5",
        "Karte 6",
        "Karte 7",
        "Karte 8",
        "Karte 9",
        "Karte 10",
        "Sonstiges"
      ]
    }
  ],
  "d": [
    {
      "id": "jede",
      "title": "Jede Fahrstunde(n)",
      "items": [
        "Auf Schuhwerk achten",
        "Sitzeinstellungen",
        "Lenkradeinstellung",
        "Spiegeleinstellungen",
        "Sichtgrenzen (toter Winkel)",
        "Gurteinstellung",
        "Lenkradhaltung"
      ]
    },
    {
      "id": "spiegel",
      "title": "Spiegelbeobachtung",
      "items": [
        "Vor dem Abbiegen",
        "Kurvenäußere Spiegel (Überhang)",
        "Nach dem Abbiegen (linker Außenspiegel)",
        "Beim Fahrstreifenwechsel",
        "Beim Anfahren (incl. Türenbeobachtung)"
      ]
    },
    {
      "id": "besondere",
      "title": "Besondere Ausbildungsinhalte",
      "items": [
        "Tanken (beide Tanks + Tankbuch)",
        "TÜV Parkplatz",
        "Parkplatz Tecklenburg (Stellplatz + Automat)"
      ]
    },
    {
      "id": "erstefs",
      "title": "Erste Fahrstunde",
      "items": [
        "Betriebshof erklären",
        "Tachograph erklären",
        "Bedieneinrichtungen erklären",
        "Länge, Breite, Höhe vom Fahrzeug",
        "Aushändigung Kopie Zul.-Besch. Teil I"
      ]
    },
    {
      "id": "verbot",
      "title": "Verbotsschilder",
      "items": [
        "EMP",
        "Brögbern Lenzfeld 3,5 t",
        "Gauerbach",
        "Elbergen"
      ]
    },
    {
      "id": "lza",
      "title": "LZA",
      "items": [
        "Mexikaner Kreuzung",
        "Miquelstr. / Elisabethstraße",
        "Fahrschule Hofschröer",
        "Ford Jansen",
        "Links ab auf Fußgängerampel",
        "Rechts ab auf Fußgängerampel",
        "In den Sandbergen (Fahrschule H.G.)"
      ]
    },
    {
      "id": "verkehrsberuhigt",
      "title": "Verkehrsberuhigte Bereiche",
      "items": [
        "Schepsdorf",
        "Darme Alter Jagdweg",
        "Hotel Waldhotel"
      ]
    },
    {
      "id": "stopp",
      "title": "Stoppschilder",
      "items": [
        "Am Grabenkamp (Darme)",
        "Gauerbach (an der Fußgängerampel)",
        "Klimm (Telefonladen)",
        "Marienschule",
        "Brunnenstraße (Strootgebiet)",
        "Darme McDonalds",
        "Brockhauser Weg",
        "Brockhauser Weg (Sportplatz)",
        "Im Brooke (Altenlingen)",
        "Panzerstraße",
        "Friedensweg"
      ]
    },
    {
      "id": "uebung",
      "title": "Übungsfahrten",
      "items": [
        "6 km/h bei Rechtsabbiegen",
        "Abstand Fahrradfahrer auf Fahrbahn",
        "Bögen beim Rechtsabbiegen",
        "Bögen beim Linksabbiegen",
        "Rechtsfahrgebot i.g.O."
      ]
    },
    {
      "id": "ueberland",
      "title": "Überlandfahrt",
      "items": [
        "Geschwindigkeitsverhalten",
        "Abstandsverhalten",
        "Auffahren auf KFS",
        "Abfahren von KFS",
        "Umkehrübungen",
        "Überholen",
        "Einschätzen von Kurven",
        "Besonderheiten von Alleen"
      ]
    },
    {
      "id": "bab",
      "title": "BAB",
      "items": [
        "Auffahren „v“ und Beobachtung",
        "Ausfahren mit Tachokontrolle",
        "Verhalten auf Rastanlagen",
        "Umkehren an BAB Abfahrt",
        "Umkehren an BAB Kreuz",
        "V-Einschätzung nachfolgender Fz",
        "Abstand",
        "Spiegelbeobachtung"
      ]
    },
    {
      "id": "beleuchtung",
      "title": "Beleuchtungsfahrt",
      "items": [
        "Beleuchtung (auch innen) erklären",
        "Blickschulung (incl. Blendung)",
        "„orangene Leitpfosten“",
        "Wildwechselzeiten (Dämmerung)",
        "Innenbeleuchtung erklären"
      ]
    },
    {
      "id": "einbahn",
      "title": "Einbahnstraßen",
      "items": [
        "BBS kaufmännisch",
        "Nordbrücke",
        "BBZ (Handwerk)",
        "Gebrüder Grimm Schule"
      ]
    },
    {
      "id": "dreissig",
      "title": "30er Zonen",
      "items": [
        "Gauerbach",
        "Ramsel",
        "Vogelsiedlung (FS Scherpenberg)",
        "Telgenkamp",
        "Schwedenschanze (allgemein)",
        "Strootgebiet",
        "Darme (Kiesberg)",
        "Darme (Bernhard-Lohmann-Str.)",
        "BBZ → kaufmännische BBS",
        "Altenlingen (Peter Friesen)",
        "Damaschke",
        "Pöttkerdiek",
        "Laxtener Sportplatz Stoppschild"
      ]
    },
    {
      "id": "kfs",
      "title": "Kraftfahrstraße",
      "items": [
        "Auffahrt Meppen von Haselünner Str.",
        "Auffahrt Meppen von Frerener Str.",
        "Abfahrt Rheine von Laxten aus",
        "Abfahrt Rheine von Nordhorn aus",
        "Abfahrt Haselünne von Rheine aus",
        "Abfahrt Laxten von Rheine aus",
        "Abfahrt Altenlingen von Rheine aus"
      ]
    },
    {
      "id": "gfa-rueck",
      "title": "Grundfahraufgaben · Rückwärts um die Ecke",
      "items": [
        "BP, Waldstr.",
        "Weggert, Bramsche",
        "Pöttkerdiek",
        "Hundesand"
      ]
    },
    {
      "id": "gfa-laengs",
      "title": "Grundfahraufgaben · Parken rückwärts längs",
      "items": [
        "Veltwisch, Schillerstr.",
        "Hundesand",
        "Volvo Paertmann",
        "Laxtener Sand"
      ]
    },
    {
      "id": "gfa-quer",
      "title": "Grundfahraufgaben · Parken rückwärts quer",
      "items": [
        "Terfloth"
      ]
    },
    {
      "id": "anfahren-bus",
      "title": "Anfahren einer Bushaltestelle",
      "items": [
        "Bramsche",
        "Baccum",
        "Gebrüder Grimm Schule",
        "ZOB Lingen"
      ]
    },
    {
      "id": "umkehren",
      "title": "Umkehren",
      "items": [
        "Kreisverkehr",
        "Kraftfahrstraße",
        "BBS Metall"
      ]
    },
    {
      "id": "bruecken",
      "title": "Brücken",
      "items": [
        "Südbrücke geradeaus",
        "Südbrücke rechts ab",
        "BVL → Südbrücke",
        "Kino → Nordbrücke",
        "Post links ab",
        "Post rechts ab"
      ]
    },
    {
      "id": "bushaltestellen",
      "title": "Bushaltestellen",
      "items": [
        "Baccum",
        "Bramsche",
        "Gebrüder Grimm Schule",
        "ZOB Lingen"
      ]
    },
    {
      "id": "kreuzungen",
      "title": "Kreuzungen",
      "items": [
        "Krankenhaus → Waldstr.",
        "Waldstr. → Krankenhaus",
        "Wilhelmstr. → Waldstr.",
        "Waldstr. → Wilhelmstr.",
        "Waldstr. → Marienschule",
        "KFS → TÜV"
      ]
    },
    {
      "id": "abfahrt",
      "title": "Abfahrtkontrolle",
      "items": [
        "Karte 1",
        "Karte 2",
        "Karte 3",
        "Karte 4",
        "Karte 5",
        "Karte 6",
        "Karte 7",
        "Karte 8",
        "Karte 9",
        "Karte 10"
      ]
    }
  ]
};
export const diagramNames: Record<DiagramProfile,string> = {b:'Klasse B', c:'Klasse C & CE', d:'KOM (Bus)'};
export function diagramItem(item: DiagramItem) { return typeof item === 'string' ? {label:item,lr:false,id:undefined} : {label:item.label,lr:Boolean(item.lr),id:item.id}; }
export function sectionsFor(profile:DiagramProfile,positions:DiagramPosition[]=[]):DiagramSection[]{return diagramSections[profile].map(s=>({...s,items:[...s.items,...positions.filter(p=>p.profile===profile&&p.sectionId===s.id&&!p.archived).map(p=>({id:p.id,label:p.label}))]}));}
export function diagramKeys(profile: DiagramProfile,positions:DiagramPosition[]=[]): string[] { return sectionsFor(profile,positions).flatMap(s=>s.items.flatMap((raw,i)=>diagramItem(raw).lr ? [`${s.id}.${diagramItem(raw).id||i}.L`,`${s.id}.${diagramItem(raw).id||i}.R`] : [`${s.id}.${diagramItem(raw).id||i}`])); }
export function diagramLabel(profile: DiagramProfile,key:string,positions:DiagramPosition[]=[]) { const [id,index,side]=key.split('.');const section=diagramSections[profile].find(s=>s.id===id); const custom=positions.find(p=>p.profile===profile&&p.sectionId===id&&p.id===index); const item=custom?custom.label:section?.items[Number(index)]; return item ? `${section!.title} · ${diagramItem(item).label}${side==='L'?' (links)':side==='R'?' (rechts)':''}` : key; }
export function profilesForClasses(classes:string[]): DiagramProfile[] { return [...new Set(classes.flatMap(c=>{const value=c.toUpperCase().replace(/\s|[()]/g,'');return ['B','BE','B78','B96','B197'].includes(value) ? ['b' as const] : ['C','CE','C1','C1E'].includes(value) ? ['c' as const] : ['D','DE','D1','D1E'].includes(value) ? ['d' as const] : [];}))]; }
