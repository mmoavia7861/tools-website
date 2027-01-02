import React, { useEffect, useRef, useState } from 'react';
import { AudioLines, CheckCircle2, Copy, Download } from 'lucide-react';
import { isToolFlagEnabled } from '../data/toolFlags';
import { ToolUnavailable } from '../components/ToolUnavailable';
import { trackToolEvent } from '../utils/toolAnalytics';
import {
  TRANSCRIBE_MAX_SECONDS, TRANSCRIBE_MODEL, chunksToSrt, formatSrtTime,
  validateAudioFile, type TranscriptChunk,
} from '../utils/phase4Tools';
import {
  DropZone, ErrorBox, Phase4Shell, ProgressBox, SuccessLine,
  inputClass, labelClass, primaryButton, saveBlob, secondaryButton,
} from './Phase4Shared';

/**
 * Audio Transcribe (plan 7.6): Whisper tiny in the browser via
 * Transformers.js (lazy CDN library + lazy Hugging Face model, both
 * disclosed on the page). Audio is decoded to 16 kHz mono locally and
 * never uploaded. Cancel stops between 30-second windows by discarding
 * the result; the model itself cannot be interrupted mid-window.
 */
const TRANSFORMERS_CDN =
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';

interface Transcriber {
  (audio: Float32Array, options: Record<string, unknown>): Promise<{
    text: string;
    chunks?: TranscriptChunk[];
  }>;
}

let transcriberPromise: Promise<Transcriber> | null = null;

async function loadTranscriber(onProgress: (percent: number) => void): Promise<Transcriber> {
  if (!transcriberPromise) {
    transcriberPromise = (async () => {
      const mod = await import(/* @vite-ignore */ TRANSFORMERS_CDN) as {
        pipeline: (task: string, model: string, opts: object) => Promise<Transcriber>;
        env: { allowLocalModels: boolean; useBrowserCache: boolean };
      };
      mod.env.allowLocalModels = false;
      mod.env.useBrowserCache = true;
      const files = new Map<string, { loaded: number; total: number }>();
      return mod.pipeline('automatic-speech-recognition', TRANSCRIBE_MODEL, {
        dtype: 'q8',
        progress_callback: (p: { status?: string; file?: string; loaded?: number; total?: number }) => {
          if (p.file && typeof p.loaded === 'number' && typeof p.total === 'number' && p.total > 0) {
            files.set(p.file, { loaded: p.loaded, total: p.total });
            let loaded = 0;
            let total = 0;
            for (const f of files.values()) { loaded += f.loaded; total += f.total; }
            if (total) onProgress(Math.min(100, Math.round((loaded / total) * 100)));
          }
        },
      });
    })();
  }
  return transcriberPromise;
}

