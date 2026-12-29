/**
 * Animated Invitation — NEW standalone tool data.
 * Separate from the AI Card Generator: nothing here is imported by the old
 * card pages, and the old pages import nothing from here.
 */

export type InviteEvent =
  | 'mehndi' | 'nikah' | 'baraat' | 'walima'
  | 'birthday' | 'babyshower' | 'eid' | 'anniversary' | 'general';

export interface InviteProgramItem { time: string; label: string }

export interface InvitationData {
  eventType: InviteEvent;
  eventTitle: string;
  names: string;
  subtitle: string;
  message: string;
  dateISO: string; // local datetime-local value, e.g. 2027-02-14T19:00
  venueName: string;
  venueAddress: string;
  mapsUrl: string;
  theme: string;
  customColor: string; // '' or #rrggbb
  font: string;
  decoration: string;
  musicId: string; // 'none' or a track id from the music library
  scratch: boolean;
  rsvp: boolean;
  dressCode: string;
  program: InviteProgramItem[];
  photos: string[]; // small data-URL JPEGs, max 6
}

export const EVENTS: { id: InviteEvent; label: string; title: string; theme: string; musicCategory: string; decoration: string; font: string; message: string }[] = [
  { id: 'mehndi', label: 'Mehndi / Mayun', title: 'Mehndi Celebration', theme: 'mehndi-festive', musicCategory: 'mehndi-dholki', decoration: 'marigold', font: 'script', message: 'Join us for an evening of colour, dholki and celebration.' },
  { id: 'nikah', label: 'Nikah', title: 'The Nikah Of', theme: 'royal-gold', musicCategory: 'wedding-piano', decoration: 'arch', font: 'script', message: 'With the blessings of Allah, we invite you to share our joy.' },
  { id: 'baraat', label: 'Baraat', title: 'The Wedding Of', theme: 'maroon', musicCategory: 'wedding-piano', decoration: 'royal', font: 'elegant', message: 'Together with our families, we request the honour of your presence.' },
  { id: 'walima', label: 'Walima', title: 'Walima Reception', theme: 'black-luxury', musicCategory: 'walima-elegant', decoration: 'geometric', font: 'cinzel', message: 'We warmly invite you to the Walima reception.' },
  { id: 'birthday', label: 'Birthday', title: 'Birthday Celebration', theme: 'pastel', musicCategory: 'birthday', decoration: 'balloons', font: 'modern', message: 'Come celebrate with us — cake, music and good company!' },
  { id: 'babyshower', label: 'Baby Shower / Aqiqah', title: 'Baby Shower', theme: 'blush', musicCategory: 'baby-shower', decoration: 'floral', font: 'elegant', message: 'A little one is on the way — join us to celebrate.' },
  { id: 'eid', label: 'Eid', title: 'Eid Celebration', theme: 'emerald', musicCategory: 'eid', decoration: 'crescent', font: 'script', message: 'Eid Mubarak! Join us for an Eid gathering with family and friends.' },
  { id: 'anniversary', label: 'Anniversary / Engagement', title: 'Anniversary Celebration', theme: 'floral', musicCategory: 'romantic', decoration: 'floral', font: 'script', message: 'Join us as we celebrate another beautiful year together.' },
  { id: 'general', label: 'General Event', title: 'You Are Invited', theme: 'royal-gold', musicCategory: 'general', decoration: 'arch', font: 'elegant', message: 'We would love to celebrate with you.' },
];

export interface InviteThemeVars {
  id: string; label: string;
  bg: string; surface: string; ink: string; muted: string; accent: string; accent2: string;
}

