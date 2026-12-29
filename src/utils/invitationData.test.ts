import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENTS, MUSIC_LIBRARY, THEMES, calendarLinks, defaultInvitation, mapsLink,
  rsvpCsv, sanitizeInvitation,
} from '../invitation/data';

test('themes and event defaults cover every event', () => {
  assert.ok(THEMES.length >= 8);
  for (const ev of EVENTS) {
    assert.ok(THEMES.some(t => t.id === ev.theme), ev.id + ' theme exists');
    assert.ok(MUSIC_LIBRARY.some(t => t.category === ev.musicCategory), ev.id + ' music category exists');
  }
});

test('music library entries carry license records', () => {
  assert.ok(MUSIC_LIBRARY.length >= 20);
  for (const track of MUSIC_LIBRARY) {
    assert.ok(track.source && track.license, track.id);
    if (track.kind === 'mp3') assert.ok(track.url, track.id + ' mp3 needs url');
  }
});

test('sanitize rejects missing names/date and strips unsafe values', () => {
  assert.equal(sanitizeInvitation({}), null);
  assert.equal(sanitizeInvitation({ names: 'A & B', dateISO: 'not-a-date' }), null);
  const clean = sanitizeInvitation({
    ...defaultInvitation(),
    names: 'Ayesha & Bilal',
    dateISO: '2027-02-14T19:00',
    mapsUrl: 'javascript:alert(1)',
    customColor: 'red',
    musicId: 'copyrighted-song',
    photos: ['data:text/html;base64,AAAA', 'data:image/jpeg;base64,/9j/abc='],
  });
  assert.ok(clean);
  assert.equal(clean.mapsUrl, '');
  assert.equal(clean.customColor, '');
  assert.equal(clean.musicId, 'none');
  assert.equal(clean.photos.length, 1);
});

test('calendar links and maps link are well formed', () => {
  const inv = {
    ...defaultInvitation(),
    names: 'Ayesha & Bilal',
    dateISO: '2027-02-14T19:00',
    venueName: 'Pearl Hall',
    venueAddress: 'Main Boulevard, Lahore',
  };
  const cal = calendarLinks(inv, 'abc123xyz0');
  assert.match(cal.google, /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/);
  assert.match(cal.ics, /BEGIN:VEVENT/);
  assert.match(cal.ics, /UID:abc123xyz0@toolscresta\.com/);
  assert.match(mapsLink(inv), /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
});

test('rsvp csv escapes quotes', () => {
  const csv = rsvpCsv([{ name: 'Ali "Bhai"', attending: true, guests: 2, message: 'Mubarak!', at: 0 }]);
  assert.match(csv, /"Ali ""Bhai""",Yes,2,"Mubarak!"/);
});
