// Offline sample responses, shaped exactly like each real API, so `npm run build:demo`
// exercises every adapter without the internet. Dates are generated relative to today.
// The events are made-up examples for previewing the design, not real listings.
import { nowNy, addDays } from '../scripts/lib/util.mjs';

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const pad = n => String(n).padStart(2, '0');
const today = nowNy().slice(0, 10);
const day = n => addDays(today, n);

const PARKS = [
  ['M010', 'Central Park', '40.78280, -73.96530'], ['B073', 'Prospect Park', '40.66020, -73.96900'], ['Q099', 'Flushing Meadows Corona Park', '40.74000, -73.84000'],
  ['X092', 'Van Cortlandt Park', '40.89800, -73.88500'], ['R012', 'Clove Lakes Park', '40.61900, -74.11300'], ['M098', 'Riverside Park', '40.80100, -73.97000'],
  ['B058', 'McCarren Park', '40.72030, -73.95120'], ['Q005', 'Astoria Park', '40.77980, -73.92220'], ['X039', 'Pelham Bay Park', '40.86500, -73.80800'],
  ['M071', 'Washington Square Park', '40.73080, -73.99750'], ['B210', 'Fort Greene Park', '40.69130, -73.97540'], ['R046', 'Conference House Park', '40.50300, -74.25200'],
];
const PARK_EVENTS = [
  ['Birding for Beginners with the Urban Park Rangers', 'Nature | Birding | Urban Park Rangers | Best for Kids'],
  ['Shape Up NYC: Zumba', 'Fitness | Shape Up NYC | Free Summer Exercise'],
  ['Storytime Under the Trees', 'Best for Kids | Education | Reading'],
  ['Outdoor Movie Night: Family Classic', 'Film | Movies Under the Stars | Best for Kids'],
  ['Free Yoga on the Lawn', 'Fitness | Yoga'],
  ['Jazz in the Park', 'Concerts | Music | Arts, Culture & Fun'],
  ["It's My Park: Leaf Cleanup", "Volunteer | It's My Park"],
  ['Kids Arts & Crafts Workshop', 'Art | Best for Kids | Arts, Culture & Fun'],
  ['Historic Walking Tour', 'History | Tours | Urban Park Rangers'],
  ['Learn to Ice Skate', 'Fitness | Best for Kids | Winter'],
  ['Stargazing with the Amateur Astronomers', 'Nature | Science | Astronomy'],
  ['Tai Chi for Seniors', 'Fitness | Seniors'],
  ['Holiday Tree Lighting', 'Holiday | Arts, Culture & Fun | Best for Kids'],
  ['Chess in the Park', 'Games | Recreation'],
];

function parksRows() {
  const rows = [];
  for (let d = 0; d < 14; d++) for (let k = 0; k < 9; k++) {
    const [pid, pname, coords] = pick(PARKS);
    const [title, cats] = pick(PARK_EVENTS);
    const h = 7 + Math.floor(rnd() * 13);
    rows.push({
      title, guid: String(2300000 + rows.length), link: 'https://www.nycgovparks.org/events',
      description: `<p>Join NYC Parks at ${pname} for ${title.toLowerCase()}. All ages and skill levels welcome &amp; no registration needed.</p>`,
      parkids: pid, parknames: pname, starttime: `${day(d)}T${pad(h)}:00:00.000`, endtime: `${day(d)}T${pad(h + 2)}:00:00.000`,
      location: `Great Lawn (in ${pname})`, categories: cats, coordinates: coords,
    });
  }
  return rows;
}

const PERMITS = [
  ['GREENMARKET UNION SQUARE', 'Farmers Market', 'Manhattan', 'Union Square Park: North Plaza'],
  ['GROWNYC @ BARTEL-PRITCHARD', 'Farmers Market', 'Brooklyn', 'Prospect Park: Bartel Pritchard Lot'],
  ['ASTORIA HOLIDAY STREET FAIR', 'Street Event', 'Queens', '31 STREET between DITMARS BOULEVARD and 23 AVENUE'],
  ['ARTHUR AVENUE WINTER FESTIVAL', 'Street Event', 'Bronx', 'ARTHUR AVENUE between EAST 187 STREET and CRESCENT AVENUE'],
  ['ST. GEORGE WINTER MARKET', 'Plaza Partner Event', 'Staten Island', 'St. George Plaza'],
  ['YOUTH SOCCER PRACTICE', 'Sport - Youth', 'Queens', "St. Michael's Playground"],
  ['HARLEM WEEK HOLIDAY BLOCK PARTY', 'Street Event', 'Manhattan', 'WEST 135 STREET between LENOX AVENUE and 7 AVENUE'],
  ['DUMBO OPEN STREET: WATER ST', 'Open Street Partner Event', 'Brooklyn', 'WATER STREET between MAIN STREET and ADAMS STREET'],
];
function permitRows() {
  const rows = [];
  for (let d = 0; d < 14; d++) for (const [name, type, boro, loc] of PERMITS) {
    if (rnd() < 0.55) continue;
    rows.push({ event_id: String(970000 + rows.length), event_name: name, start_date_time: `${day(d)}T${type === 'Farmers Market' ? '08' : '11'}:00:00.000`, end_date_time: `${day(d)}T${type === 'Farmers Market' ? '17' : '19'}:00:00.000`, event_agency: 'Street Activity Permit Office', event_type: type, event_borough: boro, event_location: loc, street_closure_type: type === 'Street Event' ? 'Full Street Closure' : 'N/A' });
  }
  return rows;
}

