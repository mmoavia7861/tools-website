import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, Music, RotateCcw, Scissors, Scaling, ImagePlay } from 'lucide-react';
import {
  Phase2Shell, DropZone, ErrorBox, ProgressBox, SuccessLine, saveBlob,
  inputClass, labelClass, primaryButton, secondaryButton,
} from './Phase2Shared';
import { formatBytes } from '../utils/pdf';
import { trackToolEvent } from '../utils/toolAnalytics';
import {
  validatePhase2Video, inputExtension, mp3Name, trimmedName, resizedName, gifName,
  formatClock, parseClock, checkClipRange, mp3Args, trimArgs, resizeDimensions,
  resizeArgs, estimateGifBytes, gifArgs, RESIZE_PRESETS, VIDEO_ACCEPT,
  GIF_MAX_CLIP_SECONDS, type Mp3Bitrate, type ResizePreset, type GifWidth, type GifFps,
} from '../utils/videoTools';
import { runFfmpegJob, type FfmpegProgress } from '../utils/ffmpegRunner';

type Mode = 'video-to-mp3' | 'trim-video' | 'resize-video' | 'video-to-gif';

const BADGES: Record<Mode, React.ReactNode> = {
  'video-to-mp3': <><Music className="h-3.5 w-3.5" /><span>MP3 Audio • Files Stay on Your Device</span></>,
  'trim-video': <><Scissors className="h-3.5 w-3.5" /><span>Cut Video • Files Stay on Your Device</span></>,
  'resize-video': <><Scaling className="h-3.5 w-3.5" /><span>Change Resolution • Files Stay on Your Device</span></>,
  'video-to-gif': <><ImagePlay className="h-3.5 w-3.5" /><span>GIF Maker • No Watermark</span></>,
};

interface Result { blob: Blob; url: string; name: string; label: string }

