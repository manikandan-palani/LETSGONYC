// One adapter per kind of feed. Each returns an array of raw events:
// { title, start, end, allDay, venue, address, zip, borough, lat, lon, url, image, desc, tags,
//   hintCats, priceMin, priceMax, price, free, kids }
import { parseICS, parseRSS } from './parsers.mjs';
import { normTime, toNyLocal, nowNy, addDays, sleep, cleanText } from './util.mjs';

// "ARTHUR AVENUE between EAST 187 STREET" -> "Arthur Avenue between East 187 Street"
const KEEP_UPPER = /^(NYC|NY|DOT|BID|USA|II|III|IV|LGBTQ\+?|DJ|MTA|PS|IS|JHS|HS|CUNY|SUNY|YMCA|NYPD|FDNY|NYPL|MOMA|LES|UES|UWS|LIC)$/;
const titleCase = s => !s ? s : s.replace(/[A-Z][A-Z'.&+-]+/g, w => KEEP_UPPER.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase())
  .replace(/\b(Mc)([a-z])/g, (m, a, b) => a + b.toUpperCase())
  .replace(/(\d)(St|Nd|Rd|Th)\b/g, (m, d, x) => d + x.toLowerCase());

function latLon(str) {
  const m = String(str || '').match(/(-?\d+\.\d+)\s*[, ]\s*(-?\d+\.\d+)/);
  return m ? { lat: +(+m[1]).toFixed(5), lon: +(+m[2]).toFixed(5) } : {};
}

/* ---------------- NYC Open Data (Socrata) ---------------- */

const PARK_BOROUGH = { M: 'Manhattan', B: 'Brooklyn', X: 'Bronx', Q: 'Queens', R: 'Staten Island' };

// The permit dataset mixes real public events with lawn closures, construction, youth sports etc.
// Event types listed here are public by nature; the rest must look like an event by name.
const PERMIT_OPEN_TYPES = /^(farmers market|open street partner event|single block festival|sidewalk sale|street festival)$/i;
const PERMIT_TYPES = /^(special event|street event|plaza event|plaza partner event)$/i;
const PERMIT_GOOD = /\b(festival|fair|market|bazaar|parade|concert|music|dance|party|lighting|menorah|kwanzaa|carol|santa|toy giveaway|open house|open run|nyrr|crafts?|show|movie|film|performance|exhibit|art|celebration of|celebrate|new year|lunar|diwali|juneteenth|pride|halloween|thanksgiving|easter|harvest|block party|race|walk|run|5k|10k|tour|festivities)\b/i;
const PERMIT_BAD = /\b(closures?|construction|renovations?|maintenance|miscellaneous|picnic|barbecue|bbq|muts|installation|display|test|delivery|afterschool|after care|outreach|model (helicopter|aircraft)|distribution|recycling|decor|decorations|activation|sampling|cart|private|wedding|rehearsal|memorial|funeral|load.?(in|out)|set.?up|break.?down|storage|staging|parking|permit|filming|shoot|press conference|practice|scrimmage|league|drive|training|meeting|enrichment)\b/i;
const PERMIT_HINTS = [
  [/farmers?.?market|greenmarket/i, ['markets', 'food']],
  [/street (event|festival|fair)/i, ['markets', 'community']],
  [/open street/i, ['community', 'outdoors']],
  [/plaza/i, ['community']],
  [/parade/i, ['community']],
  [/block party/i, ['community']],
];

export const MAPPERS = {
  parks(r) {
    const desc = r.description || '';
    const parkId = String(r.parkids || '').trim();
    return {
      title: r.title,
      start: normTime(r.starttime),
      end: normTime(r.endtime),
      venue: String(r.parknames || '').split(',')[0],
      address: String(r.location || '').replace(/\s*\(in [^)]*\)\s*$/, ''),
      borough: PARK_BOROUGH[parkId[0]] || null,
      ...latLon(r.coordinates),
      url: typeof r.link === 'object' ? r.link?.url : r.link,
      image: typeof r.image === 'object' ? r.image?.url : r.image,
      desc,
      tags: String(r.categories || '').split('|').map(s => s.trim()).filter(Boolean),
      free: !/\$\s?\d|\bfee\b|membership required/i.test(desc),
    };
  },
  permits(r) {
    const type = r.event_type || '';
    const title = titleCase(r.event_name || '').replace(/\s*@\s*/g, ' at ');
    if (PERMIT_BAD.test(title)) return null;
    if (!PERMIT_OPEN_TYPES.test(type) && !(PERMIT_TYPES.test(type) && PERMIT_GOOD.test(title))) return null;
    const hint = PERMIT_HINTS.find(([re]) => re.test(`${type} ${title}`));
    const loc = titleCase(String(r.event_location || '').split(/\s*,\s*(?=[A-Z0-9 ]+ between)/)[0]).slice(0, 140);
    return {
      title,
      start: normTime(r.start_date_time),
      end: normTime(r.end_date_time),
      venue: loc.split(':')[0],
      address: loc,
      borough: r.event_borough,
      desc: `${type}${r.street_closure_type && !/n\/a/i.test(r.street_closure_type) ? ` · ${r.street_closure_type}` : ''}`,
      tags: [type],
      hintCats: hint ? hint[1] : [],
      free: true,
    };
  },
};

async function socrata(src, ctx) {
  const today = nowNy().slice(0, 10);
  const until = addDays(today, ctx.daysAhead);
  const dateCol = src.mapper === 'parks' ? 'starttime' : 'start_date_time';
  const where = `${dateCol} >= '${today}T00:00:00' AND ${dateCol} < '${until}T00:00:00'`;
  const headers = process.env.SOCRATA_APP_TOKEN ? { 'X-App-Token': process.env.SOCRATA_APP_TOKEN } : {};
  const base = `https://data.cityofnewyork.us/resource/${src.dataset}.json`;
  let rows;
  try {
    rows = await ctx.fetchJson(`${base}?$limit=50000&$order=${dateCol}&$where=${encodeURIComponent(where)}`, { headers });
  } catch (e) {
    ctx.log(`  ${src.id}: SODA endpoint failed (${e.message}), trying the export endpoint`);
    rows = await ctx.fetchJson(`https://data.cityofnewyork.us/api/v3/views/${src.dataset}/query.json?accessType=DOWNLOAD`, { headers });
    if (!Array.isArray(rows)) rows = rows?.data || rows?.rows || [];
  }
  const map = MAPPERS[src.mapper];
  return rows.map(r => { try { return map(r); } catch { return null; } }).filter(Boolean);
}

/* ---------------- Ticketmaster Discovery API ---------------- */

const TM_SKIP = /\b(parking|parking pass|premium seating|suite|vip package|upsell|add.?on|gift card|voucher|hotel package)\b/i;
const TM_SEG = { Music: 'music', Sports: 'sports', Film: 'film', 'Arts & Theatre': 'theater' };
const TM_GENRE = { Comedy: 'comedy', 'Fine Art': 'art', Family: 'kids', 'Children\'s Theatre': 'kids', Magic: 'theater', Dance: 'theater', Circus: 'kids' };

async function ticketmaster(src, ctx) {
  const key = process.env[src.keyEnv || 'TICKETMASTER_KEY'];
  if (!key) { ctx.log(`  ${src.id}: no ${src.keyEnv} set, skipping`); return []; }
  const out = [];
  const startDay = nowNy().slice(0, 10);
  const windowDays = 3;
  for (let d = 0; d < ctx.daysAhead; d += windowDays) {
    const from = new Date(`${addDays(startDay, d)}T05:00:00Z`).toISOString().replace('.000', '');
    const to = new Date(`${addDays(startDay, Math.min(d + windowDays, ctx.daysAhead))}T05:00:00Z`).toISOString().replace('.000', '');
    for (let page = 0; page < 5; page++) {
      const url = `https://app.ticketmaster.com/discovery/v2/events.json?apikey=${key}&latlong=40.7306,-73.9352&radius=18&unit=miles&size=199&page=${page}&sort=date,asc&locale=*&startDateTime=${from}&endDateTime=${to}`;
      const j = await ctx.fetchJson(url);
      for (const e of j?._embedded?.events || []) {
        if (TM_SKIP.test(e.name)) continue;
        const v = e._embedded?.venues?.[0] || {};
        const c = e.classifications?.[0] || {};
        const st = e.dates?.start || {};
        if (!st.localDate) continue;
        const img = (e.images || []).filter(i => i.ratio === '16_9' && i.width >= 500).sort((a, b) => a.width - b.width)[0] || e.images?.[0];
        const pr = e.priceRanges?.[0];
        out.push({
          title: e.name,
          start: `${st.localDate}T${(st.localTime || '00:00').slice(0, 5)}`,
          allDay: !st.localTime || st.noSpecificTime || st.timeTBA,
          venue: v.name,
          address: [v.address?.line1, v.city?.name, v.state?.stateCode, v.postalCode].filter(Boolean).join(', '),
          zip: v.postalCode,
          lat: v.location ? +(+v.location.latitude).toFixed(5) : undefined,
          lon: v.location ? +(+v.location.longitude).toFixed(5) : undefined,
          url: e.url,
          image: img?.url,
          desc: e.info || e.pleaseNote || [c.segment?.name, c.genre?.name, c.subGenre?.name].filter(n => n && n !== 'Undefined').join(' · '),
          tags: [c.segment?.name, c.genre?.name, c.subGenre?.name].filter(n => n && n !== 'Undefined'),
          hintCats: [TM_GENRE[c.genre?.name], TM_SEG[c.segment?.name], c.family ? 'kids' : null].filter(Boolean),
          priceMin: pr?.min, priceMax: pr?.max,
          kids: c.family || undefined,
        });
      }
      await sleep(260); // stay under 5 requests/second
      if (page + 1 >= (j?.page?.totalPages || 0)) break;
    }
  }
  return out;
}

/* ---------------- SeatGeek ---------------- */

const SG_TYPE = { concert: 'music', music_festival: 'music', comedy: 'comedy', theater: 'theater', broadway_tickets_national: 'theater', classical: 'music', family: 'kids', dance_performance_tour: 'theater', film: 'film' };

async function seatgeek(src, ctx) {
  const id = process.env[src.keyEnv || 'SEATGEEK_CLIENT_ID'];
  if (!id) { ctx.log(`  ${src.id}: no ${src.keyEnv} set, skipping`); return []; }
  const today = nowNy().slice(0, 10);
  const out = [];
  for (let page = 1; page <= 10; page++) {
    const url = `https://api.seatgeek.com/2/events?client_id=${id}&lat=40.7306&lon=-73.9352&range=18mi&per_page=100&page=${page}&sort=datetime_local.asc&datetime_local.gte=${today}&datetime_local.lt=${addDays(today, ctx.daysAhead)}`;
    const j = await ctx.fetchJson(url);
    for (const e of j.events || []) {
      const v = e.venue || {};
      out.push({
        title: e.title,
        start: normTime(e.datetime_local),
        allDay: e.time_tbd,
        venue: v.name,
        address: [v.address, v.extended_address].filter(Boolean).join(', '),
        zip: v.postal_code,
        lat: v.location?.lat, lon: v.location?.lon,
        url: e.url,
        image: e.performers?.[0]?.image,
        desc: (e.taxonomies || []).map(t => t.name.replace(/_/g, ' ')).join(' · '),
        tags: (e.taxonomies || []).map(t => t.name),
        hintCats: [SG_TYPE[e.type] || (e.taxonomies?.[0]?.name === 'sports' ? 'sports' : null)].filter(Boolean),
        priceMin: e.stats?.lowest_price ?? undefined, priceMax: e.stats?.highest_price ?? undefined,
      });
    }
    if (!j.events?.length || page * 100 >= (j.meta?.total || 0)) break;
    await sleep(300);
  }
  return out;
}

/* ---------------- RSS event calendars (LiveWhale etc.) ---------------- */

const AUDIENCE_PRIVATE = /^(students?|faculty|staff|alumni|members only|current students|employees)$/i;
const AUDIENCE_PUBLIC = /public|everyone|community|free/i;

async function rssEvents(src, ctx) {
  const items = parseRSS(await ctx.fetchText(src.url));
  return items.map(it => {
    if (src.publicOnly && it.categories.some(c => AUDIENCE_PRIVATE.test(c)) && !it.categories.some(c => AUDIENCE_PUBLIC.test(c))) return null;
    if (it.allDay && !it.location) return null; // academic deadlines etc.
    const start = it.pubDate ? toNyLocal(new Date(it.pubDate)) : null;
    // LiveWhale writes "Venue ADDRESS:street, city" into one field
    const [venue, addr = ''] = String(it.location || '').split(/\s*ADDRESS:\s*/i);
    return {
      title: it.title,
      start,
      end: it.ends ? (/^\d{4}-/.test(it.ends) ? normTime(it.ends) : toNyLocal(new Date(it.ends))) : null,
      allDay: it.allDay,
      venue: venue.trim() || addr.split(',')[0],
      address: addr.trim(),
      ...latLon(it.point),
      url: it.link,
      image: it.image,
      desc: it.description,
      tags: it.categories,
    };
  }).filter(Boolean);
}

/* ---------------- iCalendar feeds ---------------- */

async function ics(src, ctx) {
  const today = nowNy().slice(0, 10);
  return parseICS(await ctx.fetchText(src.url)).map(v => {
    const s = v.DTSTART?.t;
    if (!s) return null;
    let end = v.DTEND?.t || null;
    // An event running for days (e.g. a donation drive) shows from today, not from the past.
    const start = s.slice(0, 10) < today && end && end.slice(0, 10) >= today ? `${today}T${s.slice(11)}` : s;
    const loc = (v.LOCATION || '').replace(/\n/g, ', ');
    return {
      title: v.SUMMARY,
      start, end,
      allDay: v.DTSTART.allDay,
      venue: loc.split(',')[0] || src.venue,
      address: loc || src.address,
      url: v.URL || (v.DESCRIPTION?.match(/https?:\/\/\S+/) || [])[0],
      desc: v.DESCRIPTION,
      tags: v.CATEGORIES || [],
      ...latLon(v.GEO?.replace(';', ',')),
    };
  }).filter(Boolean);
}

/* ---------------- WordPress "The Events Calendar" REST API ---------------- */

async function tribe(src, ctx) {
  const today = nowNy().slice(0, 10);
  const out = [];
  for (let page = 1; page <= 6; page++) {
    const url = `${src.url.replace(/\/$/, '')}/wp-json/tribe/events/v1/events?per_page=50&page=${page}&start_date=${today}&end_date=${addDays(today, ctx.daysAhead)}`;
    let j;
    try { j = await ctx.fetchJson(url); } catch (e) { if (page > 1) break; throw e; }
    for (const e of j.events || []) {
      const v = Array.isArray(e.venue) ? {} : (e.venue || {});
      const cost = e.cost_details?.values?.map(Number).filter(n => !isNaN(n)) || [];
      out.push({
        title: e.title,
        start: normTime(e.start_date),
        end: normTime(e.end_date),
        allDay: !!e.all_day,
        venue: v.venue || src.venue,
        address: [v.address, v.city, v.zip].filter(Boolean).join(', '),
        zip: v.zip,
        lat: v.geo_lat ? +(+v.geo_lat).toFixed(5) : undefined,
        lon: v.geo_lng ? +(+v.geo_lng).toFixed(5) : undefined,
        url: e.url,
        image: e.image?.url,
        desc: e.excerpt || e.description,
        tags: [...(e.categories || []), ...(e.tags || [])].map(t => t.name),
        price: /free/i.test(e.cost || '') ? 'Free' : cleanText(e.cost || '', 30),
        priceMin: cost.length ? Math.min(...cost) : (/free/i.test(e.cost || '') ? 0 : undefined),
        priceMax: cost.length ? Math.max(...cost) : undefined,
      });
    }
    if (page >= (j.total_pages || 1)) break;
  }
  return out;
}

/* ---------------- Localist (used by many universities) ---------------- */

async function localist(src, ctx) {
  const out = [];
  const qs = new URLSearchParams(Object.entries(src.params || {}).filter(([, v]) => v));
  for (let page = 1; page <= 5; page++) {
    const j = await ctx.fetchJson(`${src.url.replace(/\/$/, '')}/api/2/events?days=${Math.min(ctx.daysAhead, 31)}&pp=100&page=${page}&${qs}`);
    for (const { event: e } of j.events || []) {
      for (const { event_instance: inst } of (e.event_instances || []).slice(0, 5)) {
        out.push({
          title: e.title,
          start: normTime(inst.start),
          end: normTime(inst.end),
          allDay: inst.all_day,
          venue: e.location_name,
          address: [e.address, e.geo?.city, e.geo?.zip].filter(Boolean).join(', '),
          zip: e.geo?.zip,
          lat: e.geo?.latitude ? +e.geo.latitude : undefined,
          lon: e.geo?.longitude ? +e.geo.longitude : undefined,
          url: e.localist_url || e.url,
          image: e.photo_url,
          desc: e.description_text,
          tags: (e.filters?.event_types || []).map(t => t.name),
          free: e.free || undefined,
          price: e.free ? 'Free' : cleanText(e.ticket_cost || '', 30),
        });
      }
    }
    if (page >= (j.page?.total || 1)) break;
  }
  return out;
}

// Campus calendars carry deadlines, trainings and away games. Keep only public things to do.
const CAMPUS_NOISE = /\b(orientation|info(rmation)? session|deadline|last day|application|semester|term (ends|begins)|university (designated )?holiday|holiday,|supervisors?|trainings?|zoom|webinar|linkedin learning|office hours|registration (opens|closes)|add\/drop|commencement rehearsal|faculty meeting|staff meeting|contract|mandatory|financial aid|reading day|exam|classes (begin|end)|no classes|students? only|cunyworks|professional development|sim lab|ta -|fall \d{4}|spring \d{4}|copilot|ms teams|adobe express|customer service|task force)\b/i;
export function campusFilter(ev) {
  if (!ev || CAMPUS_NOISE.test(ev.title || '')) return null;
  if (/^(online|virtual|zoom|tbd|tba)$/i.test((ev.venue || '').trim())) return null;
  // away games and trips: "Cedar Falls, IA", "Kings Point, NY" (outside the city)
  if (/,\s*(?!NY\b)[A-Z]{2}\b/.test(ev.venue || '') && !/new york/i.test(ev.venue)) return null;
  if (/\b(kings point|westchester|long island|hoboken|jersey city|newark|yonkers|stony brook|shanghai|abu dhabi|florence|paris|london|accra|berlin|buenos aires|madrid|prague|sydney|tel aviv|washington,? dc)\b/i.test(`${ev.venue || ''} ${ev.address || ''}`)) return null;
  if (/^event address \d/i.test(ev.venue || '')) { ev.venue = (ev.address || '').replace(/^event address \d+,?\s*/i, '').split(',')[0]; ev.address = (ev.address || '').replace(/^event address \d+,?\s*/i, ''); }
  return ev;
}

/* College athletics on Sidearm Sports: one public calendar per school. We keep games played in NYC. */
const NYC_PLACE = /\b(new york|manhattan|brooklyn|bronx|riverdale|queens|flushing|jamaica|astoria|long island city|forest hills|bayside|corona|fresh meadows|staten island|randall'?s island)\b/i;
const CITY_BORO = [[/staten island/i, 'Staten Island'], [/bronx|riverdale/i, 'Bronx'], [/brooklyn/i, 'Brooklyn'], [/queens|flushing|jamaica|astoria|long island city|forest hills|bayside|corona|fresh meadows/i, 'Queens'], [/new york|manhattan|randall/i, 'Manhattan']];
async function sidearm(src, ctx) {
  const today = nowNy().slice(0, 10), until = addDays(today, ctx.daysAhead);
  const text = await ctx.fetchText(`${src.url.replace(/\/$/, '')}/calendar.ashx/calendar.ics`);
  return parseICS(text).map(v => {
    const s = v.DTSTART?.t;
    if (!s || s.slice(0, 10) < today || s.slice(0, 10) > until) return null;
    let title = String(v.SUMMARY || '').replace(/^\[[A-Z]\]\s*/, '').replace(/\s+/g, ' ').trim();
    const before = title.split(/\s(?:vs\.?|versus|v\.)\s/i)[0];
    if (before === title || /\sat\s/i.test(before)) return null; // home or neutral-site games only
    const loc = String(v.LOCATION || '').replace(/\s*\/\s*/g, ', ').trim();
    if (!NYC_PLACE.test(loc)) return null;
    let venue, city;
    const paren = loc.match(/^(.*?)\s*\((.*)\)\s*$/);
    if (paren) [city, venue] = NYC_PLACE.test(paren[1]) && !NYC_PLACE.test(paren[2]) ? [paren[1], paren[2]] : [paren[2], paren[1]];
    else { const parts = loc.split(/\s*,\s*/); city = parts.slice(0, 2).join(', '); venue = parts.length > 2 ? parts.slice(2).join(', ') : parts[0]; }
    if (src.long) title = title.replace(src.long, src.short || src.name);
    if (src.short && !title.startsWith(src.short)) title = `${src.short} ${title}`;
    const tix = String(v.DESCRIPTION || '').match(/Tickets:\s*(https?:\/\/\S+)/i)?.[1];
    return {
      title: title.replace(/\s+/g, ' '),
      start: s, allDay: v.DTSTART.allDay,
      venue, address: `${venue}, ${city}`,
      borough: (CITY_BORO.find(([re]) => re.test(city)) || [])[1],
      url: tix || String(v.URL || '').replace(/&amp;/g, '&'),
      desc: `${src.name} home game`,
      tags: ['College sports'],
      hintCats: ['sports'],
    };
  }).filter(Boolean);
}

/* NYC Open Data farmers markets: a yearly list of markets with their days and hours. We turn it into dated visits. */
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
function parseHour(t) {
  const m = String(t).toLowerCase().replace(/\./g, '').match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|noon)?/);
  if (!m) return null;
  let h = +m[1]; const ap = m[3];
  if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${m[2] || '00'}`;
}
async function nycMarkets(src, ctx) {
  const rows = await ctx.fetchJson(`https://data.cityofnewyork.us/resource/${src.dataset}.json?$limit=5000`);
  const year = rows.reduce((m, r) => Math.max(m, +r.year || 0), 0);
  const today = nowNy().slice(0, 10);
  const days = Math.min(ctx.daysAhead, src.daysAhead || 14);
  const out = [];
  for (const r of rows.filter(r => +r.year === year)) {
    const yearRound = /^yes/i.test(r.open_year_round || '');
    const yrDays = (String(r.open_year_round).match(/\(([^)]+)\)/) || [])[1];
    const [from, to] = String(r.hoursoperations || '').split(/\s*[-–]\s*/);
    const st = parseHour(from), en = parseHour(to);
    if (!st) continue;
    for (let i = 0; i < days; i++) {
      const d = addDays(today, i);
      const md = d.slice(5);
      const inSeason = md >= '06-01' && md <= '11-22';
      if (!inSeason && !yearRound) continue;
      const dayList = String(!inSeason && yrDays ? yrDays : r.daysoperation || '').toLowerCase();
      const wd = DAYS[new Date(`${d}T12:00:00Z`).getUTCDay()];
      if (!dayList.includes(wd)) continue;
      out.push({
        title: titleCase(r.marketname || 'Farmers Market'),
        start: `${d}T${st}`, end: en ? `${d}T${en}` : null,
        venue: titleCase(r.marketname || ''), address: r.streetaddress, borough: r.borough,
        lat: r.latitude ? +(+r.latitude).toFixed(5) : undefined, lon: r.longitude ? +(+r.longitude).toFixed(5) : undefined,
        desc: `Farmers market with local produce.${/yes/i.test(r.accepts_ebt || '') ? ' Accepts SNAP/EBT.' : ''}`,
        tags: ['Farmers market'], hintCats: ['food', 'markets'], free: true,
      });
    }
  }
  return out;
}

