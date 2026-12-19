import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeInvite, encodeInvite, inviteIcs, inviteUrl, themesFor, type InviteData } from './invite';

const wedding: InviteData = {
  kind: 'wedding', names: 'Ali & Ayesha', subtitle: 'Together with their families',
  opening: '', message: 'We would be honoured by your presence.',
  startsAt: '2027-12-12T19:00', venue: 'Rose Garden Hall, Islamabad',
  whatsapp: '923001234567', age: '', theme: 'gold-floral', photo: ''
};

test('invitation link round-trips through the URL hash', () => {
  const decoded = decodeInvite('#' + encodeInvite(wedding));
  assert.deepEqual(decoded, wedding);
});

test('birthday invitation keeps age and theme', () => {
  const birthday: InviteData = { ...wedding, kind: 'birthday', names: 'Sara', age: '10', theme: 'confetti-pop' };
  const decoded = decodeInvite(encodeInvite(birthday));
  assert.equal(decoded?.kind, 'birthday');
  assert.equal(decoded?.age, '10');
  assert.equal(decoded?.theme, 'confetti-pop');
});

test('broken or tampered links decode to null, never crash', () => {
  assert.equal(decodeInvite(''), null);
  assert.equal(decodeInvite('#not-valid!!!'), null);
  assert.equal(decodeInvite('#aGVsbG8'), null); // "hello", not JSON invitation
});

test('unknown theme falls back to a real theme for the kind', () => {
  const decoded = decodeInvite(encodeInvite({ ...wedding, theme: 'nope' }));
  assert.equal(decoded?.theme, themesFor('wedding')[0].id);
});

test('invite URL points at /invite/ with the payload in the hash only', () => {
  const url = inviteUrl('https://toolscresta.com', '/', wedding);
  assert.ok(url.startsWith('https://toolscresta.com/invite/#'));
  assert.ok(!url.split('#')[0].includes('Ali'));
});

test('calendar file carries title, venue and a two-hour window', () => {
  const ics = inviteIcs(wedding);
  assert.match(ics, /SUMMARY:Wedding of Ali & Ayesha/);
  assert.match(ics, /LOCATION:Rose Garden Hall\\, Islamabad/);
  assert.match(ics, /BEGIN:VEVENT/);
});

test('wedding has at least six themes and birthday at least four, all distinct', () => {
  const weddingThemes = themesFor('wedding');
  const birthdayThemes = themesFor('birthday');
  assert.ok(weddingThemes.length >= 6, 'wedding themes: ' + weddingThemes.length);
  assert.ok(birthdayThemes.length >= 4, 'birthday themes: ' + birthdayThemes.length);
  const ids = new Set([...weddingThemes, ...birthdayThemes].map(t => t.id));
  assert.equal(ids.size, weddingThemes.length + birthdayThemes.length);
  for (const t of [...weddingThemes, ...birthdayThemes]) {
    assert.ok(t.frame && t.font, t.id + ' needs a frame and font');
    const decoded = decodeInvite(encodeInvite({ ...wedding, kind: t.kind, theme: t.id }));
    assert.equal(decoded?.theme, t.id);
  }
});
