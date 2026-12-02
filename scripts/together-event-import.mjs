import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
// Fixed destination for worker credentials.
const supabaseProjectUrl = 'https://lyewmhtufesdccisqmin.supabase.co';

/**
 * @typedef {{ occurrence_key: string, title: string, category: string, starts_at: string,
 * closes_at?: string | null, city: string, venue: string, price?: string | null, description: string,
 * source_url: string, image_url?: string | null }} Event
 * @typedef {Event & { tags: string[], price_eur?: number | null, latitude: number, longitude: number }} Candidate
 * @typedef {{ topics: string[], favorite_tags: string[], excluded_tags: string[], budget_eur: number | null }} Profile
 */
const topics = new Set(['music','nightlife','stage','art','food','markets','making','outdoors']);
const berlinDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
/** @param {string} value */
const norm = value => value.toLocaleLowerCase('de').normalize('NFKD').replace(/\p{Diacritic}/gu, '').trim();
/** @param {unknown} value @param {number} max */
const optionalText = (value,max) => value === undefined || value === null || (typeof value === 'string' && value.length <= max);
/** @param {unknown} value @param {number} max */
const text = (value,max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
/** @param {unknown} value */
const validUrl = value => {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return value.length <= 2048 && url.protocol === 'https:' && url.hostname.includes('.') && !url.username && !url.password;
  } catch { return false; }
};
/** @param {unknown} value */
const toDate = value => typeof value === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? Date.parse(value) : NaN;

const berlinOffset = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Berlin', timeZoneName: 'longOffset' });

/** @param {Date} now @param {boolean} nextWeek */
function weekWindow(now, nextWeek) {
  const day = new Date(berlinDay.format(now) + 'T12:00:00Z');
  const nextMonday = (8 - day.getUTCDay()) % 7 || 7;
  const monday = new Date(day);
  monday.setUTCDate(day.getUTCDate() + nextMonday);
  const end = new Date(monday);
  if (nextWeek) end.setUTCDate(monday.getUTCDate() + 7);
  /** @param {Date} date */
  function midnight(date) {
    // At a Monday midnight the offset is the same as at noon, including DST-transition weeks.
    const offset = berlinOffset.formatToParts(date).find(part => part.type === 'timeZoneName')?.value.replace('GMT', '') || '+00:00';
    return Date.parse(date.toISOString().slice(0,10) + 'T00:00:00' + offset);
  }
  return {start: nextWeek ? midnight(monday) : now.getTime(), end: midnight(end)};
}

/** @param {number} lat @param {number} lon */
function distanceFromDueren(lat, lon) {
  /** @param {number} degrees */
  const radians = degrees => degrees * Math.PI / 180;
  const dLat = radians(lat - 50.805);
  const dLon = radians(lon - 6.483);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(50.805)) * Math.cos(radians(lat)) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** @param {Candidate[]} candidates @param {Profile[]} profiles */
export function prepareBatch(candidates, profiles, now = new Date(), {nextWeek = false, clipAtSunday = false} = {}) {
  if (!Array.isArray(candidates) || candidates.length > 500) throw Error('Expected up to 500 candidate events.');
  if (!Array.isArray(profiles) || profiles.length !== 2) throw Error('The two Together preference profiles are not complete.');
  const {start, end} = weekWindow(now, nextWeek);
  const eligible = [];
  for (const entry of candidates) {
    if (!entry || !text(entry.occurrence_key,400) || !text(entry.title,180) || !topics.has(entry.category)
      || !text(entry.city,120) || !text(entry.venue,160) || !text(entry.description,400) || !validUrl(entry.source_url)
      || (entry.image_url != null && !validUrl(entry.image_url)) || !optionalText(entry.price,100)
      || !Array.isArray(entry.tags) || !entry.tags.every(tag => text(tag,40))
      || (entry.price_eur != null && (!Number.isFinite(entry.price_eur) || entry.price_eur < 0))
      || !Number.isFinite(entry.latitude) || Math.abs(entry.latitude) > 90 || !Number.isFinite(entry.longitude) || Math.abs(entry.longitude) > 180) {
      throw Error('A candidate is incomplete or invalid. Existing cards are unchanged.');
    }
    const starts = toDate(entry.starts_at);
    const closes = entry.closes_at == null ? starts : toDate(entry.closes_at);
    if (!Number.isFinite(starts) || !Number.isFinite(closes) || (entry.closes_at != null && closes <= starts)) {
      throw Error('A candidate has invalid event times. Existing cards are unchanged.');
    }
    const distance = distanceFromDueren(entry.latitude, entry.longitude);
    const alreadyOver = closes <= start && (!nextWeek || starts < start);
    if (alreadyOver || starts >= end || distance > 100) continue;
    const description = norm(`${entry.title} ${entry.description}`);
    /** @param {string} tag */
    const hasTag = tag => entry.tags.some(candidate => norm(candidate) === norm(tag)) || description.includes(norm(tag));
    const acceptable = profiles.every(profile => (profile.topics.length === 0 || profile.topics.includes(entry.category))
      && !profile.excluded_tags.some(hasTag)
      && (profile.budget_eur === null || (entry.price_eur != null && entry.price_eur <= profile.budget_eur)));
    if (!acceptable) continue;
    const fit = profiles.reduce((score, profile) => score + profile.favorite_tags.filter(hasTag).length, 0);
    const { occurrence_key, title, category, starts_at, closes_at, city, venue, price, description: cardDescription, source_url, image_url } = entry;
    // End public multi-day cards just before Monday. A card from last week
    // must not suppress the next weekly pool when the app opens.
    const cardClose = clipAtSunday && closes >= end ? new Date(end - 1).toISOString() : closes_at;
    eligible.push({ distance, fit, start: starts, card: { occurrence_key, title, category, starts_at, closes_at: cardClose, city, venue, price, description: cardDescription, source_url, image_url } });
  }
  eligible.sort((a,b) => b.fit - a.fit || a.distance - b.distance || a.start - b.start || a.card.occurrence_key.localeCompare(b.card.occurrence_key));
  const seenKeys = new Set();
  const seenOccurrences = new Set();
  /** @type {(Event & { rank: number })[]} */
  const pool = [];
  while (eligible.length && pool.length < 100) {
    const index = eligible.findIndex(({card}) => card.category !== pool.at(-1)?.category);
    const {card} = eligible.splice(Math.max(index,0),1)[0];
    const identity = `${norm(card.title)}|${norm(card.venue)}|${Date.parse(card.starts_at)}`;
    if (seenKeys.has(card.occurrence_key) || seenOccurrences.has(identity)) continue;
    seenKeys.add(card.occurrence_key);
    seenOccurrences.add(identity);
    pool.push({...card,rank:pool.length+1});
  }
  return pool;
}

