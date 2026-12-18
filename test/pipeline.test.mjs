import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseICS, parseRSS } from '../scripts/lib/parsers.mjs';
import { boroughFromZip, boroughFromCoords, boroughFromText, finalize, dedupe, inNyc } from '../scripts/lib/normalize.mjs';
import { normTime } from '../scripts/lib/util.mjs';
import { MAPPERS } from '../scripts/lib/sources.mjs';
import * as core from '../src/core.js';

test('time normalisation keeps NY local time', () => {
  assert.equal(normTime('2026-12-19T19:30:00.000'), '2026-12-19T19:30');
  assert.equal(normTime('2026-12-20T00:30:00Z'), '2026-12-19T19:30');      // EST = UTC-5
  assert.equal(normTime('2026-07-04T23:00:00Z'), '2026-07-04T19:00');      // EDT = UTC-4
  assert.equal(normTime('2026-12-19'), '2026-12-19T00:00');
});

test('ICS parser handles TZID, UTC, all-day and folded lines', () => {
  const ics = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:Long title that is\r\n  folded\r\nDTSTART;TZID=America/New_York:20261219T180000\r\nLOCATION:Hall\\, Room 1\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:UTC one\r\nDTSTART:20261220T010000Z\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:All day\r\nDTSTART;VALUE=DATE:20261221\r\nEND:VEVENT\r\nEND:VCALENDAR';
  const [a, b, c] = parseICS(ics);
  assert.equal(a.SUMMARY, 'Long title that is folded');
  assert.equal(a.DTSTART.t, '2026-12-19T18:00');
  assert.equal(a.LOCATION, 'Hall, Room 1');
  assert.equal(b.DTSTART.t, '2026-12-19T20:00');
  assert.equal(c.DTSTART.allDay, true);
});

test('RSS parser reads LiveWhale and georss fields', () => {
  const [it] = parseRSS('<rss><channel><item><title><![CDATA[Talk & Tea]]></title><link>https://x.edu/e/1</link><pubDate>Sat, 19 Dec 2026 23:00:00 GMT</pubDate><georss:featurename>Kimmel</georss:featurename><georss:point>40.73 -73.99</georss:point><livewhale:categories>Free|Open to the Public</livewhale:categories></item></channel></rss>');
  assert.equal(it.title, 'Talk & Tea');
  assert.equal(it.location, 'Kimmel');
  assert.deepEqual(it.categories, ['Free', 'Open to the Public']);
});

test('borough detection', () => {
  assert.equal(boroughFromZip('11211'), 'Brooklyn');
  assert.equal(boroughFromZip('10451'), 'Bronx');
  assert.equal(boroughFromZip('11101'), 'Queens');
  assert.equal(boroughFromZip('10301'), 'Staten Island');
  assert.equal(boroughFromZip('10001'), 'Manhattan');
  assert.equal(boroughFromZip('07030'), null);
  assert.equal(boroughFromCoords(40.7829, -73.9654), 'Manhattan');   // Central Park
  assert.equal(boroughFromCoords(40.6602, -73.969), 'Brooklyn');     // Prospect Park
  assert.equal(boroughFromCoords(40.8296, -73.9262), 'Bronx');       // Yankee Stadium
  assert.equal(boroughFromCoords(40.7571, -73.8458), 'Queens');      // Citi Field
  assert.equal(boroughFromCoords(40.6437, -74.0736), 'Staten Island'); // St. George
  assert.equal(inNyc(40.7334, -74.1713), false);                     // Newark
  assert.equal(inNyc(40.7440, -74.0324), false);                     // Hoboken
  assert.equal(boroughFromText('Live at Brooklyn Steel, Williamsburg'), 'Brooklyn');
});

test('events outside NYC are dropped, NYC ones are classified', () => {
  const src = { id: 't', name: 'Test' };
  assert.equal(finalize({ title: 'Show', start: '2026-12-19T20:00', zip: '07105', venue: 'Prudential Center' }, src), null);
  const e = finalize({ title: 'Free Jazz Concert for Families', start: '2026-12-19T15:00', zip: '11215', venue: 'Park' }, src);
  assert.equal(e.borough, 'Brooklyn');
  assert.ok(e.cats.includes('music'));
  assert.ok(e.cats.includes('kids'));
  assert.equal(e.free, true);
  const g = finalize({ title: 'Gluten-free baking class', start: '2026-12-19T15:00', zip: '10001', desc: 'Tickets $40' }, src);
  assert.equal(g.free, false);
});

test('NYC Parks and permit mappers', () => {
  const p = MAPPERS.parks({ title: 'Birding', starttime: '2026-12-19T08:00:00.000', parkids: 'X092', parknames: 'Van Cortlandt Park', coordinates: '40.898, -73.885', categories: 'Nature | Birding', location: 'Lake (in Van Cortlandt Park)' });
  assert.equal(p.borough, 'Bronx');
  assert.equal(p.address, 'Lake');
  assert.equal(p.free, true);
  assert.equal(MAPPERS.permits({ event_name: 'YOUTH SOCCER', event_type: 'Sport - Youth' }), null);
  const m = MAPPERS.permits({ event_name: 'ARTHUR AVENUE WINTER FESTIVAL', event_type: 'Street Event', event_borough: 'Bronx', event_location: 'ARTHUR AVENUE between EAST 187 STREET and CRESCENT AVENUE', start_date_time: '2026-12-19T11:00:00.000' });
  assert.equal(m.title, 'Arthur Avenue Winter Festival');
  assert.equal(m.address, 'Arthur Avenue between East 187 Street and Crescent Avenue');
});

test('dedupe keeps the richer copy', () => {
  const a = { title: 'The Velvet Hours', start: '2026-12-19T20:00' };
  const b = { title: 'Velvet Hours', start: '2026-12-19T20:30', image: 'https://x/y.jpg', url: 'https://x' };
  const out = dedupe([a, b]);
  assert.equal(out.length, 1);
  assert.equal(out[0].image, 'https://x/y.jpg');
});

test('when filters', () => {
  const now = '2026-12-18T17:15'; // a Friday
  const ev = (s, extra = {}) => ({ s, ...extra });
  assert.ok(core.matchesWhen(ev('2026-12-18T19:00'), 'tonight', now));
  assert.ok(!core.matchesWhen(ev('2026-12-18T10:00'), 'today', now));            // already over
  assert.ok(core.matchesWhen(ev('2026-12-18T16:30'), 'now', now));               // started 45 min ago
  assert.ok(core.matchesWhen(ev('2026-12-19T12:00'), 'weekend', now));
  assert.ok(core.matchesWhen(ev('2026-12-20T12:00'), 'weekend', now));
  assert.ok(!core.matchesWhen(ev('2026-12-21T12:00'), 'weekend', now));
  assert.ok(core.matchesWhen(ev('2026-12-10T00:00', { e: '2027-01-05T23:59', a: 1 }), 'today', now)); // ongoing exhibition
  assert.ok(core.matchesWhen(ev('2026-12-24T12:00'), 'week', now));
  assert.ok(!core.matchesWhen(ev('2026-12-26T12:00'), 'week', now));
  // Monday: weekend means the coming Fri evening..Sun
  assert.ok(!core.matchesWhen(ev('2026-12-25T12:00'), 'weekend', '2026-12-21T09:00'));
  assert.ok(core.matchesWhen(ev('2026-12-25T19:00'), 'weekend', '2026-12-21T09:00'));
});