/** Decode any audio/video file to 16 kHz mono samples in the browser. */
async function decodeTo16kMono(file: File): Promise<{ samples: Float32Array; duration: number }> {
  const bytes = await file.arrayBuffer();
  const AudioCtx = window.AudioContext
    || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const buffer = await ctx.decodeAudioData(bytes);
    const duration = buffer.duration;
    if (duration > TRANSCRIBE_MAX_SECONDS) {
      throw new Error(`That file is ${Math.round(duration / 60)} minutes long — over the free limit of 30 minutes. Trim it into parts first, then transcribe each part.`);
    }
    const frames = Math.ceil(duration * 16000);
    const offline = new OfflineAudioContext(1, frames, 16000);
    const source = offline.createBufferSource();
    source.buffer = buffer;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return { samples: rendered.getChannelData(0).slice(), duration };
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

export const AudioTranscribeView: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<'auto' | 'english' | 'urdu'>('auto');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState('');
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [chunks, setChunks] = useState<TranscriptChunk[]>([]);
  const [duration, setDuration] = useState(0);
  const [copied, setCopied] = useState(false);
  const cancelRef = useRef(false);
  const startedRef = useRef(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => setElapsed((Date.now() - startedRef.current) / 1000), 500);
    return () => clearInterval(timer);
  }, [busy]);

  if (!isToolFlagEnabled('/audio-to-text')) return <ToolUnavailable name="Audio to Text Converter" />;

  const onFile = (f: File) => {
    setError(''); setText(''); setChunks([]);
    const problem = validateAudioFile(f);
    if (problem) { setError(problem); trackToolEvent('audio-to-text', 'limit_hit'); setFile(null); return; }
    setFile(f);
    trackToolEvent('audio-to-text', 'file_selected');
  };

  const transcribe = async () => {
    if (!file) { setError('Choose an audio or video file first.'); return; }
    setBusy(true); setError(''); setText(''); setChunks([]);
    cancelRef.current = false;
    startedRef.current = Date.now(); setElapsed(0);
    trackToolEvent('audio-to-text', 'process_start');
    try {
      setStage('Reading the audio in your browser…');
      setPercent(3);
      const { samples, duration: seconds } = await decodeTo16kMono(file);
      setDuration(seconds);
      if (cancelRef.current) throw new Error('cancelled');
      setStage('Loading the Whisper model (about 40 MB, first use only, then cached)…');
      const transcriber = await loadTranscriber(p => setPercent(5 + Math.round(p * 0.35)));
      if (cancelRef.current) throw new Error('cancelled');
      setStage(`Transcribing ${Math.round(seconds)} seconds of speech on your device…`);
      setPercent(45);
      const options: Record<string, unknown> = {
        return_timestamps: true,
        chunk_length_s: 30,
        stride_length_s: 5,
        task: 'transcribe',
      };
      if (language !== 'auto') options.language = language;
      const result = await transcriber(samples, options);
      if (cancelRef.current) throw new Error('cancelled');
      const cleanChunks = (result.chunks || []).filter(c => c.text?.trim());
      setChunks(cleanChunks);
      setText((result.text || cleanChunks.map(c => c.text).join(' ')).trim());
      setPercent(100);
      trackToolEvent('audio-to-text', 'success');
    } catch (e) {
      console.error('Audio transcription failed:', e);
      transcriberPromise = null;
      if (e instanceof Error && e.message === 'cancelled') {
        setError('Transcription cancelled. Your file is unchanged.');
      } else if (e instanceof Error && /over the free limit/.test(e.message)) {
        setError(e.message);
        trackToolEvent('audio-to-text', 'limit_hit');
      } else {
        setError('Transcription could not finish on this device. Try a shorter, clearer file, check your connection for the first model download, or use a computer for long audio.');
        trackToolEvent('audio-to-text', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const baseName = (file?.name.replace(/\.[^.]+$/, '') || 'transcript');

  return (
    <Phase4Shell id="audio-to-text" badge={<><AudioLines className="h-3.5 w-3.5" /> Whisper in your browser · no upload</>}>
      <div className="space-y-4">
        <DropZone label="Choose an audio or video file"
          accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac,.mp4,.webm,.mov,.mkv"
          hint="MP3, WAV, M4A, MP4, WebM and more — up to 25 MB and 30 minutes. First use downloads the Whisper model (about 40 MB), then it stays cached."
          onFile={onFile} icon={<AudioLines className="h-8 w-8" />} />
        {file && (
          <p className="text-sm font-medium text-slate-700">
            Selected: {file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)
          </p>
        )}
        <div>
          <label htmlFor="transcribe-language" className={labelClass}>Spoken language</label>
          <select id="transcribe-language" value={language} disabled={busy}
            onChange={e => setLanguage(e.target.value as typeof language)} className={inputClass}>
            <option value="auto">Auto-detect</option>
            <option value="english">English</option>
            <option value="urdu">Urdu (more mistakes possible — result is editable)</option>
          </select>
        </div>
        <p className="text-xs text-slate-500">
          Your device does the AI work, so long files on a phone can take minutes. Keep the tab open and screen on.
        </p>
        <button type="button" onClick={transcribe} disabled={busy || !file} className={primaryButton}>
          <AudioLines className="h-4 w-4" /> {busy ? 'Transcribing…' : 'Transcribe to text'}
        </button>
        {busy && (
          <ProgressBox stage={stage} percent={percent} elapsedSeconds={elapsed}
            onCancel={() => { cancelRef.current = true; }} cancelLabel="Cancel transcription" />
        )}
        <ErrorBox message={error} />
        {text && (
          <div className="space-y-3">
            <SuccessLine>Transcription ready — check and edit before using.</SuccessLine>
            <div>
              <label htmlFor="transcript-text" className={labelClass}>Transcript (editable)</label>
              <textarea id="transcript-text" value={text} rows={8}
                onChange={e => setText(e.target.value)} className={inputClass} />
            </div>
            {chunks.length > 0 && (
              <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h2 className="mb-2 text-sm font-bold text-slate-800">Timestamps</h2>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {chunks.map((c, i) => (
                    <li key={i}>
                      <span className="font-mono text-xs text-slate-500">
                        [{formatSrtTime(c.timestamp[0]).slice(0, 8)}]
                      </span>{' '}{c.text.trim()}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              <button type="button" className={primaryButton} onClick={() => {
                saveBlob(new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' }), `${baseName}-transcript.txt`);
                trackToolEvent('audio-to-text', 'download');
              }}>
                <Download className="h-4 w-4" /> Download TXT
              </button>
              <button type="button" className={secondaryButton} disabled={!chunks.length} onClick={() => {
                saveBlob(new Blob([chunksToSrt(chunks, duration)], { type: 'text/plain;charset=utf-8' }), `${baseName}-subtitles.srt`);
                trackToolEvent('audio-to-text', 'download');
              }}>
                <Download className="h-4 w-4" /> Download SRT subtitles
              </button>
              <button type="button" className={secondaryButton} onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                } catch { /* clipboard blocked */ }
              }}>
                {copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy text'}
              </button>
            </div>
          </div>
        )}
      </div>
    </Phase4Shell>
  );
};