export const THEMES: InviteThemeVars[] = [
  { id: 'royal-gold', label: 'Royal Gold', bg: '#fffaf0', surface: '#ffffff', ink: '#3b2f1e', muted: '#8a7a5f', accent: '#b8860b', accent2: '#d4af37' },
  { id: 'emerald', label: 'Emerald', bg: '#06231c', surface: '#0b3529', ink: '#eaf6f0', muted: '#9fc7b4', accent: '#2e8b6e', accent2: '#d4af37' },
  { id: 'blush', label: 'Blush Pink', bg: '#fff5f7', surface: '#ffffff', ink: '#5b3742', muted: '#b08a96', accent: '#e58aa5', accent2: '#f3c6d3' },
  { id: 'navy', label: 'Navy Night', bg: '#0a1428', surface: '#12203d', ink: '#e8eefc', muted: '#93a5c9', accent: '#3d6bd8', accent2: '#c0c8d8' },
  { id: 'maroon', label: 'Maroon Traditional', bg: '#fdf3ec', surface: '#ffffff', ink: '#4a1414', muted: '#9a6a5f', accent: '#7b1e1e', accent2: '#c99700' },
  { id: 'pastel', label: 'Pastel Dream', bg: '#fdfaff', surface: '#ffffff', ink: '#4a4458', muted: '#9a93ad', accent: '#a78bfa', accent2: '#f9a8d4' },
  { id: 'black-luxury', label: 'Black Luxury', bg: '#0c0c0c', surface: '#171717', ink: '#f2ead8', muted: '#a89f8a', accent: '#c99700', accent2: '#e6c65c' },
  { id: 'floral', label: 'Floral Garden', bg: '#fffdf7', surface: '#ffffff', ink: '#3d4a35', muted: '#8a9a7d', accent: '#7d9b63', accent2: '#e8a2b4' },
  { id: 'mehndi-festive', label: 'Mehndi Festive', bg: '#fffbe6', surface: '#ffffff', ink: '#4a3a00', muted: '#9a8a4f', accent: '#e8a100', accent2: '#5da85f' },
  { id: 'mehndi-orange', label: 'Mehndi Orange-Pink', bg: '#fff4ec', surface: '#ffffff', ink: '#5c2a12', muted: '#b07a5f', accent: '#f26d3d', accent2: '#e58aa5' },
  { id: 'white-gold', label: 'White & Gold', bg: '#ffffff', surface: '#fffdf5', ink: '#3b3428', muted: '#9a8f78', accent: '#c99700', accent2: '#e6c65c' },
  { id: 'royal-red', label: 'Royal Red', bg: '#2a0a0a', surface: '#3d1212', ink: '#fbeeee', muted: '#c99a9a', accent: '#c0392b', accent2: '#d4af37' },
  { id: 'baby-blue', label: 'Baby Blue', bg: '#f2f8ff', surface: '#ffffff', ink: '#27435c', muted: '#7d9ab0', accent: '#5aa9e6', accent2: '#a8d4f0' },
  { id: 'burgundy', label: 'Burgundy', bg: '#2a0e18', surface: '#3d1624', ink: '#f7e8ec', muted: '#c49aa8', accent: '#a63d5c', accent2: '#d4af37' },
  { id: 'champagne', label: 'Champagne', bg: '#fbf3e4', surface: '#ffffff', ink: '#4a3a22', muted: '#a08a64', accent: '#c9a227', accent2: '#e8d5a8' },
];

export const themeById = (id: string): InviteThemeVars =>
  THEMES.find(t => t.id === id) || THEMES[0];

export const FONTS: { id: string; label: string; family: string }[] = [
  { id: 'script', label: 'Script (Great Vibes)', family: "'Great Vibes', cursive" },
  { id: 'elegant', label: 'Elegant (Playfair)', family: "'Playfair Display', serif" },
  { id: 'cinzel', label: 'Royal (Cinzel-style serif)', family: "'Playfair Display', serif" },
  { id: 'modern', label: 'Modern (Plus Jakarta)', family: "'Plus Jakarta Sans', sans-serif" },
  { id: 'cute', label: 'Soft (Poppins)', family: "'Poppins', sans-serif" },
];

export const DECORATIONS = [
  { id: 'arch', label: 'Arch frame' },
  { id: 'floral', label: 'Floral corners' },
  { id: 'geometric', label: 'Geometric border' },
  { id: 'crescent', label: 'Crescent & stars' },
  { id: 'balloons', label: 'Balloons' },
  { id: 'marigold', label: 'Marigold garland' },
  { id: 'royal', label: 'Royal divider' },
  { id: 'none', label: 'None' },
];

/**
 * Music library. Launch set = ToolsCresta Originals: code-generated synth
 * tunes (no files, no copyright). The JSON at /music-library.json mirrors
 * this list with license records; adding royalty-free MP3 tracks later is
 * a JSON entry + hosted file, no code change. Honest launch count is
 * exported so the UI never overclaims.
 */
