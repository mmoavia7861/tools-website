/**
 * Text to Speech (plan 5.6): browser speechSynthesis only. Audio
 * download is impossible from this API, so the tool never promises an
 * MP3 — it is for listening, and says so plainly.
 */

export const TTS_MAX_CHARS = 5000;

/**
 * Split text into speakable sentences. Browsers cut off very long
 * utterances, so the view queues these one by one (plan 5.6).
 * Urdu/Arabic sentence marks (۔ ؟) are honoured too.
 */
export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = clean.match(/[^.!?۔؟\n]+[.!?۔؟]+["')\]]*\s*|[^.!?۔؟\n]+$/g) || [clean];
  const sentences: string[] = [];
  for (const part of parts) {
    const sentence = part.trim();
    if (!sentence) continue;
    if (sentence.length <= 220) {
      sentences.push(sentence);
      continue;
    }
    // Very long sentence: break on commas/semicolons, then hard-split.
    let rest = sentence;
    while (rest.length > 220) {
      let cut = Math.max(rest.lastIndexOf(', ', 220), rest.lastIndexOf('; ', 220), rest.lastIndexOf(' ', 220));
      if (cut < 40) cut = 220;
      sentences.push(rest.slice(0, cut + 1).trim());
      rest = rest.slice(cut + 1).trim();
    }
    if (rest) sentences.push(rest);
  }
  return sentences.filter(Boolean);
}

export interface VoiceLike { name: string; lang: string; default?: boolean }

/** Voices sorted with the user's language first, then English, then Urdu. */
export function sortVoices<T extends VoiceLike>(voices: T[]): T[] {
  const rank = (voice: T) => {
    const lang = voice.lang.toLowerCase();
    if (lang.startsWith('en')) return 0;
    if (lang.startsWith('ur')) return 1;
    return 2;
  };
  return [...voices].sort((a, b) =>
    rank(a) - rank(b) || a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
}

export const hasUrduVoice = (voices: VoiceLike[]) =>
  voices.some(voice => voice.lang.toLowerCase().startsWith('ur'));

export const containsUrduScript = (text: string) => /[\u0600-\u06FF]/.test(text);

export function checkTtsText(text: string): string | null {
  if (!text.trim()) return 'Type or paste some text first, then press Play.';
  if (text.length > TTS_MAX_CHARS) {
    return `This text is ${text.length.toLocaleString()} characters. Text to Speech reads up to ${TTS_MAX_CHARS.toLocaleString()} characters at a time — split it into parts and play each part.`;
  }
  return null;
}

export const clampRate = (rate: number) => Math.max(0.5, Math.min(2, rate || 1));
export const clampPitch = (pitch: number) => Math.max(0.5, Math.min(1.5, pitch || 1));
