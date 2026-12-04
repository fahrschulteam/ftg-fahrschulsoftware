/** Shared catalogue presentation. Missing values are never treated as free services. */
export const priceClasses=['AM','A1','A2','A','B','BE','C1','C1E','C','CE','D1','D1E','D','DE','L','T'];
export const priceVariants=['B197','B96','B196'];
export const specialProfiles=['C + CE','C1 + C1E','B + BE','Seminare / Kurse'];
export type DisplayPrice={quantityUnit?:string;referenceQuantity?:number;id:string;profile:string;category:string;description:string;grossAmountCents:number;taxRate:number;active:boolean;saleEnabled?:boolean;bookOnEnrollment:boolean;effectiveFrom:string;source:string;sortOrder:number};
export const statutoryRows=[
 ['grundbetrag','Grundbetrag einschließlich theoretischem Unterricht'],
 ['grundbetrag_wiederholung','Grundbetrag bei Nichtbestehen der Theorieprüfung und weiterer Ausbildung'],
 ['theoriepruefung','Vorstellung zur theoretischen Prüfung *'],
 ['praxispruefung','Vorstellung zur praktischen Prüfung (komplett) *'],
 ['teilpruefung_fahren','Teilprüfung: praktisches Fahren und Grundfahraufgaben **'],
 ['teilpruefung_kontrolle','Teilprüfung: Abfahrtkontrolle / Handfertigkeiten ** ***'],
 ['teilpruefung_verbinden','Teilprüfung: Verbinden und Trennen **'],
 ['uebungsfahrt','Fahrstunde · je 45 Minuten'],
 ['ueberland','Bundes- oder Landesstraßen · je 45 Minuten'],
 ['autobahn','Autobahn · je 45 Minuten'],
 ['dunkelheit','Dämmerung / Dunkelheit · je 45 Minuten'],
 ['unterweisung','Unterweisung am Fahrzeug · je 45 Minuten **'],
] as const;
export const additionalRows=[['lernmaterial','Lehrmaterial / Lern-App · Laufzeit 1 Jahr'],['antrag','Bearbeitung des Fahrerlaubnisantrags'],['unfallversicherung','Fahrschüler-Unfallversicherung (freiwillig)']] as const;
export function priceRows(profile:string):ReadonlyArray<readonly [string,string]>{
 if(profile==='Seminare / Kurse')return [['asf','Aufbauseminar für Fahranfänger (ASF) · pauschal'],['fes','Fahreignungsseminar (FES), verkehrspädagogische Teilmaßnahme · pauschal'],['mofa','Ausbildungskurs nach § 5 Abs. 2 FeV · pauschal'],['kurs_b96','Ausbildungskurs nach Anlage 7a FeV (B96) · pauschal'],['kurs_b196','Fahrerschulung B196 · pauschal']];
 if(profile.includes(' + '))return [['grundbetrag','Grundbetrag bei gemeinsamem Erwerb dieser Klassen']];
 return [...statutoryRows,...(profile==='B197'?[['nachweisfahrt_b197','B197-Nachweisfahrt · einmalig'] as const]:[]),...(['A','A2'].includes(profile)?[['grundbetrag_aufstieg','Grundbetrag Motorradaufstieg'] as const]:[])];
}
export function legacyProfile(c:string){return ({A:'A2 / A',A2:'A2 / A',B197:'B',B78:'B',BF17:'B'} as Record<string,string>)[c]||c;}
export function latestPrices<T extends DisplayPrice>(prices:T[],profile:string,date:string):T[]{
 const candidates=prices.filter(p=>(p.profile===profile||p.profile===legacyProfile(profile))&&p.effectiveFrom<=date).sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom)||Number(b.profile===profile)-Number(a.profile===profile));
 const seen=new Set<string>();return candidates.filter(p=>!seen.has(p.category)&&!!seen.add(p.category));
}
export function priceApplies(profile:string,key:string){
 const heavy=['BE','C1','C1E','C','CE','D1','D1E','D','DE','T'];
 if(key.startsWith('teilpruefung_')||key==='unterweisung')return heavy.includes(profile)&&!(key==='teilpruefung_kontrolle'&&profile==='BE');
 return true;
}
export const priceFootnotes=['Alle Beträge sind Endpreise in Euro einschließlich anfallender Umsatzsteuer.','* Amtliche Prüfgebühren werden von der Prüforganisation zusätzlich erhoben; sie können in der Fahrschule eingesehen werden.','** Nur für BE, C1, C1E, C, CE, D1, D1E, D, DE und T. *** Abfahrtkontrolle / Handfertigkeiten gilt nicht für BE.','Weitere externe Kosten können für den Behördenantrag, Erste Hilfe, Sehtest, Passbild und ärztliche Untersuchungen entstehen.','Die Geschäftsbedingungen sind zusammen mit dem Preisaushang in der Fahrschule bekanntzugeben.'];
export function combinationProfile(classes:string[]){const allowed=[...priceClasses,...priceVariants];return [...new Set(classes)].filter(c=>allowed.includes(c)).sort((a,b)=>allowed.indexOf(a)-allowed.indexOf(b)).join(' + ');}
export function isCombinationProfile(profile:string){const parts=profile.split(' + ');return parts.length===2&&parts[0]!==parts[1]&&parts.every(c=>[...priceClasses,...priceVariants].includes(c));}
export function priceMatchesStudentClasses(profile:string,category:string,classes:string[]):boolean{
 if(profile==='Zusatzleistungen'||profile.startsWith('Zusatzleistungen|')){const assigned=profile.split('|')[1];return category.startsWith('custom_')&&(!assigned||priceMatchesStudentClasses(assigned,category,classes));}
 const enrolled=new Set(classes.map(c=>c.toUpperCase()));
 const matches=(c:string)=>enrolled.has(c.toUpperCase())||classes.some(own=>legacyProfile(own).toUpperCase()===c.toUpperCase());
 if(isCombinationProfile(profile))return profile.split(' + ').every(matches);
 if(profile==='Seminare / Kurse')return category==='kurs_b96' ? matches('B96') : category==='kurs_b196' ? matches('B196') : false;
 return matches(profile);
}
export function priceMatchesSelectedClass(profile:string,category:string,selected:string){
 if(isCombinationProfile(profile))return profile.split(' + ').some(c=>priceMatchesStudentClasses(c,category,[selected]));
 return priceMatchesStudentClasses(profile,category,[selected]);
}
export function displaySpecialProfiles(prices:DisplayPrice[],date:string){return [...new Set([...specialProfiles,...prices.filter(p=>p.effectiveFrom<=date&&isCombinationProfile(p.profile)).map(p=>p.profile)])];}