function VideoTool({ mode }: { mode: Mode }) {
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState('');
  const [duration, setDuration] = useState(0);
  const [dims, setDims] = useState({ width: 0, height: 0 });
  const [previewFailed, setPreviewFailed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<FfmpegProgress | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);

  const [bitrate, setBitrate] = useState<Mp3Bitrate>(192);
  const [trimMode, setTrimMode] = useState<'fast' | 'accurate'>('fast');
  const [startText, setStartText] = useState('0:00');
  const [endText, setEndText] = useState('0:10');
  const [preset, setPreset] = useState<ResizePreset>('720p');
  const [customWidth, setCustomWidth] = useState('1280');
  const [customHeight, setCustomHeight] = useState('720');
  const [aspectLock, setAspectLock] = useState(true);
  const [gifWidth, setGifWidth] = useState<GifWidth>(480);
  const [gifFps, setGifFps] = useState<GifFps>(15);

  const start = parseClock(startText);
  const end = parseClock(endText);
  const clipSeconds = Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, end - start) : 0;

  useEffect(() => () => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    if (result) URL.revokeObjectURL(result.url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = () => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    if (result) URL.revokeObjectURL(result.url);
    setFile(null); setFileUrl(''); setDuration(0); setDims({ width: 0, height: 0 });
    setPreviewFailed(false); setError(''); setResult(null); setProgress(null);
    setStartText('0:00'); setEndText('0:10');
  };

  const choose = (chosen: File) => {
    reset();
    const invalid = validatePhase2Video(chosen);
    if (invalid) {
      trackToolEvent(mode, 'limit_hit');
      setError(invalid);
      return;
    }
    setFile(chosen);
    setFileUrl(URL.createObjectURL(chosen));
    trackToolEvent(mode, 'file_selected');
  };

  const onMetadata = (video: HTMLVideoElement) => {
    const d = Number.isFinite(video.duration) ? video.duration : 0;
    setDuration(d);
    setDims({ width: video.videoWidth, height: video.videoHeight });
    if (d > 0) {
      const clipEnd = mode === 'video-to-gif' ? Math.min(d, GIF_MAX_CLIP_SECONDS) : d;
      setEndText(formatClock(clipEnd));
    }
  };

  const setStart = (seconds: number) => setStartText(formatClock(Math.max(0, seconds)));
  const setEnd = (seconds: number) => setEndText(formatClock(Math.max(0, seconds)));

  const run = async () => {
    if (!file || busy) return;
    setError('');
    if (result) { URL.revokeObjectURL(result.url); setResult(null); }

    const ext = inputExtension(file.name);
    const inputName = `input.${ext}`;
    let args: string[];
    let outputName: string;
    let outputType: string;
    let downloadName: string;
    let expectedSeconds = duration;
    let fallbackError = 'Conversion failed. The video may use a codec the browser converter cannot open — try an MP4 copy.';
    let successLabel = '';
    let trimRange: { start: number; end: number; duration: number } | null = null;

    if (mode === 'video-to-mp3') {
      outputName = 'output.mp3'; outputType = 'audio/mpeg'; downloadName = mp3Name(file.name);
      args = mp3Args(inputName, outputName, bitrate);
      successLabel = `MP3 ready at ${bitrate} kbps`;
    } else if (mode === 'trim-video' || mode === 'video-to-gif') {
      const checked = checkClipRange(start, end, duration, mode === 'video-to-gif' ? GIF_MAX_CLIP_SECONDS : Infinity);
      if ('error' in checked) { setError(checked.error); return; }
      expectedSeconds = checked.range.duration;
      if (mode === 'trim-video') {
        outputName = 'output.mp4'; outputType = 'video/mp4'; downloadName = trimmedName(file.name);
        trimRange = checked.range;
        args = trimArgs(inputName, outputName, checked.range, trimMode);
        successLabel = `Clip ready: ${formatClock(checked.range.start)} to ${formatClock(checked.range.end)} (${checked.range.duration.toFixed(1)} seconds)`;
        fallbackError = 'Trimming failed. Try frame-accurate trim, or an MP4 copy of the video.';
      } else {
        outputName = 'output.gif'; outputType = 'image/gif'; downloadName = gifName(file.name);
        args = gifArgs(inputName, outputName, checked.range, gifWidth, gifFps);
        successLabel = `GIF ready: ${checked.range.duration.toFixed(1)} seconds, ${gifWidth} px wide, ${gifFps} FPS`;
        fallbackError = 'GIF creation failed. Try a shorter clip or smaller width.';
      }
    } else {
      const sized = resizeDimensions(
        preset, dims.width, dims.height,
        Number(customWidth), Number(customHeight), aspectLock,
      );
      if ('error' in sized) { setError(sized.error); return; }
      outputName = 'output.mp4'; outputType = 'video/mp4'; downloadName = resizedName(file.name);
      args = resizeArgs(inputName, outputName, preset, sized);
      successLabel = `Resized video ready: ${sized.width}x${sized.height}`;
      fallbackError = 'Resizing failed. Try a smaller preset, or an MP4 copy of the video.';
    }

    setBusy(true);
    trackToolEvent(mode, 'process_start');
    // Keep the master buffer and hand each attempt a fresh copy: FFmpeg's
    // writeFile transfers (detaches) the bytes it is given, so reusing the
    // same Uint8Array for the re-encode retry would throw "detached".
    const inputMaster = await file.arrayBuffer();
    const attempt = (jobArgs: string[]) => {
      const handle = runFfmpegJob({
        inputName, input: new Uint8Array(inputMaster.slice(0)), args: jobArgs,
        outputName, outputType, expectedSeconds, fallbackError,
      }, setProgress);
      cancelRef.current = handle.cancel;
      return handle.promise;
    };
    try {
      let blob: Blob;
      try {
        blob = await attempt(args);
      } catch (firstError) {
        const firstMessage = firstError instanceof Error ? firstError.message : '';
        // Fast trim is stream-copy, which MP4 cannot do for every codec
        // (e.g. VP8/VP9 from WebM). The plan says fast "where possible" —
        // where it is not, re-encode automatically instead of failing.
        if (mode !== 'trim-video' || trimMode !== 'fast' || !trimRange || firstMessage === 'Cancelled.') {
          throw firstError;
        }
        setProgress({
          stage: 'Fast copy is not possible for this video codec — re-encoding the clip…',
          percent: 0, elapsedSeconds: 0,
        });
        blob = await attempt(trimArgs(inputName, outputName, trimRange, 'accurate'));
        successLabel += ' (re-encoded, because fast copy was not possible for this codec)';
      }
      setResult({ blob, url: URL.createObjectURL(blob), name: downloadName, label: successLabel });
      trackToolEvent(mode, 'success');
    } catch (e) {
      const message = e instanceof Error ? e.message : fallbackError;
      if (message !== 'Cancelled.') {
        trackToolEvent(mode, 'error');
        setError(message);
      }
    } finally {
      cancelRef.current = null;
      setBusy(false);
      setProgress(null);
    }
  };

  const actionLabel = {
    'video-to-mp3': 'Convert to MP3',
    'trim-video': 'Trim video',
    'resize-video': 'Resize video',
    'video-to-gif': 'Make GIF',
  }[mode];

  const clipControls = (mode === 'trim-video' || mode === 'video-to-gif') && (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${mode}-start`} className={labelClass}>Start time</label>
          <input id={`${mode}-start`} className={inputClass} value={startText} disabled={busy}
            onChange={e => setStartText(e.target.value)} placeholder="0:05" inputMode="text" />
          <input type="range" aria-label="Start time slider" className="mt-2 w-full accent-blue-600"
            min={0} max={Math.max(duration, 0)} step={0.1} disabled={busy || !duration}
            value={Number.isFinite(start) ? Math.min(start, duration || start) : 0}
            onChange={e => setStart(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor={`${mode}-end`} className={labelClass}>End time</label>
          <input id={`${mode}-end`} className={inputClass} value={endText} disabled={busy}
            onChange={e => setEndText(e.target.value)} placeholder="0:20" inputMode="text" />
          <input type="range" aria-label="End time slider" className="mt-2 w-full accent-blue-600"
            min={0} max={Math.max(duration, 0)} step={0.1} disabled={busy || !duration}
            value={Number.isFinite(end) ? Math.min(end, duration || end) : 0}
            onChange={e => setEnd(Number(e.target.value))} />
        </div>
      </div>
      <p className="text-sm text-slate-600" aria-live="polite">
        Clip length: <strong className="text-slate-900">{clipSeconds.toFixed(1)} seconds</strong>
        {mode === 'video-to-gif' && ` (maximum ${GIF_MAX_CLIP_SECONDS} seconds)`}
        {duration > 0 && ` · video length ${formatClock(duration)}`}
      </p>
    </div>
  );

  return (
    <Phase2Shell id={mode} badge={BADGES[mode]}>
      <DropZone
        label={file ? 'Choose a different video' : 'Click to select or drag & drop your video'}
        hint="One video up to 200 MB (MP4, WebM, MOV, MKV, M4V or AVI). Processing runs in your browser — the converter (about 31 MB) downloads on first use, then stays cached. Nothing is uploaded."
        accept={VIDEO_ACCEPT}
        onFile={choose}
        icon={<Film className="h-8 w-8" />}
      />

      {file && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900">
              {file.name}{' '}
              <span className="font-medium text-slate-500">
                · {formatBytes(file.size)}
                {duration > 0 && ` · ${formatClock(duration)}`}
                {dims.width > 0 && ` · ${dims.width}x${dims.height}`}
              </span>
            </p>
            <button type="button" onClick={reset} disabled={busy}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
              <RotateCcw className="h-3.5 w-3.5" /><span>Start over</span>
            </button>
          </div>

          {fileUrl && !previewFailed && (
            <video
              src={fileUrl} controls playsInline preload="metadata"
              className="max-h-[420px] w-full rounded-2xl bg-black"
              aria-label="Video preview"
              onLoadedMetadata={e => onMetadata(e.currentTarget)}
              onError={() => setPreviewFailed(true)}
            />
          )}
          {previewFailed && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800" role="status">
              Your browser cannot preview this video codec, but conversion can still work.
              {mode === 'trim-video' || mode === 'video-to-gif'
                ? ' Type the start and end times from your video player.'
                : ''}
            </p>
          )}

          {mode === 'video-to-mp3' && (
            <fieldset>
              <legend className={labelClass}>MP3 quality</legend>
              <div className="flex flex-wrap gap-2">
                {([128, 192, 320] as Mp3Bitrate[]).map(value => (
                  <button key={value} type="button" disabled={busy} aria-pressed={bitrate === value}
                    onClick={() => setBitrate(value)}
                    className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${bitrate === value ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                    {value} kbps{value === 128 ? ' · voice' : value === 320 ? ' · music' : ' · balanced'}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {clipControls}

          {mode === 'trim-video' && (
            <fieldset>
              <legend className={labelClass}>Trim mode</legend>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} aria-pressed={trimMode === 'fast'}
                  onClick={() => setTrimMode('fast')}
                  className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${trimMode === 'fast' ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                  Fast trim (seconds, nearest keyframe)
                </button>
                <button type="button" disabled={busy} aria-pressed={trimMode === 'accurate'}
                  onClick={() => setTrimMode('accurate')}
                  className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${trimMode === 'accurate' ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                  Frame-accurate (re-encodes, slower)
                </button>
              </div>
            </fieldset>
          )}

          {mode === 'resize-video' && (
            <div className="space-y-4">
              <fieldset>
                <legend className={labelClass}>New size</legend>
                <div className="flex flex-wrap gap-2">
                  {RESIZE_PRESETS.map(option => (
                    <button key={option.value} type="button" disabled={busy} aria-pressed={preset === option.value}
                      onClick={() => setPreset(option.value)}
                      className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${preset === option.value ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                      {option.label} <span className="font-normal opacity-80">· {option.detail}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
              {preset === 'custom' && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="resize-width" className={labelClass}>Width (px)</label>
                    <input id="resize-width" type="number" inputMode="numeric" min={16} max={7680}
                      className={inputClass} value={customWidth} disabled={busy}
                      onChange={e => setCustomWidth(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="resize-height" className={labelClass}>Height (px)</label>
                    <input id="resize-height" type="number" inputMode="numeric" min={16} max={7680}
                      className={inputClass} value={customHeight} disabled={busy || aspectLock}
                      onChange={e => setCustomHeight(e.target.value)} />
                  </div>
                  <label className="flex min-h-11 items-center gap-2 self-end text-sm font-semibold text-slate-700">
                    <input type="checkbox" className="h-5 w-5 accent-blue-600" checked={aspectLock}
                      disabled={busy} onChange={e => setAspectLock(e.target.checked)} />
                    Lock aspect ratio
                  </label>
                </div>
              )}
              {dims.width > 0 && (() => {
                const sized = resizeDimensions(preset, dims.width, dims.height, Number(customWidth), Number(customHeight), aspectLock);
                return 'width' in sized ? (
                  <p className="text-sm text-slate-600" aria-live="polite">
                    Output size: <strong className="text-slate-900">{sized.width}x{sized.height}</strong>
                    {' '}(from {dims.width}x{dims.height})
                  </p>
                ) : null;
              })()}
            </div>
          )}

          {mode === 'video-to-gif' && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <fieldset>
                  <legend className={labelClass}>GIF width</legend>
                  <div className="flex flex-wrap gap-2">
                    {([320, 480, 640] as GifWidth[]).map(value => (
                      <button key={value} type="button" disabled={busy} aria-pressed={gifWidth === value}
                        onClick={() => setGifWidth(value)}
                        className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${gifWidth === value ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                        {value} px
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className={labelClass}>Frame rate</legend>
                  <div className="flex flex-wrap gap-2">
                    {([10, 15, 24] as GifFps[]).map(value => (
                      <button key={value} type="button" disabled={busy} aria-pressed={gifFps === value}
                        onClick={() => setGifFps(value)}
                        className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${gifFps === value ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                        {value} FPS
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
              <p className="text-sm text-slate-600" aria-live="polite">
                Estimated GIF size: <strong className="text-slate-900">about {formatBytes(estimateGifBytes(clipSeconds, gifWidth, gifFps))}</strong>
                {' '}— the real size is shown before download. Smaller width and FPS make a much lighter GIF.
              </p>
            </div>
          )}

          <button type="button" disabled={busy} onClick={() => void run()} className={`${primaryButton} w-full sm:w-auto`}>
            {busy ? 'Working…' : actionLabel}
          </button>
          <p className="text-xs leading-relaxed text-slate-500">
            Large or long videos can take minutes, especially on a phone. Keep this tab open and the screen on until the result is ready.
          </p>
        </div>
      )}

      {busy && progress && (
        <ProgressBox stage={progress.stage} percent={progress.percent}
          elapsedSeconds={progress.elapsedSeconds}
          onCancel={() => cancelRef.current?.()} cancelLabel="Cancel conversion" />
      )}

      <ErrorBox message={error} />
      {error && file && !busy && (
        <button type="button" onClick={() => void run()} className={secondaryButton}>
          Try again
        </button>
      )}

      {result && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <SuccessLine>{result.label} · {formatBytes(result.blob.size)}</SuccessLine>
          {mode === 'video-to-mp3' && (
            <audio src={result.url} controls className="w-full" aria-label="MP3 preview" />
          )}
          {(mode === 'trim-video' || mode === 'resize-video') && (
            <video src={result.url} controls playsInline className="max-h-[420px] w-full rounded-2xl bg-black" aria-label="Result preview" />
          )}
          {mode === 'video-to-gif' && (
            <img src={result.url} alt="Your animated GIF result" className="mx-auto max-w-full rounded-2xl" />
          )}
          <button type="button" className={primaryButton}
            onClick={() => { trackToolEvent(mode, 'download'); saveBlob(result.blob, result.name); }}>
            <Download className="h-4 w-4" />Download {result.name}
          </button>
        </div>
      )}
    </Phase2Shell>
  );
}

export const VideoToMp3View: React.FC = () => <VideoTool mode="video-to-mp3" />;
export const TrimVideoView: React.FC = () => <VideoTool mode="trim-video" />;
export const ResizeVideoView: React.FC = () => <VideoTool mode="resize-video" />;
export const VideoToGifView: React.FC = () => <VideoTool mode="video-to-gif" />;
