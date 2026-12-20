// Turns raw events from any source into one clean shape, then sorts out boroughs,
// categories, free/kid flags and duplicates.
import { cleanText, hash, safeUrl } from './util.mjs';

export const BOROUGHS = ['Manhattan', 'Brooklyn', 'Queens', 'Bronx', 'Staten Island'];

export const CATEGORIES = [
  // id, label, emoji, keyword regex (matched against title + tags + description)
  ['kids', 'Kids & Family', '🧸', /\b(kids?|children|child|family|families|toddler|tots?|storytime|story time|baby|babies|youth|teens?|puppet|ages? \d|grades? \d|camp|tween|playground|petting zoo|scavenger hunt|santa)\b/i],
  ['music', 'Music', '🎵', /\b(concert|music|jazz|band|dj|orchestra|symphony|choir|chorus|opera|hip.?hop|rock|punk|indie|folk|blues|salsa|r&b|rap|singer|songwriter|recital|live music|philharmonic|quartet|gospel|karaoke|caroling|carols)\b/i],
  ['comedy', 'Comedy', '😂', /\b(comedy|comedian|stand.?up|improv|open mic|sketch|funny|laugh)\b/i],
  ['theater', 'Theater & Dance', '🎭', /\b(theat(er|re)|broadway|musical|a play|new play|ballet|nutcracker|dance performance|dance company|cabaret|burlesque|drag|circus|magic show|performance art|nutcracker|rockettes)\b/i],
  ['film', 'Movies', '🎬', /\b(film|movie|cinema|screening|documentary|premiere|projection|outdoor movie)\b/i],
  ['art', 'Art & Museums', '🎨', /\b(art|arts|gallery|museum|exhibit|exhibition|painting|sculpture|photography|mural|craft|drawing|design|installation|opening reception|artist)\b/i],
  ['food', 'Food & Drink', '🍕', /\b(food|tasting|wine|beer|brew|cocktail|dinner|brunch|chef|cooking|culinary|eat|pizza|coffee|tea|bake|baking|dumpling|bbq|smorgasburg)\b/i],
  ['markets', 'Fairs & Markets', '🛍️', /\b(market|farmers|greenmarket|flea|fair|street fair|bazaar|vendors?|holiday market|pop.?up shop|craft fair|swap|sale)\b/i],
  ['outdoors', 'Outdoors & Nature', '🌳', /\b(park|garden|nature|bird|birding|hike|hiking|walk|tour|kayak|canoe|beach|tree|outdoor|plant|wildlife|urban park ranger|stargaz|boat|ferry|botanical)\b/i],
  ['sports', 'Sports & Games', '⚽', /\b(sports?|game|basketball|baseball|soccer|football|hockey|tennis|knicks|nets|rangers|islanders|yankees|mets|liberty|nycfc|giants|jets|wrestling|boxing|ufc|marathon|race|chess|esports|run club)\b/i],
  ['fitness', 'Fitness & Wellness', '🧘', /\b(fitness|yoga|zumba|pilates|workout|exercise|shape up|tai chi|meditation|wellness|aerobics|bootcamp|cycling|swim|running|line dance|strength|health)\b/i],
  ['nightlife', 'Nightlife & Parties', '🪩', /\b(party|parties|club|nightlife|rave|dance party|after.?hours|techno|house music|disco|bar crawl|happy hour|nye|new year'?s eve|burlesque|queer night)\b/i],
  ['learn', 'Talks & Learning', '🎓', /\b(talk|lecture|panel|workshop|class|seminar|reading|book|author|discussion|conversation|symposium|course|training|lesson|webinar|forum|library|science|history|tech|coding|career|networking|conference)\b/i],
  ['community', 'Community', '🤝', /\b(community|volunteer|clean.?up|it'?s my park|meeting|town hall|parade|festival|celebration|block party|open street|cultural|heritage|holiday|menorah|tree lighting|kwanzaa|lunar new year|diwali|pride)\b/i],
];
const CAT_IDS = new Set(CATEGORIES.map(c => c[0]));

/* ---------- borough ---------- */

export function boroughFromZip(zip) {
  const z = String(zip || '').match(/\b(\d{5})\b/)?.[1];
  if (!z) return null;
  const p = z.slice(0, 3);
  if (['100', '101', '102'].includes(p)) return 'Manhattan';
  if (p === '103') return 'Staten Island';
  if (p === '104') return 'Bronx';
  if (p === '112') return 'Brooklyn';
  if (['111', '113', '114', '116'].includes(p) || z === '11004' || z === '11005') return 'Queens';
  return null;
}

const HOODS = {
  Brooklyn: /\b(brooklyn|williamsburg|bushwick|greenpoint|dumbo|park slope|bed.?stuy|bedford.stuyvesant|crown heights|flatbush|bay ridge|red hook|gowanus|coney island|sunset park|prospect park|fort greene|clinton hill|cobble hill|carroll gardens|brighton beach|sheepshead|bensonhurst|canarsie|east new york|ditmas|windsor terrace|boerum hill|prospect heights|barclays)\b/i,
  Queens: /\b(queens|astoria|long island city|\blic\b|flushing|jamaica|jackson heights|forest hills|ridgewood|sunnyside|woodside|elmhurst|corona|rockaway|bayside|kew gardens|rego park|howard beach|ozone park|citi field|flushing meadows|forest park|maspeth|glendale|whitestone|college point|far rockaway)\b/i,
  Bronx: /\b(bronx|riverdale|fordham|pelham|mott haven|south bronx|yankee stadium|throgs neck|co.?op city|kingsbridge|morris park|hunts point|city island|van cortlandt|wave hill|belmont|arthur avenue)\b/i,
  'Staten Island': /\b(staten island|st\.? george|tottenville|great kills|new dorp|snug harbor|stapleton|port richmond|richmond town)\b/i,
  Manhattan: /\b(manhattan|harlem|soho|tribeca|chelsea|midtown|times square|east village|west village|greenwich village|lower east side|upper east side|upper west side|financial district|fidi|murray hill|gramercy|flatiron|hell'?s kitchen|inwood|washington heights|central park|lincoln center|carnegie hall|madison square garden|chinatown|little italy|nolita|union square|battery park|hudson yards|roosevelt island|new york,? ny|radio city|beacon theatre|apollo|bryant park|high line)\b/i,
};

export function boroughFromText(text) {
  if (!text) return null;
  for (const b of ['Staten Island', 'Bronx', 'Queens', 'Brooklyn', 'Manhattan']) if (HOODS[b].test(text)) return b;
  return null;
}

// Reference points (neighbourhood centres) for a nearest-neighbour fallback when we only have coordinates.
const REF = {
  Manhattan: [[40.707, -74.011], [40.715, -73.987], [40.727, -74.003], [40.73, -73.985], [40.748, -73.998], [40.754, -73.984], [40.758, -73.968], [40.773, -73.982], [40.775, -73.956], [40.786, -73.976], [40.79, -73.947], [40.805, -73.955], [40.81, -73.94], [40.829, -73.947], [40.846, -73.938], [40.867, -73.922], [40.761, -73.95]],
  Brooklyn: [[40.702, -73.987], [40.692, -73.99], [40.678, -73.979], [40.68, -73.95], [40.69, -73.92], [40.714, -73.956], [40.729, -73.954], [40.705, -73.93], [40.668, -73.98], [40.665, -73.945], [40.65, -73.96], [40.645, -74.01], [40.626, -74.03], [40.61, -73.99], [40.596, -73.95], [40.576, -73.985], [40.64, -73.9], [40.665, -73.88], [40.6, -73.91]],
  Queens: [[40.745, -73.95], [40.743, -73.92], [40.77, -73.92], [40.776, -73.9], [40.755, -73.885], [40.745, -73.865], [40.76, -73.83], [40.72, -73.845], [40.705, -73.9], [40.71, -73.79], [40.7, -73.81], [40.675, -73.79], [40.66, -73.84], [40.76, -73.77], [40.78, -73.79], [40.74, -73.73], [40.59, -73.8], [40.6, -73.75], [40.725, -73.89]],
  Bronx: [[40.808, -73.92], [40.82, -73.9], [40.838, -73.915], [40.85, -73.89], [40.862, -73.902], [40.88, -73.905], [40.89, -73.89], [40.86, -73.87], [40.84, -73.86], [40.83, -73.83], [40.85, -73.83], [40.87, -73.83], [40.875, -73.795], [40.82, -73.87], [40.9, -73.86]],
  'Staten Island': [[40.643, -74.077], [40.63, -74.1], [40.61, -74.07], [40.6, -74.12], [40.58, -74.15], [40.56, -74.12], [40.545, -74.165], [40.53, -74.2], [40.51, -74.24], [40.63, -74.15], [40.59, -74.18]],
};

export function inNyc(lat, lon) {
  if (!(lat > 40.49 && lat < 40.92 && lon > -74.26 && lon < -73.69)) return false;
  if (lon < -74.02 && lat > 40.652) return false; // New Jersey across the Hudson / Kill Van Kull
  if (lon > -73.75 && lat > 40.77) return false;  // Nassau / Long Island Sound side
  return true;
}

export function boroughFromCoords(lat, lon) {
  if (!inNyc(lat, lon)) return null;
  let best = null, bestD = Infinity;
  const k = Math.cos(lat * Math.PI / 180);
  for (const [b, pts] of Object.entries(REF)) for (const [y, x] of pts) {
    const d = (y - lat) ** 2 + ((x - lon) * k) ** 2;
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

export function normBorough(s) {
  if (!s) return null;
  const t = String(s).toLowerCase();
  if (t.includes('staten')) return 'Staten Island';
  if (t.includes('bronx')) return 'Bronx';
  if (t.includes('brooklyn')) return 'Brooklyn';
  if (t.includes('queens')) return 'Queens';
  if (t.includes('manhattan') || t === 'new york') return 'Manhattan';
  return null;
}

/* ---------- categories & flags ---------- */

const NOT_FREE = /\$\s?\d|\bfee\b|\btickets? (start|from|required)|admission: \$|\bpaid\b/i;
const FREE = /\b(free( admission| event| entry| and open| for all| to (attend|the public))?|no cost|no charge|complimentary|pay.what.you.wish)\b/i;
const NOT_REALLY_FREE = /\b(gluten|sugar|dairy|nut|alcohol|smoke|scent|cruelty|fragrance|barrier|hands|tax|toll|hassle|stress|carbon|plastic|waste)[- ]free\b/gi;

export function classify(ev, hintCats = [], defaultCat) {
  const hay = `${ev.title} | ${(ev.tags || []).join(' ')} | ${ev.venue || ''} | ${ev.desc || ''}`.replace(NOT_REALLY_FREE, '');
  const titleTags = `${ev.title} | ${(ev.tags || []).join(' ')}`;
  const scores = new Map();
  for (const c of hintCats) if (CAT_IDS.has(c)) scores.set(c, 10);
  for (const [id, , , re] of CATEGORIES) if (re.test(titleTags)) scores.set(id, (scores.get(id) || 0) + 3);
  // fall back to the description only when the title and tags say nothing
  if (!scores.size) for (const [id, , , re] of CATEGORIES) if (re.test(ev.desc || '')) scores.set(id, (scores.get(id) || 0) + 1);
  let cats = [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  if (!cats.length) cats = [defaultCat && CAT_IDS.has(defaultCat) ? defaultCat : 'community'];
  ev.cats = cats.slice(0, 3);
  if (ev.kids == null) ev.kids = cats.includes('kids') && !/\b(21\+|18\+|adults? only|over 21)\b/i.test(hay);
  if (ev.free == null) {
    if (ev.priceMin === 0) ev.free = true;
    else if (ev.priceMin > 0) ev.free = false;
    else ev.free = FREE.test(hay) && !NOT_FREE.test(`${ev.title} ${ev.price || ''}`);
  }
  if (!ev.price) {
    if (ev.free) ev.price = 'Free';
    else if (ev.priceMin > 0) ev.price = `$${Math.round(ev.priceMin)}${ev.priceMax > ev.priceMin ? '+' : ''}`;
  }
  return ev;
}

/* ---------- final shape ---------- */

// Listings that aren't something to go and do (services, hearings, cancelled events).
const NOT_AN_OUTING = /\b(mobile medical unit|medical van|info(rmation)? sessions?|admissions? sessions?|office hours|webinar|flu shots?|tree drop.?off|ulurp|public hearing|board meeting|committee meeting|general meeting|budget hearing|cancell?ed|postponed|closed for|members.?only)\b/i;
const OUTSIDE_NYC = /\b(N\.?J\.?|New Jersey|Conn\.|Connecticut|Pa\.|Pennsylvania|Mass\.|Massachusetts|R\.?I\.?|Rhode Island|Westchester|Yonkers|Hoboken|Jersey City|Newark|Long Island(?! City)|Hempstead|Elmont|East Meadow|White Plains|New Rochelle|Philadelphia|Boston|Washington,? D\.?C\.?)\b|,\s*(CT|PA|MA|NJ|DE|MD|VT|NH|ME|VA|OH)\b/;
export function finalize(raw, source) {
  const ev = { ...raw };
  ev.title = cleanText(ev.title, 140);
  if (!ev.title || !ev.start) return null;
  if (!/[a-z]/.test(ev.title) && ev.title.length > 6) ev.title = ev.title.toLowerCase().replace(/(^|[\s(\/-])([a-z])/g, (m, p, c) => p + c.toUpperCase()); // ALL CAPS titles
  if (NOT_AN_OUTING.test(ev.title)) return null;
  if (source.include && !new RegExp(source.include, 'i').test(ev.title)) return null; // per-source keep list
  if (source.exclude && new RegExp(source.exclude, 'i').test(ev.title)) return null; // per-source skip list
  if (/^(virtual|online|zoom)\b/i.test(ev.title) || /\b(virtual event|online only|via zoom)\b/i.test(ev.venue || '')) return null; // in-person NYC events only
  ev.desc = cleanText(ev.desc, 300);
  ev.venue = cleanText(ev.venue, 120);
  ev.address = cleanText(ev.address, 160);
  ev.url = safeUrl(ev.url);
  ev.image = safeUrl(ev.image);
  ev.tags = (ev.tags || []).map(t => cleanText(t)).filter(Boolean);
  ev.source = source.name;
  ev.sourceId = source.id;
  const zip = String(ev.zip || '').match(/^\d{5}/)?.[0];
  if (zip && !boroughFromZip(zip)) return null; // has a postcode outside NYC (e.g. New Jersey, Long Island)
  if (OUTSIDE_NYC.test(`${ev.address} ${ev.venue}`)) return null; // e.g. an away game or a day trip
  ev.borough = normBorough(ev.borough)
    || boroughFromZip(ev.zip || ev.address)
    || (ev.lat ? boroughFromCoords(ev.lat, ev.lon) : null)
    || boroughFromText(`${ev.address} ${ev.venue}`)
    || source.borough
    || null;
  if (ev.lat && !inNyc(ev.lat, ev.lon)) { ev.lat = ev.lon = undefined; if (!source.borough) return null; }
  if (!ev.borough) return null; // we only list events we can place in one of the five boroughs
  classify(ev, [...(ev.hintCats || []), ...(source.hintCats || [])], source.defaultCategory);
  ev.id = hash(`${source.id}|${ev.title}|${ev.start}|${ev.venue}`);
  return ev;
}

const normTitle = t => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\b(the|a|an|at|in|live|presents?|nyc)\b/g, '').replace(/\s+/g, ' ').trim();
const richness = e => (e.image ? 2 : 0) + (e.price ? 1 : 0) + (e.desc ? 1 : 0) + (e.lat ? 1 : 0) + (e.url ? 1 : 0);

export function dedupe(events) {
  const byKey = new Map();
  for (const e of events) {
    const key = `${normTitle(e.title)}|${e.start.slice(0, 13)}`;
    const prev = byKey.get(key);
    if (!prev || richness(e) > richness(prev)) byKey.set(key, e);
  }
  return [...byKey.values()];
}

/**
 * Many feeds list a long-running thing (a holiday market, a gallery show) once per day.
 * Runs of 3+ consecutive days with the same title and venue become one multi-day event.
 */
export function mergeRuns(events) {
  const groups = new Map();
  for (const e of events) {
    const k = `${e.sourceId}|${normTitle(e.title)}|${(e.venue || '').toLowerCase()}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  const out = [];
  const dayNum = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  for (const list of groups.values()) {
    // only things that run all day or most of the day (markets, exhibitions); a daily 1-hour class stays separate
    const long = e => e.allDay || (e.end && e.end.slice(0, 10) === e.start.slice(0, 10) && (Date.parse(e.end + 'Z') - Date.parse(e.start + 'Z')) >= 6 * 36e5);
    if (list.length < 3 || !list.every(long)) { out.push(...list); continue; }
    list.sort((a, b) => a.start.localeCompare(b.start));
    let run = [list[0]];
    const flush = () => {
      if (run.length >= 3) {
        const first = run[0], last = run[run.length - 1];
        out.push({ ...first, end: last.end && last.end > last.start ? last.end : `${last.start.slice(0, 10)}T23:59`, allDay: true });
      } else out.push(...run);
    };
    for (let i = 1; i < list.length; i++) {
      const gap = dayNum(list[i].start) - dayNum(run[run.length - 1].start);
      if (gap === 1) run.push(list[i]);
      else if (gap === 0) continue; // same day twice: keep the first
      else { flush(); run = [list[i]]; }
    }
    flush();
  }
  return out;
}