const VENUES = [
  ['Madison Square Garden', '4 Pennsylvania Plaza', '10001', 40.7505, -73.9934], ['Barclays Center', '620 Atlantic Ave', '11217', 40.6826, -73.9754],
  ['Brooklyn Steel', '319 Frost St', '11222', 40.7193, -73.9387], ['Beacon Theatre', '2124 Broadway', '10023', 40.7805, -73.9812],
  ['Comedy Cellar', '117 MacDougal St', '10012', 40.7302, -74.0005], ['Forest Hills Stadium', '1 Tennis Pl', '11375', 40.7195, -73.8467],
  ['Kings Theatre', '1027 Flatbush Ave', '11226', 40.6461, -73.9576], ['Yankee Stadium', '1 E 161st St', '10451', 40.8296, -73.9262],
  ['St. George Theatre', '35 Hyatt St', '10301', 40.6419, -74.0776], ['Radio City Music Hall', '1260 6th Ave', '10020', 40.76, -73.98],
  ['Lincoln Center', '10 Lincoln Center Plaza', '10023', 40.7725, -73.9835], ['Apollo Theater', '253 W 125th St', '10027', 40.81, -73.95],
];
const ACTS = [
  ['Midnight Harbor: Winter Tour', 'Music', 'Rock'], ['The Velvet Hours', 'Music', 'Jazz'], ['Knicks vs. Celtics', 'Sports', 'Basketball'],
  ['Brooklyn Nets vs. Heat', 'Sports', 'Basketball'], ['Stand-Up Showcase: Late Set', 'Arts & Theatre', 'Comedy'], ['The Nutcracker', 'Arts & Theatre', 'Dance'],
  ['Disney On Ice', 'Family', 'Family'], ['Neon Garden DJ Night', 'Music', 'Dance/Electronic'], ['NY Philharmonic: Holiday Brass', 'Music', 'Classical'],
  ['Rangers vs. Devils', 'Sports', 'Hockey'], ['Hip-Hop Legends Live', 'Music', 'Hip-Hop/Rap'], ['Magic for Kids Matinee', 'Arts & Theatre', "Children's Theatre"],
  ['Indie Film Night: Shorts Program', 'Film', 'Drama'], ['Salsa Saturdays', 'Music', 'Latin'],
];
function tmPage(url) {
  const events = [];
  const from = new URL(url).searchParams.get('startDateTime').slice(0, 10);
  for (let d = 0; d < 14; d++) for (let k = 0; k < 6; k++) {
    if (day(d) < from || day(d) >= addDays(from, 3)) continue;
    const [name, seg, genre] = pick(ACTS);
    const [vn, addr, zip, lat, lon] = pick(VENUES);
    const min = rnd() < 0.15 ? 0 : 25 + Math.floor(rnd() * 120);
    events.push({
      name, url: 'https://www.ticketmaster.com/', images: [],
      dates: { start: { localDate: day(d), localTime: `${pad(18 + Math.floor(rnd() * 4))}:${pick(['00', '30'])}:00` } },
      classifications: [{ segment: { name: seg === 'Family' ? 'Miscellaneous' : seg }, genre: { name: genre }, family: seg === 'Family' }],
      priceRanges: [{ min, max: min + 80 }],
      _embedded: { venues: [{ name: vn, postalCode: zip, city: { name: 'New York' }, state: { stateCode: 'NY' }, address: { line1: addr }, location: { latitude: String(lat), longitude: String(lon) } }] },
    });
  }
  if (from !== today) return { _embedded: { events }, page: { totalPages: 1 } };
  events.push({ name: 'Parking: Knicks vs. Celtics', url: 'https://www.ticketmaster.com/', dates: { start: { localDate: day(1), localTime: '19:30:00' } }, _embedded: { venues: [{ name: 'MSG Garage', postalCode: '10001' }] } });
  events.push({ name: 'Out of town show', url: 'https://www.ticketmaster.com/', dates: { start: { localDate: day(2), localTime: '20:00:00' } }, _embedded: { venues: [{ name: 'Prudential Center', postalCode: '07105', location: { latitude: '40.7334', longitude: '-74.1713' } }] } });
  return { _embedded: { events }, page: { totalPages: 1 } };
}