/** @param {(Event & { rank: number })[]} pool */
function publicPoolMigration(pool) {
  if (!pool.length) throw Error('No eligible public events. Existing Together cards are unchanged.');
  const json = JSON.stringify(pool, null, 2);
  if (json.includes('$events$')) throw Error('A public event contains the SQL delimiter.');
  return `begin;
insert into together_private.public_date_events
  (occurrence_key, title, category, starts_at, closes_at, city, venue, price, description, source_url, image_url, rank)
select occurrence_key, title, category, starts_at, closes_at, city, venue, price, description, source_url, image_url, rank
from jsonb_to_recordset($events$${json}$events$::jsonb) as input(
  occurrence_key text, title text, category text, starts_at timestamptz, closes_at timestamptz, city text, venue text,
  price text, description text, source_url text, image_url text, rank integer
)
on conflict (occurrence_key) do nothing;
commit;`;
}

async function run() {
  const [, , mode, candidatePath, ...options] = process.argv;
  if (!['preview','import','public-pool'].includes(mode) || !candidatePath) throw Error('Usage: node scripts/together-event-import.mjs preview|import|public-pool <candidates.json>');
  if (options.length && (mode !== 'public-pool' || options.length !== 1 || options[0] !== '--next-week')) {
    throw Error('--next-week is available only for public-pool.');
  }
  const candidates = JSON.parse(await readFile(candidatePath,'utf8'));
  if (mode === 'public-pool') {
    const open = {topics:[],favorite_tags:[],excluded_tags:[],budget_eur:null};
    console.log(publicPoolMigration(prepareBatch(candidates,[open,open],new Date(),{nextWeek:options.includes('--next-week'),clipAtSunday:true})));
    return;
  }
  const key = process.env.TOGETHER_EVENT_IMPORT_KEY;
  const target = process.env.TOGETHER_EVENT_HOUSEHOLD;
  if (!key || !target || !/^[a-f0-9-]{36}$/i.test(target)) throw Error('The Together worker has no authorized project key or household configured.');
  const headers = new Headers({'Content-Type':'application/json', apikey:key});
  if (!key.startsWith('sb_secret_')) headers.set('Authorization', `Bearer ${key}`);
  /** @param {string} name @param {object} payload */
  async function rpc(name, payload) {
    const response = await fetch(`${supabaseProjectUrl}/rest/v1/rpc/${name}`, {
      method:'POST', headers, body:JSON.stringify(payload), signal:AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error(`Together rejected ${name} (HTTP ${response.status}). No private response was logged.`);
    return response.json();
  }
  const profiles = await rpc('together_date_curation_profiles',{target});
  const pool = prepareBatch(candidates,profiles);
  if (!pool.length) throw Error('No eligible events. Existing Together cards are unchanged.');
  if (mode === 'preview') {
    console.log(JSON.stringify(pool,null,2));
    return;
  }
  const count = await rpc('import_together_events',{target,events:pool});
  if (count !== pool.length) throw Error('Together did not confirm the expected import count.');
  console.log(`Together confirmed ${count} event cards.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch(error => { console.error(error.message); process.exitCode = 1; });
}
