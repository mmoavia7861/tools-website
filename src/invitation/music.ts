/**
 * Code-generated invitation music (ToolsCresta Originals).
 * No audio files, no copyright: every track is a small synth melody.
 * MP3 tracks added later via music-library.json play through <audio>.
 */
import { trackById } from './data';

type Note = [number, number]; // [midi, beats]

const BIRTHDAY: Note[] = [
  [67, .75], [67, .25], [69, 1], [67, 1], [72, 1], [71, 2],
  [67, .75], [67, .25], [69, 1], [67, 1], [74, 1], [72, 2],
  [67, .75], [67, .25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 2],
  [77, .75], [77, .25], [76, 1], [72, 1], [74, 1], [72, 2],
];

// Original category melodies (composed for ToolsCresta, public-domain style).
const BASE: Record<string, { tempo: number; notes: Note[]; wave: OscillatorType }> = {
  'mehndi-dholki': { tempo: 132, wave: 'triangle', notes: [[62,.5],[66,.5],[69,.5],[66,.5],[62,.5],[66,.5],[69,1],[71,.5],[69,.5],[66,.5],[62,.5],[64,1],[62,1],[62,.5],[66,.5],[69,.5],[74,.5],[71,.5],[69,.5],[66,1],[64,.5],[62,.5],[62,2]] },
  'wedding-piano': { tempo: 72, wave: 'triangle', notes: [[60,1],[64,1],[67,1],[72,2],[71,1],[67,1],[69,1],[65,1],[64,2],[62,1],[64,1],[60,3]] },
  'walima-elegant': { tempo: 66, wave: 'sine', notes: [[65,1.5],[69,1],[72,1.5],[69,1],[67,2],[64,1],[65,1.5],[69,1],[72,2],[74,1],[72,1],[69,3]] },
  'birthday': { tempo: 112, wave: 'triangle', notes: BIRTHDAY },
  'eid': { tempo: 84, wave: 'triangle', notes: [[62,1],[63,1],[66,1],[67,2],[66,1],[63,1],[62,1],[58,1],[62,3],[65,1],[67,1],[69,2],[67,1],[66,1],[63,1],[62,3]] },
  'romantic': { tempo: 76, wave: 'sine', notes: [[69,1.5],[72,1],[76,1.5],[74,1],[72,2],[69,1],[67,1.5],[69,1],[72,2],[71,1],[69,3]] },
  'baby-shower': { tempo: 80, wave: 'sine', notes: [[72,1],[76,1],[79,1],[76,1],[74,1],[72,1],[69,2],[72,1],[74,1],[72,3]] },
  'general': { tempo: 96, wave: 'triangle', notes: [[60,.5],[64,.5],[67,.5],[72,1],[69,.5],[67,.5],[64,1],[62,.5],[64,.5],[60,2]] },
};

// Deterministic per-track variation so library entries sound distinct:
// transpose + tempo shift derived from the track id.
function variation(trackId: string): { transpose: number; tempoScale: number } {
  let hash = 0;
  for (const ch of trackId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return { transpose: (hash % 5) - 2, tempoScale: 0.92 + (hash % 5) * 0.04 };
}

export class InviteMusicPlayer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer = 0;
  private audio: HTMLAudioElement | null = null;
  playing = false;
  currentId = '';

  private ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setVolume(v: number) {
    if (this.master) this.master.gain.value = Math.max(0, Math.min(1, v));
    if (this.audio) this.audio.volume = Math.max(0, Math.min(1, v));
  }

  private note(midi: number, when: number, dur: number, wave: OscillatorType) {
    if (!this.ctx || !this.master) return;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(0.5, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
    osc.connect(gain).connect(this.master);
    osc.start(when);
    osc.stop(when + dur + 0.05);
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.value = freq / 2;
    subGain.gain.setValueAtTime(0.14, when);
    subGain.gain.exponentialRampToValueAtTime(0.001, when + dur);
    sub.connect(subGain).connect(this.master);
    sub.start(when);
    sub.stop(when + dur + 0.05);
  }

  play(trackId: string) {
    const track = trackById(trackId);
    if (!track) return;
    this.stop();
    this.currentId = trackId;
    if (track.kind === 'mp3' && track.url) {
      this.audio = new Audio(track.url);
      this.audio.loop = true;
      this.audio.volume = 0.5;
      void this.audio.play().catch(() => undefined);
      this.playing = true;
      return;
    }
    this.ensure();
    if (!this.ctx) return;
    const base = BASE[track.category] || BASE.general;
    const { transpose, tempoScale } = variation(trackId);
    const beat = 60 / (base.tempo * tempoScale);
    let t = this.ctx.currentTime + 0.06;
    for (const [midi, beats] of base.notes) {
      this.note(midi + transpose, t, beats * beat * 0.95, base.wave);
      t += beats * beat;
    }
    this.playing = true;
    const totalMs = (t - this.ctx.currentTime) * 1000;
    this.timer = window.setTimeout(() => {
      if (this.playing && this.currentId === trackId) this.play(trackId);
    }, totalMs + 900);
  }

  stop() {
    window.clearTimeout(this.timer);
    if (this.audio) { this.audio.pause(); this.audio = null; }
    this.playing = false;
  }
}