export interface MusicTrack {
  id: string; title: string; category: string; mood: string;
  kind: 'synth' | 'mp3'; url?: string; duration: number;
  source: string; license: string;
}

const synth = (id: string, title: string, category: string, mood: string, duration: number): MusicTrack => ({
  id, title, category, mood, kind: 'synth', duration,
  source: 'ToolsCresta Originals (code-generated)', license: 'Original — no third-party rights',
});

export const MUSIC_LIBRARY: MusicTrack[] = [
  synth('orig-mehndi-1', 'Mehndi Dholki Groove', 'mehndi-dholki', 'festive dhol', 24),
  synth('orig-mehndi-2', 'Mayun Morning', 'mehndi-dholki', 'bright festive', 24),
  synth('orig-mehndi-3', 'Genda Phool Beat', 'mehndi-dholki', 'playful', 24),
  synth('orig-wedding-1', 'Soft Wedding Piano', 'wedding-piano', 'romantic piano', 32),
  synth('orig-wedding-2', 'Nikah Serenity', 'wedding-piano', 'calm piano', 32),
  synth('orig-wedding-3', 'Baraat Welcome', 'wedding-piano', 'warm piano', 32),
  synth('orig-walima-1', 'Walima Strings', 'walima-elegant', 'elegant strings', 32),
  synth('orig-walima-2', 'Evening Reception', 'walima-elegant', 'classy slow', 32),
  synth('orig-walima-3', 'Golden Hall', 'walima-elegant', 'premium ambient', 32),
  synth('orig-birthday-1', 'Happy Birthday Tune', 'birthday', 'celebratory', 20),
  synth('orig-birthday-2', 'Party Plucks', 'birthday', 'cheerful', 20),
  synth('orig-birthday-3', 'Confetti Day', 'birthday', 'bright pop', 20),
  synth('orig-eid-1', 'Eid Instrumental', 'eid', 'nasheed-style, no vocals', 28),
  synth('orig-eid-2', 'Crescent Night', 'eid', 'peaceful oud-style', 28),
  synth('orig-eid-3', 'Ramadan Calm', 'eid', 'soft reflective', 28),
  synth('orig-romantic-1', 'Romantic Violin Line', 'romantic', 'romantic', 32),
  synth('orig-romantic-2', 'Engagement Waltz', 'romantic', 'waltz', 32),
  synth('orig-romantic-3', 'Anniversary Glow', 'romantic', 'warm', 32),
  synth('orig-baby-1', 'Little One Lullaby', 'baby-shower', 'gentle', 28),
  synth('orig-baby-2', 'Pastel Cradle', 'baby-shower', 'cute soft', 28),
  synth('orig-general-1', 'Cheerful Ukulele Plucks', 'general', 'cheerful', 24),
  synth('orig-general-2', 'Soft Ambient Welcome', 'general', 'ambient', 32),
  synth('orig-general-3', 'Sunny Gathering', 'general', 'light happy', 24),
  synth('orig-general-4', 'Evening Breeze', 'general', 'relaxed', 32),
];

export const MUSIC_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'mehndi-dholki', label: 'Mehndi / Dholki' },
  { id: 'wedding-piano', label: 'Wedding Piano' },
  { id: 'walima-elegant', label: 'Walima Elegant' },
  { id: 'birthday', label: 'Birthday' },
  { id: 'eid', label: 'Eid' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'baby-shower', label: 'Baby Shower' },
  { id: 'general', label: 'General / Soft' },
];

export const trackById = (id: string) => MUSIC_LIBRARY.find(t => t.id === id);

export const defaultInvitation = (): InvitationData => ({
  eventType: 'baraat',
  eventTitle: 'The Wedding Of',
  names: '',
  subtitle: '',
  message: 'Together with our families, we request the honour of your presence.',
  dateISO: '',
  venueName: '',
  venueAddress: '',
  mapsUrl: '',
  theme: 'maroon',
  customColor: '',
  font: 'elegant',
  decoration: 'royal',
  musicId: 'orig-wedding-1',
  scratch: true,
  rsvp: true,
  dressCode: '',
  program: [],
  photos: [],
});

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '';

