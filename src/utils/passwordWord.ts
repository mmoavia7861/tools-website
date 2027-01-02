/** Secure password generation and live word counting. Both run only in
 * the visitor's browser; nothing here sends or stores the result. */

export interface PasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeSimilar: boolean;
}

const CLASSES = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/|~',
} as const;
const SIMILAR = new Set(['0', 'O', '1', 'l', 'I']);

/** Unbiased random index from crypto.getRandomValues (rejection sampling). */
function randomIndex(maxExclusive: number): number {
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);
  return value % maxExclusive;
}

export function passwordPool(options: PasswordOptions): string[] {
  const pools: string[] = [];
  (Object.keys(CLASSES) as (keyof typeof CLASSES)[]).forEach(key => {
    if (!options[key]) return;
    const chars = [...CLASSES[key]].filter(char => !options.excludeSimilar || !SIMILAR.has(char)).join('');
    if (chars) pools.push(chars);
  });
  return pools;
}

export function generatePassword(options: PasswordOptions): string {
  const length = Math.min(64, Math.max(8, Math.trunc(options.length) || 8));
  const pools = passwordPool(options);
  if (!pools.length) throw new Error('Choose at least one character type.');
  const all = pools.join('');
  const chars: string[] = [];
  // Guarantee at least one character from every selected class.
  pools.forEach(pool => chars.push(pool[randomIndex(pool.length)]));
  while (chars.length < length) chars.push(all[randomIndex(all.length)]);
  // Secure Fisher–Yates shuffle so guaranteed characters are not in front.
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.slice(0, length).join('');
}

export function passwordStrength(options: PasswordOptions):
  { bits: number; label: string; score: number } {
  const poolSize = passwordPool(options).join('').length;
  const length = Math.min(64, Math.max(8, Math.trunc(options.length) || 8));
  const bits = poolSize > 1 ? Math.round(length * Math.log2(poolSize)) : 0;
  const label = bits < 40 ? 'Weak' : bits < 60 ? 'Fair' : bits < 80 ? 'Strong' : bits < 110 ? 'Very strong' : 'Excellent';
  const score = bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : bits < 110 ? 4 : 5;
  return { bits, label, score };
}

export interface WordStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  averageWordLength: number;
  readingMinutes: number;
  speakingMinutes: number;
  density: { word: string; count: number; percent: number }[];
}

export function countWords(text: string): WordStats {
  const wordMatches = text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [];
  const words = wordMatches.length;
  const sentences = (text.match(/[^.!?…]+[.!?…]+/g) ?? []).length || (words ? 1 : 0);
  const paragraphs = text.trim() ? text.trim().split(/\n\s*\n/).filter(part => part.trim()).length : 0;
  const lines = text ? text.split(/\r\n|\r|\n/).length : 0;
  const counts = new Map<string, number>();
  wordMatches.forEach(word => {
    const key = word.toLocaleLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  const density = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([word, count]) => ({ word, count, percent: words ? (count / words) * 100 : 0 }));
  return {
    words,
    characters: [...text].length,
    charactersNoSpaces: [...text.replace(/\s/g, '')].length,
    sentences,
    paragraphs,
    lines,
    averageWordLength: words ? wordMatches.reduce((sum, word) => sum + [...word].length, 0) / words : 0,
    readingMinutes: words / 200,
    speakingMinutes: words / 130,
    density,
  };
}

export function formatMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0 sec';
  const totalSeconds = Math.round(minutes * 60);
  if (totalSeconds < 60) return `${totalSeconds} sec`;
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hours ? `${hours} hr` : '', mins ? `${mins} min` : '', secs ? `${secs} sec` : '']
    .filter(Boolean).join(' ');
}
