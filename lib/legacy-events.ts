import { iso, list, obj, str } from './full-export';
import type { legacyTrainings } from '@/db/schema';
import { lessonsForClass } from './training-lessons';

// DEGENER uses the official long titles while the record uses short display titles.
// Keep this mapping explicit: an unknown title must not silently complete a topic.
const theoryTopicNumbers: Record<string, Record<string, number>> = {
  Grundstoff: {
    'Persönliche Voraussetzungen':1, 'Risikofaktor Mensch':2, 'Rechtliche Rahmenbedingungen':3,
    'Straßenverkehrssystem und seine Nutzung':4, 'Vorfahrt und Verkehrsregelungen':5,
    'Verkehrszeichen und Verkehrseinrichtungen sowie Bahnübergänge':6,
    'Andere Teilnehmer im Straßenverkehr':7, 'Geschwindigkeit, Abstand und umweltschonende Fahrweise':8,
    'Verkehrsverhalten bei Fahrmanövern, Verkehrsbeobachtung':9, 'Ruhender Verkehr':10,
    'Verhalten in besonderen Situationen, Folgen von Verstößen gegen Verkehrsvorschriften':11,
    'Lebenslanges Lernen':12,
  },
  'B-Klassen': {'Technische Bedingungen, Personen- und Güterbeförderung – umweltbewusster Umgang mit Kraftfahrzeugen':1,'Fahren mit Solokraftfahrzeugen und Zügen':2},
  'A-Klassen': {'Fahrer/Beifahrer, Fahrzeug':1,'Besonderes Verhalten beim Motorradfahren':2,'Besondere Schwierigkeiten und Gefahren':3,'Fahrtechnik und Fahrphysik':4},
  'C-Klassen': {'Persönliche Voraussetzungen und Arbeitsplatz':1,'Besondere Vorschriften aus der Straßenverkehrs-Ordnung/Transportvorschriften':2,'Kraftstrang':3,'Fahrwerk/Elektrische Anlagen':4,'Lkw-Bremsen':5,'Lkw-Bremsen und Fahrzeuguntersuchungen; Geschwindigkeitsregler':6,'Wirkung von Kräften beim Fahren durch physikalische Gesetzmäßigkeiten Kraftschluss, Reibung, Rollwiderstand, Luftwiderstand, Steigungen und Gefälle, Fliehkraft, Seitenführungskraft, Auswirkungen unterschiedlicher Ladung.':7,'Vorschriften über Ausrüstungs-, Beförderungs- und Sicherheitsbestimmungen':8,'Ladungssicherung/Abfahrtkontrolle':9,'Wirtschaftliches und umweltschonendes Fahren; Straßenkarten, Streckenplanung':10},
  'CE-Klassen': {'Zusammenstellung von Zügen':1,'Lastzugbremsen':2,'Fahren mit Zügen':4},
  'T-Klassen': {'Verkehrsbeobachtungen und Verkehrsverhalten, Zusammenstellen von Zügen':1,'Technik und Sicherungseinrichtungen':2,'Fahren mit Zügen, Zusammenstellen von Zügen':3,'Wirkung von Kräften beim Fahren':4,'Bremsanlagen':5,'Bremsanlagen des Anhängers':6},
  'D-Klassen': {'Voraussetzung für den Erwerb der Fahrerlaubnis D1 und D':1,'Rahmen, Fahrwerk, Elektrische Anlage':2,'Fahrerplatz – Innenraum':3,'Kraftstrang':4,'Bremsanlagen (1)':5,'Bremsanlagen (2)':6,'Bremsanlagen (3)':7,'Bremsanlagen (4)':8,'Personenbeförderung, Fahrzeug- und Beförderungsdokumente':9,'BO-Kraft, Bau- und Betriebsvorschriften':10,'StVZO-Bestimmungen zu Kraftomnibussen':11,'Fahrphysik':12,'Fahren mit Kraftomnibussen, StVO-Bestimmungen mit integrierter Gefahrenlehre (1)':13,'Fahren mit Kraftomnibussen, StVO-Bestimmungen mit integrierter Gefahrenlehre (2)':14,'Wirtschaftliches und umweltschonendes Fahren mit Kraftomnibussen; Umweltschutz, energiesparendes und wirtschaftliches Fahren; Straßenkarten, Streckenplanung':15,'Fahren mit Kraftomnibussen':16,'Sozialvorschriften, Arbeitsrecht, sonstige Bestimmungen':17,'Sicherheitskontrollen':18},
};

function theoryTopic(raw: string, sourceClass: string, licenseClass: string, kind: string) {
  const lessons = lessonsForClass(licenseClass, kind);
  const number = theoryTopicNumbers[sourceClass]?.[raw];
  if (number && lessons[number - 1]) return lessons[number - 1];
  return lessons.find(lesson => lesson.replace(/^\d+\s*·\s*/, '') === raw) || raw;
}

type Training = typeof legacyTrainings.$inferSelect;
export function legacyEvents(trainings: Training[], names: { instructors: Record<string, string>; vehicles: Record<string, string> } = { instructors: {}, vehicles: {} }) {
  return trainings.flatMap(training => {
    const progress = obj(JSON.parse(training.trainingProgress));
    const groups = [
      ['Theoriebesuche', 'theorie_grundstoff'], ['Fahrstunden', 'uebungsfahrt'],
      ['Theoriepruefungen', 'pruefung_theorie'], ['Praxispruefungen', 'pruefung_praxis'],
    ] as const;
    return groups.flatMap(([field, fallback]) => list(progress[field]).map((row, index) => {
      const art = str(row.Art).toLocaleLowerCase('de-DE');
      const kind = field === 'Fahrstunden' ? art.includes('überland') ? 'ueberland' : art.includes('autobahn') ? 'autobahn' : art.includes('beleucht') || art.includes('nacht') ? 'dunkelheit' : fallback : field === 'Theoriebesuche' && /zusatz|klasse/i.test(str(row.Klasse)) ? 'theorie_zusatzstoff' : fallback;
      const duration = Number(row.DauerInMinuten) || 0;
      const rawTopic = str(row.Thema || row.Art);
      const instructorId = str(row.FahrlehrerId || row.DozentId), vehicleId = str(row.FahrzeugId);
      return { id:`legacy:${training.id}:${field}:${index}`,studentId:training.studentId,appointmentId:`legacy:${training.id}:${field}:${index}`,kind,eventDate:iso(str(row.Datum).slice(0,10)),quantity:Math.max(1,Math.ceil(duration/(kind.startsWith('theorie_')?90:45))),durationMinutes:duration,topic:field==='Theoriebesuche'?theoryTopic(rawTopic,str(row.Klasse),training.licenseClass,kind):rawTopic,instructor:instructorId ? names.instructors[instructorId] || `DEGENER-ID ${instructorId}` : '',vehicle:vehicleId ? names.vehicles[vehicleId] || `DEGENER-ID ${vehicleId}` : '',result:str(row.Ergebnis).toLocaleLowerCase('de-DE'),startOdometer:0,endOdometer:0,note:'Übernommener Ausbildungsstand · schreibgeschützt',createdAt:training.startDate,licenseClass:training.licenseClass,startTime:str(row.Datum).slice(11,16) };
    }));
  }).filter(event => event.eventDate);
}
