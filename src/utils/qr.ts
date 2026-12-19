/**
 * QR Code payload formatting and validation utilities.
 * Client-side only. Never transmits user data or URLs to remote servers.
 */

export interface WifiPayload {
  ssid: string;
  password?: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden?: boolean;
}

export interface VCardPayload {
  firstName: string;
  lastName?: string;
  organization?: string;
  title?: string;
  phone?: string;
  email?: string;
  website?: string;
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
}

/**
 * Escapes special characters for Wi-Fi QR code strings according to ZXing specifications.
 * Backslashes, colons, semicolons, commas, and quotes must be escaped with a backslash.
 */
export function escapeWifiString(str: string): string {
  if (!str) return '';
  return str.replace(/([\\;,:"])/g, '\\$1');
}

/**
 * Builds the standard WIFI: QR payload string.
 */
export function buildWifiPayload(config: WifiPayload): string {
  const ssid = escapeWifiString(config.ssid.trim());
  const type = config.encryption;
  const pass = config.password ? escapeWifiString(config.password) : '';
  const hidden = config.hidden ? 'H:true;' : '';

  if (type === 'nopass') {
    return `WIFI:T:nopass;S:${ssid};${hidden};`;
  }
  return `WIFI:T:${type};S:${ssid};P:${pass};${hidden};`;
}

/**
 * Builds a clean vCard 3.0 payload string.
 */
export function buildVCardPayload(data: VCardPayload): string {
  const fn = [data.firstName, data.lastName].filter(Boolean).join(' ').trim();
  const n = `${data.lastName || ''};${data.firstName || ''};;;`;

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${n}`,
    `FN:${fn || 'Contact'}`
  ];

  if (data.organization) lines.push(`ORG:${data.organization.trim()}`);
  if (data.title) lines.push(`TITLE:${data.title.trim()}`);
  if (data.phone) lines.push(`TEL;TYPE=CELL:${data.phone.trim()}`);
  if (data.email) lines.push(`EMAIL;TYPE=INTERNET:${data.email.trim()}`);
  if (data.website) lines.push(`URL:${data.website.trim()}`);

  const hasAddress = data.street || data.city || data.state || data.zip || data.country;
  if (hasAddress) {
    const street = data.street || '';
    const city = data.city || '';
    const state = data.state || '';
    const zip = data.zip || '';
    const country = data.country || '';
    lines.push(`ADR;TYPE=HOME:;;${street};${city};${state};${zip};${country}`);
  }

  lines.push('END:VCARD');
  return lines.join('\n');
}

/**
 * Validates a URL for QR encoding.
 * Only accepts valid http or https protocols.
 * DOES NOT fetch or verify remote host (prevents SSRF).
 */
export function validateUrl(input: string): { valid: boolean; formatted: string; error?: string } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { valid: false, formatted: '', error: 'URL cannot be empty' };
  }

  // Check if string contains a custom URI scheme (e.g. ftp://, javascript:, mailto:, file:)
  const schemeMatch = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') {
      return { valid: false, formatted: '', error: `Unsupported protocol "${scheme}:". Only http and https are supported.` };
    }
  }

  let testUrl = trimmed;
  if (!/^https?:\/\//i.test(testUrl)) {
    testUrl = `https://${testUrl}`;
  }

  try {
    const parsed = new URL(testUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, formatted: '', error: 'Only http and https protocols are supported' };
    }
    return { valid: true, formatted: parsed.toString() };
  } catch {
    return { valid: false, formatted: '', error: 'Invalid URL format' };
  }
}

/** Normalizes a phone number to international digits (no +, spaces or dashes). */
export function normalizePhoneDigits(input: string): string {
  return input.replace(/[^\d]/g, '').replace(/^00/, '');
}

export function validatePhone(input: string): { valid: boolean; digits: string; error?: string } {
  const digits = normalizePhoneDigits(input);
  if (!digits) return { valid: false, digits, error: 'Enter a phone number with country code, e.g. +1 555 000 1234.' };
  if (digits.length < 7 || digits.length > 15) {
    return { valid: false, digits, error: 'That number looks incomplete — include the country code (7–15 digits).' };
  }
  return { valid: true, digits };
}

export function validateEmail(input: string): { valid: boolean; error?: string } {
  const trimmed = input.trim();
  if (!trimmed) return { valid: false, error: 'Enter an email address.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return { valid: false, error: 'That email address does not look valid.' };
  }
  return { valid: true };
}

/** WhatsApp click-to-chat link QR payload. */
export function buildWhatsAppPayload(phone: string, message?: string): string {
  const digits = normalizePhoneDigits(phone);
  const base = `https://wa.me/${digits}`;
  const text = message?.trim();
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/** mailto: QR payload with optional subject/body. */
export function buildEmailPayload(address: string, subject?: string, body?: string): string {
  const params = new URLSearchParams();
  if (subject?.trim()) params.set('subject', subject.trim());
  if (body?.trim()) params.set('body', body.trim());
  const query = params.toString();
  return `mailto:${address.trim()}${query ? `?${query}` : ''}`;
}

/** tel: QR payload. */
export function buildPhonePayload(phone: string): string {
  return `tel:+${normalizePhoneDigits(phone)}`;
}

/** SMS QR payload (SMSTO format understood by Android and iOS scanners). */
export function buildSmsPayload(phone: string, message?: string): string {
  const digits = normalizePhoneDigits(phone);
  const text = message?.trim();
  return text ? `SMSTO:+${digits}:${text}` : `SMSTO:+${digits}`;
}

/** geo: QR payload. Accepts coordinates or a pasted Google Maps link. */
export function buildGeoPayload(latitude: string, longitude: string, label?: string): string {
  const lat = latitude.trim();
  const lng = longitude.trim();
  const base = `geo:${lat},${lng}`;
  const name = label?.trim();
  return name ? `${base}?q=${lat},${lng}(${encodeURIComponent(name)})` : base;
}

export function parseCoordinates(input: string): { lat: number; lng: number } | null {
  const trimmed = input.trim();
  const pair = trimmed.match(/(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/);
  const atPair = trimmed.match(/@(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/);
  const match = atPair || pair;
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function escapeICalendarText(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Formats a datetime-local value (YYYY-MM-DDTHH:mm) as floating iCalendar time. */
export function formatICalendarDateTime(value: string): string | null {
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  return `${y}${mo}${d}T${h}${mi}${s || '00'}`;
}

export interface EventPayload {
  title: string;
  start: string; // datetime-local value
  end?: string;
  location?: string;
  description?: string;
}

/** iCalendar VEVENT QR payload (scanners offer "Add to calendar"). */
export function buildEventPayload(event: EventPayload): string {
  const lines = ['BEGIN:VEVENT', `SUMMARY:${escapeICalendarText(event.title.trim())}`];
  const start = formatICalendarDateTime(event.start);
  if (start) lines.push(`DTSTART:${start}`);
  const end = event.end ? formatICalendarDateTime(event.end) : null;
  if (end) lines.push(`DTEND:${end}`);
  if (event.location?.trim()) lines.push(`LOCATION:${escapeICalendarText(event.location.trim())}`);
  if (event.description?.trim()) lines.push(`DESCRIPTION:${escapeICalendarText(event.description.trim())}`);
  lines.push('END:VEVENT');
  return lines.join('\n');
}

/**
 * Approximate byte capacity of a version-40 QR code per error-correction level.
 * Used only for a friendly "data is getting long" hint; the encoder is the
 * final judge and reports an error when data truly does not fit.
 */
export const QR_BYTE_CAPACITY: Record<'L' | 'M' | 'Q' | 'H', number> = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273
};

export function payloadByteLength(payload: string): number {
  return new TextEncoder().encode(payload).length;
}
