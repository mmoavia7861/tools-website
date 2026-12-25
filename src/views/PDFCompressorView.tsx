import React, { useState, useRef } from 'react';
import {
  FileText,
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Sliders,
  Cpu,
  X
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import {
  validatePdfBytes,
  formatBytes,
  formatReduction,
  optimizePdfLocally,
  type CompressionPreset,
  type CompressionResult
} from '../utils/pdf';
import { selectBatchFiles, uniqueOutputNames } from '../utils/batchPdf';
import { createZip } from '../utils/splitPdf';

export const COMPRESS_MAX_FILES = 10;
const COMPRESS_MAX_FILE_BYTES = 25 * 1024 * 1024;
const COMPRESS_MAX_TOTAL_BYTES = 100 * 1024 * 1024;

interface BatchSource {
  name: string;
  size: number;
  buffer: Uint8Array;
}

interface BatchResult {
  name: string;
  outputName: string;
  result: CompressionResult;
}

const downloadBlob = (data: Uint8Array, name: string, type: string) => {
  const blob = new Blob([data as unknown as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const PDFCompressorView: React.FC = () => {
  const [sources, setSources] = useState<BatchSource[]>([]);
  const [preset, setPreset] = useState<CompressionPreset>('balanced');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [results, setResults] = useState<BatchResult[]>([]);
  const [notices, setNotices] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const addFiles = async (files: File[]) => {
    setResults([]);
    const candidates: BatchSource[] = [];
    const problems: string[] = [];
    for (const file of files) {
      try {
        const buffer = new Uint8Array(await file.arrayBuffer());
        const validation = validatePdfBytes(buffer);
        if (!validation.valid) {
          problems.push(`${file.name}: ${validation.error || 'not a readable PDF.'}`);
        } else {
          candidates.push({ name: file.name, size: file.size, buffer });
        }
      } catch {
        problems.push(`${file.name}: could not be read.`);
      }
    }
    const { accepted, skipped } = selectBatchFiles(
      candidates,
      sources,
      COMPRESS_MAX_FILES,
      COMPRESS_MAX_FILE_BYTES,
      COMPRESS_MAX_TOTAL_BYTES
    );
    setSources(accepted);
    setNotices([...problems, ...skipped]);
  };

  const handleCompress = async () => {
    if (sources.length === 0) return;
    setIsProcessing(true);
    setProgress(0);
    setNotices([]);
    setResults([]);
    const done: BatchResult[] = [];
    const problems: string[] = [];
    const outputNames = uniqueOutputNames(
      sources.map(source => `${source.name.replace(/\.[^.]+$/, '') || 'document'}-compressed.pdf`)
    );
    for (let index = 0; index < sources.length; index += 1) {
      const source = sources[index];
      setProgressLabel(`Compressing ${index + 1} of ${sources.length}: ${source.name}`);
      try {
        const result = await optimizePdfLocally(source.buffer, preset, (imagesDone, imagesTotal) => {
          const fileShare = imagesTotal ? imagesDone / imagesTotal : 1;
          setProgress(Math.round(((index + fileShare) / sources.length) * 100));
        });
        done.push({ name: source.name, outputName: outputNames[index], result });
      } catch (err: unknown) {
        problems.push(
          `${source.name}: ${err instanceof Error ? err.message : 'compression failed.'}`
        );
      }
      setProgress(Math.round(((index + 1) / sources.length) * 100));
    }
    setResults(done);
    setNotices(problems);
    setIsProcessing(false);
    setProgressLabel('');
  };

  const handleReset = () => {
    setSources([]);
    setResults([]);
    setNotices([]);
    setProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const totalOriginal = results.reduce((sum, item) => sum + item.result.originalSize, 0);
  const totalCompressed = results.reduce((sum, item) => sum + item.result.compressedSize, 0);

  return (
    <>
      <SEOHead
        title="Compress PDF Online Free | ToolsCresta"
        description="Compress PDF files online free, up to 10 at once, with adjustable quality settings. See real before-and-after file sizes and download the smaller PDFs securely. On-device privacy first."
        canonicalPath="/compress-pdf"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta Compress PDF Online Free',
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />

      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200/80 mb-3">
              <FileText className="h-3.5 w-3.5" />
              <span>Honest Compression • Batch up to 10 PDFs • Zero File Retention</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Compress PDF Online Free
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Reduce PDF file size for easy email sharing and uploads — one file or a batch of
              up to 10. Compares genuine before-and-after byte counts with total privacy.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-8">
            <div
              onDrop={e => {
                e.preventDefault();
                if (e.dataTransfer.files.length > 0) void addFiles([...e.dataTransfer.files]);
              }}
              onDragOver={e => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-blue-500 hover:bg-blue-50/20 transition group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                multiple
                className="hidden"
                aria-label="Select PDF files to compress"
                onChange={e => {
                  if (e.target.files && e.target.files.length > 0) void addFiles([...e.target.files]);
                  e.target.value = '';
                }}
              />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 group-hover:scale-105 transition">
                <UploadCloud className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                Click to select or drag &amp; drop your PDFs
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Up to {COMPRESS_MAX_FILES} PDFs at once, 25 MB each and 100 MB in total.
                Compressed in your browser — nothing is uploaded.
              </p>
            </div>

            {sources.length > 0 && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      {sources.length} {sources.length === 1 ? 'PDF' : 'PDFs'} ready —{' '}
                      {formatBytes(sources.reduce((sum, source) => sum + source.size, 0))} in total
                    </h2>
                    <button
                      type="button"
                      onClick={handleReset}
                      disabled={isProcessing}
                      className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Start over</span>
                    </button>
                  </div>
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {sources.map((source, index) => (
                      <li key={`${source.name}-${index}`} className="flex items-center gap-3 px-4 py-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                        <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{source.name}</span>
                        <span className="text-xs text-slate-500">{formatBytes(source.size)}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${source.name}`}
                          disabled={isProcessing}
                          onClick={() => {
                            setSources(sources.filter((_, i) => i !== index));
                            setResults([]);
                          }}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <span className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Sliders className="h-4 w-4 text-blue-600" />
                    <span>Select Compression Preset</span>
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(
                      [
                        ['light', 'Light Compression', 'Re-encodes embedded images at high quality (max 2000px). Smallest quality change, modest size saving.'],
                        ['balanced', 'Balanced', 'Downscales embedded images to max 1500px and recompresses them. Text stays selectable.'],
                        ['strong', 'Strong Compression', 'Downscales embedded images to max 1000px at lower quality for the smallest file. Images will look softer.']
                      ] as [CompressionPreset, string, string][]
                    ).map(([id, label, hint]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => { setPreset(id); setResults([]); }}
                        disabled={isProcessing}
                        className={`p-4 rounded-xl border text-left transition ${
                          preset === id
                            ? 'border-blue-600 bg-blue-50/70 shadow-xs ring-1 ring-blue-600'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center justify-between">
                          <span className="font-bold text-sm text-slate-900">{label}</span>
                          {id === 'balanced' && (
                            <span className="text-[10px] font-semibold uppercase bg-blue-600 text-white rounded-md px-1.5 py-0.5">
                              Recommended
                            </span>
                          )}
                        </span>
                        <span className="block text-xs text-slate-500 mt-1">{hint}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <Cpu className="h-4 w-4 text-emerald-600" />
                  <span>On-device browser compression — your files never leave this device, and text stays selectable.</span>
                </p>

                <button
                  type="button"
                  onClick={() => void handleCompress()}
                  disabled={isProcessing}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {isProcessing ? (
                    <>
                      <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{progressLabel || 'Compressing'} ({progress}%)...</span>
                    </>
                  ) : (
                    <span>
                      Compress {sources.length === 1 ? 'Document' : `${sources.length} PDFs`} Now
                    </span>
                  )}
                </button>
                {isProcessing && (
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar"
                    aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Compress progress">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                )}
              </div>
            )}

            {notices.length > 0 && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Compression Notice</p>
                  {notices.map((notice, index) => (
                    <p key={index} className="mt-0.5">{notice}</p>
                  ))}
                </div>
              </div>
            )}

            {results.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>
                    {results.length === 1
                      ? results[0].result.isReduced
                        ? 'Optimization Completed'
                        : 'Already Optimized — Original Returned'
                      : `${results.length} PDFs compressed — ${formatBytes(totalOriginal)} to ${formatBytes(totalCompressed)}`}
                  </span>
                </div>

                <ul className="space-y-3">
                  {results.map(item => (
                    <li key={item.outputName} className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">
                            {formatBytes(item.result.originalSize)} →{' '}
                            {formatBytes(item.result.compressedSize)} (
                            {formatReduction(item.result.reductionPercentage, item.result.isReduced)})
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadBlob(item.result.outputData, item.outputName, 'application/pdf')}
                          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{item.result.isReduced ? 'Download' : 'Download original'}</span>
                        </button>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.result.message}</p>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-col sm:flex-row gap-3">
                  {results.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadBlob(
                          createZip(results.map(item => ({ name: item.outputName, data: item.result.outputData }))),
                          'toolscresta-compressed-pdfs.zip',
                          'application/zip'
                        )
                      }
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition"
                    >
                      <Download className="h-4 w-4" />
                      <span>Download All as ZIP</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    Compress More
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-12">
            <AdSlot slotId="pdf-page-bottom" format="horizontal" />
          </div>

          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                How PDF Compression Actually Works
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                In most large PDFs, embedded images take up nearly all of the file size. ToolsCresta downscales and
                re-encodes those images in your browser and compacts the document structure, without rasterizing
                pages — so text stays selectable and sharp. If a file cannot be made smaller, your original is
                returned unchanged. You can compress up to {COMPRESS_MAX_FILES} PDFs in one batch
                (25 MB each, 100 MB in total) and download them together as one ZIP.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Image Recompression</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Embedded photos are downscaled to the preset&apos;s maximum dimension and re-encoded as JPEG.
                  An image is only replaced when the new version is actually smaller, so well-compressed
                  images are left alone.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Structure Compaction</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Cross-reference tables and object dictionaries are packed into compressed object streams.
                  On image-heavy files this is a small saving; the images are where the real size is.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Why We Report Honestly</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Some images cannot be recompressed in the browser (for example scanned JBIG2 or transparent images); those are left unchanged and counted in the result message.
                  ToolsCresta reports real before-and-after byte counts honestly and never fabricates artificial savings percentages.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
