import React, { useState, useRef, useEffect } from 'react';
import {
  Video,
  UploadCloud,
  Download,
  Play,
  Pause,
  Sliders,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Zap,
  Sparkles,
  RotateCcw,
  Film,
  HardDrive,
  Clock,
  Ratio
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  calculateTargetDimensions,
  capBitrateToOriginal,
  estimateCompressedSize,
  fixWebmDuration,
  formatVideoDuration,
  getPresetConfig,
  outputFormatForMime,
  pickRecorderMimeType,
  validateVideoFile,
  LARGE_VIDEO_BYTES,
  type CompressionPreset
} from '../utils/videoCompressorUtils';

/** Some WebM files report Infinity until seeked; resolve the real duration. */
function readVideoDuration(video: HTMLVideoElement): Promise<number> {
  if (Number.isFinite(video.duration) && video.duration > 0) {
    return Promise.resolve(video.duration);
  }
  return new Promise((resolve) => {
    const done = () => {
      video.removeEventListener('durationchange', done);
      resolve(Number.isFinite(video.duration) ? video.duration : 0);
    };
    video.addEventListener('durationchange', done);
    try {
      video.currentTime = Number.MAX_SAFE_INTEGER;
    } catch {
      done();
    }
    window.setTimeout(done, 1500);
  });
}