/** Client-side mirror of the Worker validation (Worker is authoritative). */
export function sanitizeInvitation(raw: unknown): InvitationData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const eventType = (EVENTS.some(e => e.id === r.eventType) ? r.eventType : 'general') as InviteEvent;
  const names = clean(r.names, 90);
  const dateISO = clean(r.dateISO, 30);
  if (!names || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dateISO)) return null;
  if (Number.isNaN(new Date(dateISO).getTime())) return null;
  const photos = Array.isArray(r.photos)
    ? r.photos.filter((p): p is string =>
        typeof p === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p) && p.length <= 180000).slice(0, 6)
    : [];
  const program = Array.isArray(r.program)
    ? r.program.slice(0, 8).map(item => {
        const it = (item || {}) as Record<string, unknown>;
        return { time: clean(it.time, 30), label: clean(it.label, 80) };
      }).filter(it => it.time || it.label)
    : [];
  return {
    eventType,
    eventTitle: clean(r.eventTitle, 80) || 'You Are Invited',
    names,
    subtitle: clean(r.subtitle, 120),
    message: clean(r.message, 420),
    dateISO,
    venueName: clean(r.venueName, 120),
    venueAddress: clean(r.venueAddress, 200),
    mapsUrl: /^https:\/\//.test(clean(r.mapsUrl, 400)) ? clean(r.mapsUrl, 400) : '',
    theme: themeById(clean(r.theme, 30)).id,
    customColor: /^#[0-9a-fA-F]{6}$/.test(clean(r.customColor, 7)) ? clean(r.customColor, 7) : '',
    font: FONTS.some(f => f.id === r.font) ? String(r.font) : 'elegant',
    decoration: DECORATIONS.some(d => d.id === r.decoration) ? String(r.decoration) : 'arch',
    musicId: r.musicId === 'none' || trackById(String(r.musicId || '')) ? String(r.musicId) : 'none',
    scratch: r.scratch !== false,
    rsvp: r.rsvp !== false,
    dressCode: clean(r.dressCode, 80),
    program,
    photos,
  };
}

export function formatInviteDate(dateISO: string): { day: string; date: string; time: string } {
  const date = new Date(dateISO);
  return {
    day: date.toLocaleDateString('en-GB', { weekday: 'long' }),
    date: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    time: date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
  };
}

const icsEscape = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function calendarLinks(inv: InvitationData, id = 'invitation'): { google: string; ics: string } {
  const start = new Date(inv.dateISO);
  const end = new Date(start.getTime() + 3 * 60 * 60 * 1000);
  const title = inv.eventTitle + ' — ' + inv.names;
  const location = [inv.venueName, inv.venueAddress].filter(Boolean).join(', ');
  const google = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
    + '&text=' + encodeURIComponent(title)
    + '&dates=' + icsDate(start) + '/' + icsDate(end)
    + '&details=' + encodeURIComponent(inv.message || '')
    + '&location=' + encodeURIComponent(location);
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ToolsCresta//Animated Invitation//EN',
    'BEGIN:VEVENT',
    'UID:' + id + '@toolscresta.com',
    'DTSTAMP:' + icsDate(new Date()),
    'DTSTART:' + icsDate(start),
    'DTEND:' + icsDate(end),
    'SUMMARY:' + icsEscape(title),
    location ? 'LOCATION:' + icsEscape(location) : '',
    inv.message ? 'DESCRIPTION:' + icsEscape(inv.message) : '',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
  return { google, ics };
}

export function mapsLink(inv: InvitationData): string {
  if (inv.mapsUrl) return inv.mapsUrl;
  const q = [inv.venueName, inv.venueAddress].filter(Boolean).join(', ');
  return q ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) : '';
}

export interface RsvpEntry {
  name: string; attending: boolean; guests: number; message: string; at: number;
}

export function rsvpCsv(rows: RsvpEntry[]): string {
  const esc = (v: string) => '"' + v.replace(/"/g, '""') + '"';
  return [
    'Name,Attending,Guests,Message,Received',
    ...rows.map(r => [
      esc(r.name), r.attending ? 'Yes' : 'No', String(r.guests),
      esc(r.message), esc(new Date(r.at).toLocaleString('en-GB')),
    ].join(',')),
  ].join('\r\n');
}
