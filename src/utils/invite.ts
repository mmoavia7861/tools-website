/**
 * Animated Invitation Link — data lives inside the URL hash fragment.
 *
 * The hash is never sent to a server, so an invitation needs no account,
 * no database and no hosting: the link itself is the invitation. Anyone
 * who has the link can read what is inside it, so the maker copy says
 * exactly that instead of promising secrecy.
 */

export type InviteKind = 'wedding' | 'birthday';

export interface InviteData {
  kind: InviteKind;
  /** Couple names (wedding) or birthday person's name. */
  names: string;
  /** Optional line under the names, e.g. "Together with their families". */
  subtitle: string;
  /** Optional opening line the host writes themselves (verse, Bismillah…). */
  opening: string;
  message: string;
  /** ISO local datetime, e.g. 2027-12-12T19:00 — guest's browser shows it as-is. */
  startsAt: string;
  venue: string;
  /** Optional WhatsApp number for replies, digits with country code. */
  whatsapp: string;
  age: string;
  theme: string;
  /** Optional tiny JPEG thumbnail as data URL. Off by default: it makes
   *  the link thousands of characters long. */
  photo: string;
}

export interface InviteTheme {
  id: string;
  label: string;
  kind: InviteKind;
  bg: string;
  panel: string;
  ink: string;
  accent: string;
  soft: string;
  dark: boolean;
  /** Cover frame shape, so themes differ in structure, not only colour. */
  frame: 'double' | 'arch' | 'minimal' | 'bold';
  /** Names/headings typeface family for this theme. */
  font: 'script' | 'serif' | 'sans';
}

export const INVITE_THEMES: InviteTheme[] = [
  // Wedding — seven themes, each with its own palette, frame and typeface.
  { id: 'gold-floral', label: 'Gold Floral', kind: 'wedding', bg: '#FBF6EC', panel: '#FFFDF7', ink: '#4A3421', accent: '#B08A3C', soft: '#E9D9B8', dark: false, frame: 'double', font: 'script' },
  { id: 'minimal-ivory', label: 'Minimal Ivory', kind: 'wedding', bg: '#FAFAF7', panel: '#FFFFFF', ink: '#2B2B28', accent: '#8A7D5C', soft: '#E7E2D4', dark: false, frame: 'minimal', font: 'serif' },
  { id: 'royal-navy', label: 'Royal Navy', kind: 'wedding', bg: '#0E1E3D', panel: '#16294F', ink: '#F3EAD2', accent: '#D4AE69', soft: '#2A3F68', dark: true, frame: 'double', font: 'script' },
  { id: 'emerald-garden', label: 'Emerald Garden', kind: 'wedding', bg: '#EFF5EE', panel: '#FBFDF8', ink: '#1E3A2B', accent: '#2E7D5B', soft: '#CBE3D2', dark: false, frame: 'arch', font: 'serif' },
  { id: 'burgundy-rose', label: 'Burgundy Rose', kind: 'wedding', bg: '#2A0E18', panel: '#3D1624', ink: '#F7E8EC', accent: '#D99AAB', soft: '#5C2438', dark: true, frame: 'arch', font: 'script' },
  { id: 'blush-peach', label: 'Blush Peach', kind: 'wedding', bg: '#FFF3EA', panel: '#FFFBF6', ink: '#5C3428', accent: '#D97B54', soft: '#F6D9C6', dark: false, frame: 'minimal', font: 'script' },
  { id: 'midnight-silver', label: 'Midnight Silver', kind: 'wedding', bg: '#101318', panel: '#1B2029', ink: '#EEF1F6', accent: '#B9C4D6', soft: '#2C3442', dark: true, frame: 'minimal', font: 'sans' },
  // Birthday — five themes.
  { id: 'confetti-pop', label: 'Confetti Pop', kind: 'birthday', bg: '#FFF6EC', panel: '#FFFFFF', ink: '#43235F', accent: '#F26D5B', soft: '#FBD9C8', dark: false, frame: 'bold', font: 'sans' },
  { id: 'elegant-blush', label: 'Elegant Blush', kind: 'birthday', bg: '#FBF1F3', panel: '#FFF9FA', ink: '#5C2438', accent: '#C2788C', soft: '#F0D3DB', dark: false, frame: 'arch', font: 'script' },
  { id: 'sunny-citrus', label: 'Sunny Citrus', kind: 'birthday', bg: '#FFF9E3', panel: '#FFFFFF', ink: '#5C4300', accent: '#E8A100', soft: '#F7E3A1', dark: false, frame: 'bold', font: 'sans' },
  { id: 'ocean-party', label: 'Ocean Party', kind: 'birthday', bg: '#0B2A4A', panel: '#123A63', ink: '#E6F4FF', accent: '#4FC3E8', soft: '#1D4E7E', dark: true, frame: 'bold', font: 'sans' },
  { id: 'royal-gold-party', label: 'Royal Gold Party', kind: 'birthday', bg: '#171126', panel: '#241A3D', ink: '#F5ECD7', accent: '#D4AE69', soft: '#3A2C5E', dark: true, frame: 'double', font: 'serif' }
];