export const VideoCompressorView: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [videoDimensions, setVideoDimensions] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0
  });

  // Settings
  const [preset, setPreset] = useState<CompressionPreset>('balanced');
  const [resolution, setResolution] = useState<number>(1280); // max dimension
  const [targetBitrateKbps, setTargetBitrateKbps] = useState<number>(1500);
  const [targetFps, setTargetFps] = useState<number>(30);
  const [audioBitrateKbps, setAudioBitrateKbps] = useState<number>(128);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [outputMimeType, setOutputMimeType] = useState<string | null>(null);

  // Processing state
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [statusText, setStatusText] = useState<string>('');
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);
  const [compressedUrl, setCompressedUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const cancelRequestedRef = useRef<boolean>(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  const supportedMimeType =
    typeof MediaRecorder !== 'undefined'
      ? pickRecorderMimeType((m) => MediaRecorder.isTypeSupported(m))
      : null;

  // When preset changes, apply default parameters
  const applyPreset = (newPreset: CompressionPreset) => {
    setPreset(newPreset);
    if (newPreset !== 'custom') {
      const config = getPresetConfig(newPreset, videoDuration || 30);
      setResolution(config.maxDimension);
      setTargetBitrateKbps(config.targetBitrateKbps);
      setTargetFps(config.frameRate);
      setAudioBitrateKbps(config.audioBitrateKbps);
    }
  };

  const handleFileSelect = (file: File) => {
    setErrorMessage(null);
    setNoticeMessage(null);
    setCompressedBlob(null);
    setOutputMimeType(null);
    if (compressedUrl) {
      URL.revokeObjectURL(compressedUrl);
      setCompressedUrl(null);
    }

    const validationError = validateVideoFile(file);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }
    if (file.size > LARGE_VIDEO_BYTES) {
      setNoticeMessage(
        'Large video: compression runs in real time in your browser, so it will take about as long as the video itself. Keep this tab open and plugged in.'
      );
    }

    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }

    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setVideoUrl(url);

    // Read metadata
    const tempVideo = document.createElement('video');
    tempVideo.preload = 'metadata';
    tempVideo.src = url;
    tempVideo.onloadedmetadata = async () => {
      const duration = await readVideoDuration(tempVideo);
      setVideoDuration(duration);
      setVideoDimensions({
        width: tempVideo.videoWidth || 1280,
        height: tempVideo.videoHeight || 720
      });
      const config = getPresetConfig('balanced', duration || 30);
      setTargetBitrateKbps(config.targetBitrateKbps);
      setAudioBitrateKbps(config.audioBitrateKbps);
    };
    tempVideo.onerror = () => {
      setErrorMessage(
        'This browser could not read that video. The format/codec may be unsupported here (for example some MKV/AVI files). Try an MP4 or WebM file.'
      );
      setSelectedFile(null);
      setVideoUrl(null);
      URL.revokeObjectURL(url);
    };
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      if (e.dataTransfer.files.length > 1) {
        setNoticeMessage('Only the first video was loaded — compress one video at a time.');
      }
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  // Compression Pipeline
  const startCompression = async () => {
    if (!selectedFile || !videoUrl) return;
    if (typeof MediaRecorder === 'undefined' || !supportedMimeType) {
      setErrorMessage(
        'This browser does not support in-browser video recording (MediaRecorder), so compression cannot run here. Try a recent Chrome, Edge, Firefox, or Safari.'
      );
      return;
    }

    setIsCompressing(true);
    setProgressPercent(0);
    setStatusText('Preparing video encoder...');
    setErrorMessage(null);
    setNoticeMessage(null);
    setCompressedBlob(null);
    if (compressedUrl) {
      URL.revokeObjectURL(compressedUrl);
      setCompressedUrl(null);
    }
    cancelRequestedRef.current = false;

    const mimeType = supportedMimeType;
    const format = outputFormatForMime(mimeType);
    const effectiveBitrateKbps = capBitrateToOriginal(
      targetBitrateKbps,
      selectedFile.size,
      videoDuration,
      audioBitrateKbps
    );

    let video: HTMLVideoElement | null = null;
    let audioCtx: AudioContext | null = null;
    let mediaRecorder: MediaRecorder | null = null;
    let animFrameId = 0;
    let settled = false;

    const cleanup = () => {
      cancelAnimationFrame(animFrameId);
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        try { mediaRecorder.stop(); } catch { /* already stopped */ }
      }
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => undefined);
      }
      cleanupRef.current = null;
    };
    cleanupRef.current = cleanup;

    try {
      video = document.createElement('video');
      video.src = videoUrl;
      video.muted = false;
      video.playsInline = true;
      video.crossOrigin = 'anonymous';

      await new Promise<void>((resolve, reject) => {
        video!.onloadedmetadata = () => resolve();
        video!.onerror = () => reject(new Error('Failed to load video source for encoding'));
      });
      const duration = (await readVideoDuration(video)) || videoDuration || 1;
      video.currentTime = 0;

      const { width: targetW, height: targetH } = calculateTargetDimensions(
        video.videoWidth,
        video.videoHeight,
        resolution
      );

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) throw new Error('Failed to create canvas rendering context');

      // Audio is best-effort: silent videos (or browsers that block the
      // audio graph) still compress, just without an audio track.
      const tracks: MediaStreamTrack[] = [...canvas.captureStream(targetFps).getVideoTracks()];
      try {
        audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        await audioCtx.resume();
        const source = audioCtx.createMediaElementSource(video);
        const dest = audioCtx.createMediaStreamDestination();
        source.connect(dest);
        tracks.push(...dest.stream.getAudioTracks());
      } catch {
        audioCtx = null;
      }
      const combinedStream = new MediaStream(tracks);

      const recordedChunks: Blob[] = [];
      mediaRecorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: effectiveBitrateKbps * 1000,
        audioBitsPerSecond: audioBitrateKbps * 1000
      });
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordedChunks.push(e.data);
      };

      const recorded = new Promise<Blob>((resolve, reject) => {
        mediaRecorder!.onstop = () => {
          if (settled) return;
          settled = true;
          resolve(new Blob(recordedChunks, { type: mimeType }));
        };
        mediaRecorder!.onerror = () => {
          if (settled) return;
          settled = true;
          reject(new Error('The browser encoder stopped unexpectedly. Try a lower resolution or bitrate.'));
        };
      });

      await video.play();
      // Start recording only once playback is running, otherwise the
      // encoder captures blank/silent lead-in and the output runs long.
      ctx.drawImage(video, 0, 0, targetW, targetH);
      mediaRecorder.start(250);
      const startedAt = performance.now();

      const renderLoop = () => {
        if (cancelRequestedRef.current || !video) return;
        ctx.drawImage(video, 0, 0, targetW, targetH);
        const progress = Math.min(99, Math.round((video.currentTime / duration) * 100));
        setProgressPercent(progress);
        setStatusText(
          `Compressing to ${format.label}: ${progress}% \u2022 ${targetW}\u00d7${targetH} \u2022 real-time encoding`
        );
        if (!video.ended && !video.paused) {
          animFrameId = requestAnimationFrame(renderLoop);
        }
      };
      animFrameId = requestAnimationFrame(renderLoop);

      await new Promise<void>((resolve) => {
        const finish = () => resolve();
        video!.onended = finish;
        const cancelWatch = window.setInterval(() => {
          if (cancelRequestedRef.current) {
            window.clearInterval(cancelWatch);
            resolve();
          }
        }, 150);
        video!.addEventListener('ended', () => window.clearInterval(cancelWatch), { once: true });
      });

      if (cancelRequestedRef.current) {
        cleanup();
        setNoticeMessage('Compression cancelled. No file was created.');
        setProgressPercent(0);
        setStatusText('');
        return;
      }

      setStatusText('Finalizing video container and audio tracks...');
      setProgressPercent(100);
      cancelAnimationFrame(animFrameId);
      ctx.drawImage(video, 0, 0, targetW, targetH);
      if (mediaRecorder.state !== 'inactive') mediaRecorder.stop();
      let resultBlob = await recorded;
      const elapsedMs = performance.now() - startedAt;

      if (resultBlob.size === 0) {
        throw new Error('Compression produced an empty file. Try a different preset or browser.');
      }

      // MediaRecorder WebM has no duration metadata (players show 0:00);
      // inject the real duration. MP4 output is left untouched.
      if (mimeType.includes('webm')) {
        const bytes = new Uint8Array(await resultBlob.arrayBuffer());
        const fixed = fixWebmDuration(bytes, Math.round(duration * 1000) || Math.round(elapsedMs));
        resultBlob = new Blob([fixed.buffer as ArrayBuffer], { type: mimeType });
      }

      setOutputMimeType(mimeType);
      setCompressedBlob(resultBlob);
      setCompressedUrl(URL.createObjectURL(resultBlob));
      if (resultBlob.size >= selectedFile.size) {
        setNoticeMessage(
          'The compressed file is not smaller than the original — this video is already efficiently encoded. Try Maximum Compression or a lower bitrate.'
        );
      }
    } catch (err: unknown) {
      if (!cancelRequestedRef.current) {
        setErrorMessage(err instanceof Error ? err.message : 'Video compression encountered an unexpected issue.');
      }
    } finally {
      cleanup();
      setIsCompressing(false);
    }
  };

  const handleCancel = () => {
    cancelRequestedRef.current = true;
    setStatusText('Cancelling...');
  };

  const handleDownload = () => {
    if (!compressedBlob || !selectedFile) return;

    const ext = outputFormatForMime(compressedBlob.type).extension;
    const originalName =
      selectedFile.name.replace(/\.[^/.]+$/, '').replace(/[^\w\- ]+/g, '').trim() || 'video';
    const filename = `${originalName}-compressed.${ext}`;

    const a = document.createElement('a');
    a.href = compressedUrl || '';
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleReset = () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (compressedUrl) URL.revokeObjectURL(compressedUrl);
    setSelectedFile(null);
    setVideoUrl(null);
    setCompressedBlob(null);
    setCompressedUrl(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const effectiveBitrateKbps = selectedFile
    ? capBitrateToOriginal(targetBitrateKbps, selectedFile.size, videoDuration, audioBitrateKbps)
    : targetBitrateKbps;
  const estimatedBytes = estimateCompressedSize(videoDuration, effectiveBitrateKbps, audioBitrateKbps);
  const outputFormat = outputFormatForMime(outputMimeType || supportedMimeType || 'video/webm');

  // Compute reduction metrics
  const originalSize = selectedFile?.size || 0;
  const newSize = compressedBlob?.size || 0;
  const sizeDiff = originalSize - newSize;
  const reductionPercent = originalSize > 0 && newSize > 0
    ? Math.round(((originalSize - newSize) / originalSize) * 100)
    : 0;

  return (
    <>
      <SEOHead
        title="Compress Video Online Free – Reduce Video File Size | ToolsCresta"
        description="Compress MP4, WebM, and MOV videos online for free. Shrink video file sizes for Discord, WhatsApp, and email without uploading files to cloud servers. 100% on-device."
        canonicalPath="/compress-video"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta Compress Video Online Free',
          applicationCategory: 'MultimediaApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />

      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200/80 mb-3">
              <Film className="h-3.5 w-3.5" />
              <span>Hardware-Accelerated Client Video Compression • 100% On-Device Privacy</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Compress Video Online Free
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Reduce video size for Discord, WhatsApp, and email. Downscale resolution, tune bitrate,
              and compress MP4, WebM, or MOV files directly on your computer with zero server uploads.
            </p>
          </div>

          {!selectedFile ? (
            /* Upload Zone */
            <div className="max-w-3xl mx-auto">
              <div
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-12 text-center hover:border-blue-500 hover:bg-blue-50/20 transition group bg-white shadow-xs"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-matroska,.mp4,.webm,.mov,.mkv"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileSelect(e.target.files[0]);
                    }
                  }}
                />
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 group-hover:scale-105 transition">
                  <Video className="h-8 w-8" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">
                  Select or drag &amp; drop your video to compress
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Supports MP4, WebM, MOV, and MKV files up to 500 MB. Processed entirely within your browser memory; encoding runs in real time.
                </p>
              </div>

              {errorMessage && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>
          ) : (
            /* Compression Workspace */
            <div className="space-y-8">
              {/* Top Video Summary */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shrink-0">
                    <Film className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 truncate max-w-xs sm:max-w-md">
                      {selectedFile.name}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                      <span className="flex items-center gap-1">
                        <HardDrive className="h-3 w-3 text-slate-400" />
                        {formatBytes(selectedFile.size)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-400" />
                        {formatVideoDuration(videoDuration)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Ratio className="h-3 w-3 text-slate-400" />
                        {videoDimensions.width}×{videoDimensions.height}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isCompressing}
                  onClick={handleReset}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
                >
                  Choose Different Video
                </button>
              </div>

              {(errorMessage || noticeMessage) && (
                <div
                  className={`rounded-xl border p-4 text-xs flex items-start gap-2.5 ${
                    errorMessage
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                  role="status"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMessage || noticeMessage}</span>
                </div>
              )}

              {/* Main Layout: Video Preview (Left) vs Settings & Compression (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left 7 Cols: Video Preview Player */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="bg-slate-900 rounded-2xl overflow-hidden shadow-md border border-slate-800">
                    <div className="p-3 bg-slate-950 flex items-center justify-between border-b border-slate-800 text-xs text-slate-300">
                      <span className="font-semibold flex items-center gap-1.5">
                        <Video className="h-3.5 w-3.5 text-blue-400" />
                        <span>Source Video Preview</span>
                      </span>
                      <span className="font-mono text-slate-400">
                        {videoDimensions.width}×{videoDimensions.height} • {formatVideoDuration(videoDuration)}
                      </span>
                    </div>
                    {videoUrl && (
                      <video
                        src={videoUrl}
                        controls
                        className="w-full max-h-[420px] bg-black object-contain"
                      />
                    )}
                  </div>

                  {/* Compressed Output Preview (When available) */}
                  {compressedUrl && compressedBlob && (
                    <div className="bg-white rounded-2xl border-2 border-emerald-500/80 shadow-md p-5 space-y-4 animate-in fade-in">
                      <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
                        <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                          <span>Compression Complete!</span>
                        </div>
                        <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-1 rounded-full">
                          {reductionPercent > 0
                            ? `-${reductionPercent}% Smaller`
                            : 'Not smaller than original'}
                        </span>
                      </div>

                      {/* Comparison Stats */}
                      <div className="grid grid-cols-3 gap-3 bg-emerald-50/60 rounded-xl p-3 text-center border border-emerald-100">
                        <div>
                          <p className="text-[11px] text-slate-500 uppercase font-semibold">Original</p>
                          <p className="text-sm font-bold text-slate-800">{formatBytes(originalSize)}</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500 uppercase font-semibold">Compressed</p>
                          <p className="text-sm font-bold text-emerald-700">{formatBytes(newSize)}</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500 uppercase font-semibold">Storage Saved</p>
                          <p className="text-sm font-bold text-emerald-800">
                            {sizeDiff > 0 ? formatBytes(sizeDiff) : '0 Bytes'}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600">
                        Output format: <strong>{outputFormat.label}</strong> \u2022 Duration:{' '}
                        {formatVideoDuration(videoDuration)}
                      </p>

                      {/* Compressed Video Player */}
                      <video
                        src={compressedUrl}
                        controls
                        className="w-full rounded-xl max-h-[360px] bg-black object-contain shadow-xs"
                      />

                      {/* Download Button */}
                      <button
                        type="button"
                        onClick={handleDownload}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 px-6 font-bold text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-700 transition"
                      >
                        <Download className="h-5 w-5" />
                        <span>Download Compressed {outputFormat.extension.toUpperCase()} ({formatBytes(newSize)})</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Right 5 Cols: Presets & Encoding Controls */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Sliders className="h-4 w-4 text-blue-600" />
                      <span>Compression Target</span>
                    </h3>

                    {/* Presets Grid */}
                    <div className="grid grid-cols-1 gap-2.5">
                      {[
                        {
                          id: 'discord',
                          title: 'Discord & Email (< 25 MB)',
                          desc: 'Fits email and chat attachment limits'
                        },
                        {
                          id: 'whatsapp',
                          title: 'WhatsApp & Messenger (< 16 MB)',
                          desc: 'Rapid mobile sharing and streaming'
                        },
                        {
                          id: 'balanced',
                          title: 'Balanced 720p (~50% smaller)',
                          desc: 'Crisp picture quality with great savings'
                        },
                        {
                          id: 'extreme',
                          title: 'Maximum Archival (480p, ~75% smaller)',
                          desc: 'Smallest file size for archiving'
                        },
                        {
                          id: 'custom',
                          title: 'Custom Bitrate & Resolution',
                          desc: 'Manual control over resolution and kbps'
                        }
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={isCompressing}
                          onClick={() => applyPreset(item.id as CompressionPreset)}
                          className={`rounded-xl border p-3 text-left transition flex items-start justify-between ${
                            preset === item.id
                              ? 'border-blue-600 bg-blue-50/60 shadow-xs'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">{item.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                          </div>
                          {preset === item.id && (
                            <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                          )}
                        </button>
                      ))}
                    </div>

                    {/* Detailed Fine-Tuning */}
                    <div className="pt-3 border-t border-slate-100 space-y-4">
                      {/* Resolution Selector */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Max Resolution Limit
                        </label>
                        <select
                          disabled={isCompressing}
                          value={resolution}
                          onChange={(e) => {
                            setResolution(parseInt(e.target.value));
                            setPreset('custom');
                          }}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                        >
                          <option value={1920}>Original / 1080p Full HD (1920 max)</option>
                          <option value={1280}>720p HD Ready (1280 max - Recommended)</option>
                          <option value={854}>480p Standard Definition (854 max)</option>
                          <option value={640}>360p Compact Web (640 max)</option>
                        </select>
                      </div>

                      {/* Frame rate */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Frame Rate
                        </label>
                        <select
                          value={targetFps}
                          disabled={isCompressing}
                          onChange={(e) => {
                            setTargetFps(parseInt(e.target.value));
                            setPreset('custom');
                          }}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none disabled:opacity-50"
                        >
                          <option value={24}>24 fps (film)</option>
                          <option value={25}>25 fps</option>
                          <option value={30}>30 fps (recommended)</option>
                          <option value={60}>60 fps (smooth motion, larger file)</option>
                        </select>
                      </div>

                      {/* Video Bitrate */}
                      <div>
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                          <span>Target Bitrate:</span>
                          <span className="font-mono text-blue-600">{targetBitrateKbps} kbps</span>
                        </div>
                        <input
                          disabled={isCompressing}
                          type="range"
                          min={300}
                          max={6000}
                          step={100}
                          value={targetBitrateKbps}
                          onChange={(e) => {
                            setTargetBitrateKbps(parseInt(e.target.value));
                            setPreset('custom');
                          }}
                          className="w-full accent-blue-600"
                        />
                        <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                          <span>300 kbps (High Compression)</span>
                          <span>6000 kbps (Near Lossless)</span>
                        </div>
                      </div>

                      {/* Estimated Size Card */}
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600 font-medium">Estimated Output Size:</span>
                          <span className="font-bold text-slate-900 font-mono">
                            ~{formatBytes(estimatedBytes)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Output format: <strong>{outputFormat.label}</strong> (.{outputFormat.extension})
                          {' \u2022 '}video {effectiveBitrateKbps} kbps + audio {audioBitrateKbps} kbps.
                          Encoding runs in real time (about as long as the video).
                        </p>
                      </div>
                    </div>

                    {/* Compression Action Button / Progress */}
                    {isCompressing ? (
                      <div className="space-y-3 pt-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-blue-700">{statusText}</span>
                          <span className="font-mono font-bold text-blue-900">{progressPercent}%</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                          <div
                            className="bg-blue-600 h-full rounded-full transition-all duration-150 ease-out"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleCancel}
                          className="w-full py-2 rounded-xl border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 transition"
                        >
                          Cancel Compression
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={startCompression}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 transition"
                      >
                        <Zap className="h-4 w-4" />
                        <span>Compress Video Now</span>
                      </button>
                    )}
                  </div>

                  {/* Privacy Badge */}
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 flex items-start gap-3">
                    <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Pure Client-Side Video Processing</p>
                      <p className="mt-0.5 text-emerald-800">
                        Video stream decoding, canvas scaling, and audio tracks are re-encoded locally using your computer&apos;s GPU and CPU. No video is ever uploaded to any cloud server.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Reserved Ad */}
          <div className="mt-12">
            <AdSlot slotId="video-compressor-bottom" format="horizontal" />
          </div>

          {/* Educational Guide */}
          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                How to Compress Video Files Without Losing Quality
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Video files from phones and screen recorders often have excessive bitrates that exceed message limits.
                ToolsCresta uses hardware-accelerated MediaRecorder encoding to reduce storage while keeping text and movement sharp.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Target File Limits</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Easily fit large videos under Discord&apos;s 25 MB limit or WhatsApp&apos;s 16 MB limit with dedicated one-click presets.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Resolution Downscaling</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Downscale 4K or 1080p clips to 720p HD with proportional aspect ratio preservation, cutting file sizes by up to 60%.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Zero Data Uploads</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Your confidential family clips, video recordings, and presentations never touch an external server or CDN.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
