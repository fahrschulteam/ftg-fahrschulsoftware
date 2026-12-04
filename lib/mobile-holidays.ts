import {holidaysForYear} from "./lesson-plan";
// State-wide holidays for FTG's operating region. Christmas Eve and New
// Year's Eve remain excluded; those days are not statutory public holidays.
export function mobileHolidays(year: number, state: string) {
  const holidays = holidaysForYear(year);
  delete holidays[`${year}-12-24`]; delete holidays[`${year}-12-31`];
  if (state === "NW") {
    delete holidays[`${year}-10-31`]; holidays[`${year}-11-01`] = "Allerheiligen";
    const ascension = Object.keys(holidays).find(date=>holidays[date]==="Christi Himmelfahrt");
    if (ascension) { const date = new Date(`${ascension}T12:00:00Z`); date.setUTCDate(date.getUTCDate()+21); holidays[date.toISOString().slice(0,10)]="Fronleichnam"; }
  }
  return holidays;
}
