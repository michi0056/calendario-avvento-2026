// Logica pura: orario di sblocco e assegnazioni casuali con intervallo minimo.
import { CALENDAR_YEAR, UNLOCK_HOUR, TIMEZONE, MIN_REUSE_GAP, TOTAL_DAYS } from "./firebase-config.js";

// Ora corrente di Roma come parti numeriche, indipendente dal fuso del dispositivo.
export function romeNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hour12: false
  }).formatToParts(date);
  const get = t => Number(parts.find(p => p.type === t).value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") % 24 };
}

// Quante porte sono aperte adesso (0 se il calendario non è ancora iniziato).
export function openDoors(date = new Date()) {
  const now = romeNow(date);
  if (now.year !== CALENDAR_YEAR || now.month !== 12) {
    return now.year > CALENDAR_YEAR || (now.year === CALENDAR_YEAR && now.month > 12) ? TOTAL_DAYS : 0;
  }
  return now.hour >= UNLOCK_HOUR ? Math.min(now.day, TOTAL_DAYS) : Math.max(now.day - 1, 0);
}

// Assegna a ogni giorno un elemento a caso, senza ripetere lo stesso prima di MIN_REUSE_GAP giorni.
// fixed: { day: itemId } assegnazioni già decise (es. la porta 24).
export function assignRandom(itemIds, fixed = {}) {
  const result = { ...fixed };
  if (!itemIds.length) return result;
  for (let day = 1; day <= TOTAL_DAYS; day++) {
    if (result[day]) continue;
    const recent = new Set();
    for (let back = 1; back < MIN_REUSE_GAP; back++) {
      if (result[day - back]) recent.add(result[day - back]);
    }
    const fixedIds = new Set(Object.values(fixed));
    let pool = itemIds.filter(id => !recent.has(id) && !fixedIds.has(id));
    if (!pool.length) pool = itemIds.filter(id => !recent.has(id));
    if (!pool.length) pool = itemIds;
    result[day] = pool[Math.floor(Math.random() * pool.length)];
  }
  return result;
}