function nyuRss() {
  const items = [];
  const talks = ['Author Talk: Cities After Dark', 'Public Lecture: The Science of Sleep', 'Gallery Opening: Student Printmaking', 'Panel: The Future of NYC Transit', 'Students-only Study Break'];
  for (let d = 0; d < 10; d++) {
    const t = pick(talks);
    const dt = new Date(`${day(d)}T23:00:00Z`).toUTCString();
    items.push(`<item><title>${t}</title><link>https://events.nyu.edu/</link><pubDate>${dt}</pubDate><description><![CDATA[<p>A free evening event at NYU, open to the public.</p>]]></description><georss:featurename>NYU Kimmel Center, 60 Washington Sq S</georss:featurename><georss:point>40.7298 -73.9973</georss:point><livewhale:categories>${t.startsWith('Students') ? 'Students' : 'Open to the Public|Free'}</livewhale:categories></item>`);
  }
  items.push(`<item><title>Final Exam Period</title><link>https://events.nyu.edu/</link><pubDate>${new Date(`${day(0)}T05:00:00Z`).toUTCString()}</pubDate><livewhale:all_day>1</livewhale:all_day><livewhale:categories>Open to the Public</livewhale:categories></item>`);
  return `<?xml version="1.0"?><rss version="2.0" xmlns:georss="http://www.georss.org/georss" xmlns:livewhale="https://www.livewhale.com/ns/rss/"><channel>${items.join('')}</channel></rss>`;
}

function csiIcs() {
  const ev = [];
  const titles = ['Winter Concert: CSI Chorus', 'Planetarium Night', 'Community Coat Drive', 'Career Fair'];
  for (let d = 0; d < 12; d += 2) {
    const t = pick(titles); const ds = day(d).replace(/-/g, '');
    ev.push(`BEGIN:VEVENT\r\nUID:csi-${d}\r\nDTSTAMP:20260101T000000Z\r\nDTSTART;TZID=America/New_York:${ds}T180000\r\nDTEND;TZID=America/New_York:${ds}T200000\r\nSUMMARY:${t}\r\nLOCATION:Center for the Arts\\n2800 Victory Boulevard\\, Staten Island NY 10314\r\nDESCRIPTION:Free and open to the public. Details at https://www.csi.cuny.edu/\r\nEND:VEVENT`);
  }
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:demo\r\n${ev.join('\r\n')}\r\nEND:VCALENDAR\r\n`;
}

function tribeJson(host) {
  const events = [];
  const titles = host.includes('downtownbrooklyn')
    ? ['Holiday Lights Pop-Up Market', 'Live Music at the Plaza', 'Kids Gingerbread Workshop', 'Winter Restaurant Week Tasting']
    : ['Lecture: Shakespeare in Brooklyn', 'Faculty Jazz Ensemble', 'Open Studio Night'];
  for (let d = 0; d < 14; d += 3) {
    const t = pick(titles);
    events.push({ title: t, url: host + '/events/', start_date: `${day(d)} 17:30:00`, end_date: `${day(d)} 20:00:00`, all_day: false, description: `<p>${t}. Everyone welcome.</p>`, image: false, cost: rnd() < .6 ? 'Free' : '$15', cost_details: { values: [] }, venue: host.includes('downtownbrooklyn') ? { venue: 'Albee Square', address: '1 Albee Sq', city: 'Brooklyn', zip: '11201' } : [], categories: [], tags: [] });
  }
  // a multi-day exhibition that started last week
  events.push({ title: 'Winter Windows Art Walk', url: host + '/events/', start_date: `${addDays(today, -5)} 00:00:00`, end_date: `${day(20)} 23:59:00`, all_day: true, description: 'Storefront art installations all along Fulton Street.', image: false, cost: 'Free', venue: [], categories: [{ name: 'Art' }], tags: [] });
  return { events, total_pages: 1 };
}

const NEWS = `<?xml version="1.0"?><rss version="2.0"><channel>
<item><title>Best things to do in NYC this weekend</title><link>https://gothamist.com/</link><pubDate>${new Date().toUTCString()}</pubDate></item>
<item><title>Where to see holiday lights in all five boroughs</title><link>https://gothamist.com/</link><pubDate>${new Date().toUTCString()}</pubDate></item>
<item><title>Subway delays expected on the L line</title><link>https://gothamist.com/</link><pubDate>${new Date().toUTCString()}</pubDate></item>
<item><title>Free museum days this month</title><link>https://gothamist.com/</link><pubDate>${new Date().toUTCString()}</pubDate></item>
</channel></rss>`;

export function fixtureFor(url) {
  if (url.includes('w3wp-dpdi')) return JSON.stringify(parksRows());
  if (url.includes('tvpp-9vvx')) return JSON.stringify(permitRows());
  if (url.includes('ticketmaster.com')) return JSON.stringify(tmPage(url));
  if (url.includes('events.nyu.edu')) return nyuRss();
  if (url.includes('csi.cuny.edu')) return csiIcs();
  if (url.includes('wp-json/tribe')) return JSON.stringify(tribeJson(new URL(url).origin));
  if (url.includes('gothamist.com/feed')) return NEWS;
  return null; // everything else "fails", which also tests that one broken source can't break the build
}
