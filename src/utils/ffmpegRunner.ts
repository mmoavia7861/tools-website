/**
 * Lazy FFmpeg.wasm runner shared by Video to MP3, Trim Video, Resize
 * Video and GIF Maker (plan 5.1/5.2). The @ffmpeg packages and the
 * ~31 MB single-thread core are only fetched when the user actually
 * starts a conversion — never on page load — and are served from this
 * site (Vite emits them as same-origin assets), so no CDN sees the
 * visit and the video itself never leaves the device.
 */
import { friendlyFfmpegError } from './videoTools';

export interface FfmpegProgress {
  stage: string;
  /** 0-100, from FFmpeg's own progress events once encoding starts. */
  percent: number;
  elapsedSeconds: number;
}

export interface FfmpegJob {
  inputName: string;
  input: Uint8Array;
  args: string[];
  outputName: string;
  outputType: string;
  /** Expected output length, used to turn FFmpeg time into a percent. */
  expectedSeconds: number;
  fallbackError: string;
}

interface FfmpegLike {
  loaded: boolean;
  on: (event: 'log' | 'progress', cb: (data: never) => void) => void;
  off: (event: 'log' | 'progress', cb: (data: never) => void) => void;
  load: (config: { coreURL: string; wasmURL: string }) => Promise<boolean>;
  writeFile: (path: string, data: Uint8Array) => Promise<boolean>;
  readFile: (path: string) => Promise<Uint8Array | string>;
  deleteFile: (path: string) => Promise<boolean>;
  exec: (args: string[]) => Promise<number>;
  terminate: () => void;
}

let instance: FfmpegLike | null = null;
let loadPromise: Promise<FfmpegLike> | null = null;

async function loadFfmpeg(onProgress?: (p: FfmpegProgress) => void, startedAt = Date.now()): Promise<FfmpegLike> {
  if (instance?.loaded) return instance;
  if (!loadPromise) {
    loadPromise = (async () => {
      onProgress?.({
        stage: 'Loading the video converter (about 31 MB, first use only, then cached)…',
        percent: 2,
        elapsedSeconds: (Date.now() - startedAt) / 1000,
      });
      const [{ FFmpeg }, { fetchFile }, core] = await Promise.all([
        import('@ffmpeg/ffmpeg'),
        import('@ffmpeg/util'),
        import('@ffmpeg/core?url'),
      ]);
      void fetchFile; // part of the lazy bundle; input bytes come from File directly
      const ffmpeg = new FFmpeg() as unknown as FfmpegLike;
      const absolute = (url: string) => new URL(url, window.location.href).href;
      // The 32 MB WASM core is shipped as same-origin chunks (each under
      // Cloudflare's 25 MiB asset limit) and joined here into one Blob.
      const base = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}assets/ffmpeg/`;
      const manifestResponse = await fetch(absolute(`${base}manifest.json`));
      if (!manifestResponse.ok) throw new Error('FFmpeg manifest unavailable');
      const manifest = await manifestResponse.json() as { totalSize: number; parts: Array<{ name: string; size: number }> };
      const chunks = await Promise.all(manifest.parts.map(async (part) => {
        const response = await fetch(absolute(`${base}${part.name}`));
        if (!response.ok) throw new Error(`FFmpeg chunk unavailable: ${part.name}`);
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength !== part.size) throw new Error(`FFmpeg chunk size mismatch: ${part.name}`);
        return buffer;
      }));
      const wasmBlob = new Blob(chunks, { type: 'application/wasm' });
      if (wasmBlob.size !== manifest.totalSize) throw new Error('FFmpeg core size mismatch');
      await ffmpeg.load({
        coreURL: absolute((core as { default: string }).default),
        wasmURL: URL.createObjectURL(wasmBlob),
      });
      instance = ffmpeg;
      return ffmpeg;
    })().catch(error => {
      loadPromise = null;
      instance = null;
      throw error;
    });
  }
  return loadPromise;
}

export interface FfmpegHandle {
  promise: Promise<Blob>;
  cancel: () => void;
}

/**
 * Run one FFmpeg job. Cancel terminates the worker (the only reliable
 * stop) and the next job reloads the converter from cache.
 */
export function runFfmpegJob(job: FfmpegJob, onProgress?: (p: FfmpegProgress) => void): FfmpegHandle {
  let cancelled = false;
  let active: FfmpegLike | null = null;
  const startedAt = Date.now();
  const cancel = () => {
    cancelled = true;
    if (active) {
      try { active.terminate(); } catch { /* already gone */ }
      if (instance === active) instance = null;
      loadPromise = null;
      active = null;
    }
  };

  const promise = (async (): Promise<Blob> => {
    let ffmpeg: FfmpegLike;
    try {
      ffmpeg = await loadFfmpeg(onProgress, startedAt);
    } catch {
      throw new Error('The video converter could not be loaded. Check your connection, then press the button again to retry — your video has not been uploaded anywhere.');
    }
    if (cancelled) throw new Error('Cancelled.');
    active = ffmpeg;

    const logLines: string[] = [];
    const onLog = (data: { message: string }) => {
      logLines.push(data.message);
      if (logLines.length > 60) logLines.shift();
    };
    const onFfmpegProgress = (data: { progress: number; time: number }) => {
      if (cancelled) return;
      // FFmpeg reports progress against the input duration; for trims the
      // expected output length gives a truer percent. Clamp honestly.
      const byTime = job.expectedSeconds > 0 && data.time > 0
        ? (data.time / 1_000_000) / job.expectedSeconds
        : data.progress;
      const ratio = Math.max(0, Math.min(0.99, Number.isFinite(byTime) ? byTime : 0));
      onProgress?.({
        stage: 'Converting in your browser — keep this tab open and the screen on…',
        percent: Math.max(3, Math.round(ratio * 100)),
        elapsedSeconds: (Date.now() - startedAt) / 1000,
      });
    };
    ffmpeg.on('log', onLog as never);
    ffmpeg.on('progress', onFfmpegProgress as never);
    try {
      onProgress?.({ stage: 'Preparing your video…', percent: 3, elapsedSeconds: (Date.now() - startedAt) / 1000 });
      await ffmpeg.writeFile(job.inputName, job.input);
      if (cancelled) throw new Error('Cancelled.');
      const code = await ffmpeg.exec(job.args);
      if (cancelled) throw new Error('Cancelled.');
      if (code !== 0) {
        throw new Error(friendlyFfmpegError(logLines.join('\n'), job.fallbackError));
      }
      const data = await ffmpeg.readFile(job.outputName);
      const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
      if (!bytes.byteLength) {
        throw new Error(friendlyFfmpegError(logLines.join('\n'), job.fallbackError));
      }
      onProgress?.({ stage: 'Done', percent: 100, elapsedSeconds: (Date.now() - startedAt) / 1000 });
      return new Blob([bytes.slice().buffer as ArrayBuffer], { type: job.outputType });
    } catch (error) {
      if (cancelled) throw new Error('Cancelled.');
      throw error;
    } finally {
      ffmpeg.off('log', onLog as never);
      ffmpeg.off('progress', onFfmpegProgress as never);
      if (!cancelled) {
        await ffmpeg.deleteFile(job.inputName).catch(() => undefined);
        await ffmpeg.deleteFile(job.outputName).catch(() => undefined);
      }
      if (active === ffmpeg) active = null;
    }
  })();

  return { promise, cancel };
}