export const EVENT_ADAPTERS = { socrata, ticketmaster, seatgeek, 'rss-events': rssEvents, ics, tribe, localist, sidearm, 'nyc-markets': nycMarkets };

/* ---------------- Editorial headlines (title + link only) ---------------- */

const EVENTY = /\b(things to do|this weekend|weekend|events|festivals?|concerts?|shows?|markets?|holiday lights|exhibits?|exhibitions?|parades?|fairs?|museums?|live music|food|art|guide|best|where to|tickets|lineup|pop.?ups?|comedy|film|theaters?|broadway|free)\b/i;
const NEWSY_BAD = /\b(dead|killed|murder|shooting|stabbed|police|arrest|charged|crash|fire|lawsuit|sued|indicted|court|council|mayor|budget|cuts?|strike|layoffs?)\b/i;

export async function news(src, ctx) {
  const items = parseRSS(await ctx.fetchText(src.url));
  const weekAgo = Date.now() - 8 * 864e5;
  return items
    .filter(it => it.title && it.link && EVENTY.test(it.title) && !NEWSY_BAD.test(it.title))
    .map(it => ({ title: cleanText(it.title, 120), url: it.link, date: it.pubDate ? new Date(it.pubDate).toISOString() : null, source: src.name, image: it.image || '' }))
    .filter(it => !it.date || Date.parse(it.date) > weekAgo)
    .slice(0, 6);
}
