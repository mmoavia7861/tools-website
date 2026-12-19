import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeWifiString, buildWifiPayload, buildVCardPayload, validateUrl, buildWhatsAppPayload, buildEmailPayload, buildPhonePayload, buildSmsPayload, buildGeoPayload, parseCoordinates, buildEventPayload, validatePhone, validateEmail } from './qr';

test('escapeWifiString properly escapes colons, semicolons, backslashes and commas', () => {
  assert.equal(escapeWifiString('My:Home;Network\\With,Special"Chars'), 'My\\:Home\\;Network\\\\With\\,Special\\"Chars');
  assert.equal(escapeWifiString('StandardNet'), 'StandardNet');
  assert.equal(escapeWifiString(''), '');
});

test('buildWifiPayload generates correct WPA payload', () => {
  const result = buildWifiPayload({
    ssid: 'RankNova_Guest',
    password: 'p@ss:word;123',
    encryption: 'WPA',
    hidden: false
  });
  assert.equal(result, 'WIFI:T:WPA;S:RankNova_Guest;P:p@ss\\:word\\;123;;');
});

test('buildWifiPayload handles open networks without password', () => {
  const result = buildWifiPayload({
    ssid: 'FreeAirportWifi',
    encryption: 'nopass',
    hidden: true
  });
  assert.equal(result, 'WIFI:T:nopass;S:FreeAirportWifi;H:true;;');
});

test('buildVCardPayload generates standard compliant vCard 3.0', () => {
  const result = buildVCardPayload({
    firstName: 'Nova',
    lastName: 'Engineer',
    organization: 'RankNova Tools',
    title: 'Lead Architect',
    phone: '+1-555-0199',
    email: 'nova@ranknova.test',
    website: 'https://ranknova.test'
  });

  assert.ok(result.includes('BEGIN:VCARD'));
  assert.ok(result.includes('VERSION:3.0'));
  assert.ok(result.includes('FN:Nova Engineer'));
  assert.ok(result.includes('N:Engineer;Nova;;;'));
  assert.ok(result.includes('ORG:RankNova Tools'));
  assert.ok(result.includes('TITLE:Lead Architect'));
  assert.ok(result.includes('TEL;TYPE=CELL:+1-555-0199'));
  assert.ok(result.includes('EMAIL;TYPE=INTERNET:nova@ranknova.test'));
  assert.ok(result.includes('URL:https://ranknova.test'));
  assert.ok(result.includes('END:VCARD'));
});

test('validateUrl validates http and https URLs and rejects invalid protocols', () => {
  const validHttps = validateUrl('https://example.com/path?q=1');
  assert.equal(validHttps.valid, true);
  assert.equal(validHttps.formatted, 'https://example.com/path?q=1');

  const autoHttps = validateUrl('example.com');
  assert.equal(autoHttps.valid, true);
  assert.equal(autoHttps.formatted, 'https://example.com/');

  const invalidScheme = validateUrl('ftp://secret-server.local');
  assert.equal(invalidScheme.valid, false);

  const javascriptScheme = validateUrl('javascript:alert(1)');
  assert.equal(javascriptScheme.valid, false);

  const empty = validateUrl('   ');
  assert.equal(empty.valid, false);
});

test('buildWhatsAppPayload makes a wa.me link with encoded message', () => {
  assert.equal(buildWhatsAppPayload('+92 315 1234567', 'Hello there!'),
    'https://wa.me/923151234567?text=Hello%20there!');
  assert.equal(buildWhatsAppPayload('0044 20 7946 0958'), 'https://wa.me/442079460958');
});

test('buildEmailPayload encodes subject and body', () => {
  assert.equal(buildEmailPayload('a@example.com', 'Hi there', 'Line 1'),
    'mailto:a@example.com?subject=Hi+there&body=Line+1');
  assert.equal(buildEmailPayload('a@example.com'), 'mailto:a@example.com');
});

test('phone and SMS payloads use tel: and SMSTO formats', () => {
  assert.equal(buildPhonePayload('+1 (555) 000-1234'), 'tel:+15550001234');
  assert.equal(buildSmsPayload('+1 555 000 1234', 'Hello'), 'SMSTO:+15550001234:Hello');
  assert.equal(buildSmsPayload('+1 555 000 1234'), 'SMSTO:+15550001234');
});

test('geo payload and coordinate parsing', () => {
  assert.equal(buildGeoPayload('33.7294', '73.0931'), 'geo:33.7294,73.0931');
  assert.equal(buildGeoPayload('33.7294', '73.0931', 'Our Shop'),
    'geo:33.7294,73.0931?q=33.7294,73.0931(Our%20Shop)');
  assert.deepEqual(parseCoordinates('33.7294, 73.0931'), { lat: 33.7294, lng: 73.0931 });
  assert.deepEqual(parseCoordinates('https://www.google.com/maps/@33.7294,73.0931,17z'),
    { lat: 33.7294, lng: 73.0931 });
  assert.equal(parseCoordinates('not coordinates'), null);
  assert.equal(parseCoordinates('999, 999'), null);
});

test('buildEventPayload makes a VEVENT with escaped text', () => {
  const result = buildEventPayload({
    title: 'Launch; Party', start: '2027-01-15T18:30', end: '2027-01-15T21:00',
    location: 'Hall A, City', description: 'Bring ID'
  });
  assert.ok(result.includes('BEGIN:VEVENT'));
  assert.ok(result.includes('SUMMARY:Launch\\; Party'));
  assert.ok(result.includes('DTSTART:20270115T183000'));
  assert.ok(result.includes('DTEND:20270115T210000'));
  assert.ok(result.includes('LOCATION:Hall A\\, City'));
  assert.ok(result.includes('END:VEVENT'));
});

test('validatePhone and validateEmail reject empty/invalid input', () => {
  assert.equal(validatePhone('').valid, false);
  assert.equal(validatePhone('123').valid, false);
  assert.equal(validatePhone('+92 315 1234567').valid, true);
  assert.equal(validateEmail('').valid, false);
  assert.equal(validateEmail('not-an-email').valid, false);
  assert.equal(validateEmail('name@example.com').valid, true);
});