export const themesFor = (kind: InviteKind) => INVITE_THEMES.filter(t => t.kind === kind);
export const themeById = (id: string, kind: InviteKind): InviteTheme =>
  INVITE_THEMES.find(t => t.id === id && t.kind === kind) || themesFor(kind)[0];

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '';

export function sanitizeInvite(raw: unknown): InviteData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const kind: InviteKind = r.k === 'b' || r.kind === 'birthday' ? 'birthday' : 'wedding';
  const names = clean(r.n ?? r.names, 90);
  const startsAt = clean(r.d ?? r.startsAt, 30);
  if (!names || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(startsAt)) return null;
  if (Number.isNaN(new Date(startsAt).getTime())) return null;
  const photo = typeof r.p === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.p) && r.p.length <= 60000 ? r.p : '';
  return {
    kind,
    names,
    subtitle: clean(r.s ?? r.subtitle, 120),
    opening: clean(r.o ?? r.opening, 220),
    message: clean(r.m ?? r.message, 420),
    startsAt,
    venue: clean(r.v ?? r.venue, 160),
    whatsapp: clean(r.w ?? r.whatsapp, 20).replace(/[^\d]/g, ''),
    age: clean(r.a ?? r.age, 4).replace(/[^\d]/g, ''),
    theme: themeById(clean(r.t ?? r.theme, 30), kind).id,
    photo
  };
}

const toBase64Url = (bytes: Uint8Array) => {
  let binary = '';
  bytes.forEach(b => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (text: string) => {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
};

/** Short keys keep the shared link as short as honest encoding allows. */
export function encodeInvite(data: InviteData): string {
  const compact: Record<string, string> = {
    k: data.kind === 'birthday' ? 'b' : 'w',
    n: data.names, d: data.startsAt, t: data.theme
  };
  if (data.subtitle) compact.s = data.subtitle;
  if (data.opening) compact.o = data.opening;
  if (data.message) compact.m = data.message;
  if (data.venue) compact.v = data.venue;
  if (data.whatsapp) compact.w = data.whatsapp;
  if (data.age) compact.a = data.age;
  if (data.photo) compact.p = data.photo;
  return toBase64Url(new TextEncoder().encode(JSON.stringify(compact)));
}

export function decodeInvite(hash: string): InviteData | null {
  try {
    const payload = hash.replace(/^#/, '').trim();
    if (!payload || payload.length > 90000 || !/^[A-Za-z0-9_-]+$/.test(payload)) return null;
    return sanitizeInvite(JSON.parse(new TextDecoder().decode(fromBase64Url(payload))));
  } catch {
    return null;
  }
}

export function inviteUrl(origin: string, basePath: string, data: InviteData): string {
  return origin + basePath.replace(/\/?$/, '/') + 'invite/#' + encodeInvite(data);
}

export function formatInviteDate(startsAt: string): { day: string; date: string; time: string } {
  const date = new Date(startsAt);
  return {
    day: date.toLocaleDateString('en-GB', { weekday: 'long' }),
    date: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    time: date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  };
}

const icsEscape = (text: string) => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const icsDate = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** A real .ics file the guest's calendar can import. Two-hour default. */
export function inviteIcs(data: InviteData): string {
  const start = new Date(data.startsAt);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const title = data.kind === 'wedding' ? 'Wedding of ' + data.names : data.names + "'s birthday";
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ToolsCresta//Invitation//EN',
    'BEGIN:VEVENT',
    'UID:' + encodeInvite({ ...data, photo: '' }).slice(0, 40) + '@toolscresta.com',
    'DTSTAMP:' + icsDate(new Date()),
    'DTSTART:' + icsDate(start),
    'DTEND:' + icsDate(end),
    'SUMMARY:' + icsEscape(title),
    data.venue ? 'LOCATION:' + icsEscape(data.venue) : '',
    data.message ? 'DESCRIPTION:' + icsEscape(data.message) : '',
    'END:VEVENT', 'END:VCALENDAR'
  ].filter(Boolean).join('\r\n');
}
