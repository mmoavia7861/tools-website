import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, CalendarDays, Check, ChevronLeft, ChevronRight, Download,
  Eye, PenLine, RotateCcw, ShieldCheck, Type, Undo2, UploadCloud, X, ZoomIn, ZoomOut,
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import { renderPdfPageToDataUrl } from '../utils/pdfRenderer';
import {
  inspectFillPdf, applyFillPdf, filledPdfName, todayDateText, canDrawAsPdfText,
  type FillAnnotation, type FillField, type FillInspection,
} from '../utils/fillPdfForm';
import { TOOL_FILL_FORM_ENABLED } from '../data/featureFlags';
import { trackToolEvent } from '../utils/toolAnalytics';

type Mode = 'text' | 'tick' | 'date';
interface Snapshot { annotations: FillAnnotation[]; fieldValues: Record<string, string | boolean> }

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Render script text (e.g. Urdu) with the browser's own fonts so shaping
 * is correct, as a transparent PNG the PDF writer can place exactly. */
async function renderTextImage(ann: FillAnnotation): Promise<FillAnnotation> {
  if (ann.kind === 'tick' || canDrawAsPdfText(ann.text)) return ann;
  const scale = 4;
  const size = Math.max(6, ann.fontSize);
  const lines = ann.text.split('\n');
  const measure = document.createElement('canvas').getContext('2d');
  if (!measure) return ann;
  measure.font = `${size * scale}px sans-serif`;
  const width = Math.ceil(Math.max(...lines.map(line => measure.measureText(line).width), 1)) + 8;
  const lineHeight = size * scale * 1.35;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.ceil(lineHeight * lines.length) + 8;
  const ctx = canvas.getContext('2d');
  if (!ctx) return ann;
  ctx.font = `${size * scale}px sans-serif`;
  ctx.fillStyle = ann.color || '#111827';
  ctx.textBaseline = 'top';
  lines.forEach((line, i) => ctx.fillText(line, 4, 4 + i * lineHeight));
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return ann;
  return {
    ...ann,
    imagePng: new Uint8Array(await blob.arrayBuffer()),
    imageWidthPt: canvas.width / scale,
    imageHeightPt: canvas.height / scale,
  };
}

const RELATED = [
  ['/sign-pdf/', 'Sign PDF'],
  ['/edit-pdf/', 'PDF Editor'],
  ['/compress-pdf/', 'Compress PDF'],
  ['/pdf-to-text/', 'PDF to Text Converter'],
] as const;

export const FillPdfFormView: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [inspection, setInspection] = useState<FillInspection | null>(null);
  const [page, setPage] = useState(0);
  const [pageImage, setPageImage] = useState('');
  const [mode, setMode] = useState<Mode>('text');
  const [annotations, setAnnotations] = useState<FillAnnotation[]>([]);
  const [fieldValues, setFieldValues] = useState<Record<string, string | boolean>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<Snapshot[]>([]);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [filledBytes, setFilledBytes] = useState<Uint8Array | null>(null);
  const [previewImage, setPreviewImage] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const idRef = useRef(0);

  const selected = annotations.find(a => a.id === selectedId) || null;
  const fillableFields = (inspection?.fields || []).filter(
    f => ['text', 'checkbox', 'radio', 'dropdown', 'optionList'].includes(f.type),
  );

  const snapshot = () => {
    setUndoStack(prev => [...prev.slice(-49), {
      annotations: annotations.map(a => ({ ...a })),
      fieldValues: { ...fieldValues },
    }]);
  };

  const invalidatePreview = () => { setFilledBytes(null); setPreviewImage(''); };

  const undo = () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack(prev => prev.slice(0, -1));
    setAnnotations(last.annotations);
    setFieldValues(last.fieldValues);
    setSelectedId(null);
    invalidatePreview();
  };

  const reset = () => {
    setFile(null); setBytes(null); setInspection(null); setPage(0); setPageImage('');
    setAnnotations([]); setFieldValues({}); setSelectedId(null); setUndoStack([]);
    setError(''); invalidatePreview();
  };

  const choose = async (chosen: File) => {
    reset();
    if (!/\.pdf$/i.test(chosen.name) && chosen.type !== 'application/pdf') {
      setError('Please choose a PDF file (.pdf).');
      return;
    }
    setBusy(true);
    try {
      const data = new Uint8Array(await chosen.arrayBuffer());
      const inspected = await inspectFillPdf(chosen.name, data);
      setFile(chosen);
      setBytes(data);
      setInspection(inspected);
      setFieldValues(Object.fromEntries(inspected.fields.map(f => [f.name, f.value])));
      trackToolEvent('fill-pdf-form', 'file_selected');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This PDF could not be opened.');
    } finally {
      setBusy(false);
    }
  };

  // Render the current page (original, or the filled preview bytes).
  useEffect(() => {
    const source = filledBytes || bytes;
    if (!source || !inspection) return;
    let cancelled = false;
    renderPdfPageToDataUrl(source, page, { scale: 2 })
      .then(url => { if (!cancelled) { if (filledBytes) setPreviewImage(url); else setPageImage(url); } })
      .catch(() => { if (!cancelled) setError('This page could not be previewed. The PDF may be damaged.'); });
    return () => { cancelled = true; };
  }, [bytes, filledBytes, inspection, page]);

  const placeOnPage = (event: React.MouseEvent<HTMLDivElement>) => {
    if (filledBytes) return; // previewing the finished file; edit again to change
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    snapshot();
    const id = `ann-${++idRef.current}`;
    const ann: FillAnnotation = {
      id,
      kind: mode,
      pageIndex: page,
      x, y,
      text: mode === 'tick' ? '✓' : mode === 'date' ? todayDateText() : '',
      fontSize: mode === 'tick' ? 16 : 12,
      color: '#111827',
    };
    setAnnotations(prev => [...prev, ann]);
    setSelectedId(id);
    invalidatePreview();
  };

  const updateAnnotation = (id: string, patch: Partial<FillAnnotation>) => {
    setAnnotations(prev => prev.map(a => (a.id === id ? { ...a, ...patch } : a)));
    invalidatePreview();
  };

  const setField = (name: string, value: string | boolean) => {
    setFieldValues(prev => ({ ...prev, [name]: value }));
    invalidatePreview();
  };

  const generate = async (): Promise<Uint8Array | null> => {
    if (!file || !bytes) return null;
    if (filledBytes) return filledBytes;
    setBusy(true);
    setError('');
    trackToolEvent('fill-pdf-form', 'process_start');
    try {
      const prepared = await Promise.all(annotations.map(renderTextImage));
      const out = await applyFillPdf(file.name, bytes, { fieldValues, annotations: prepared });
      setFilledBytes(out);
      trackToolEvent('fill-pdf-form', 'success');
      return out;
    } catch (e) {
      trackToolEvent('fill-pdf-form', 'error');
      setError(e instanceof Error ? e.message : 'The filled PDF could not be created. Please try again.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    const out = await generate();
    if (out && file) {
      trackToolEvent('fill-pdf-form', 'download');
      saveBlob(new Blob([out as unknown as BlobPart], { type: 'application/pdf' }), filledPdfName(file.name));
    }
  };

  const pageWidthPt = inspection?.pageSizes[page]?.width || 612;
  const annFontCss = (ann: FillAnnotation) => `calc(${ann.fontSize} / ${pageWidthPt} * 100cqw)`;

  const fieldControl = (field: FillField, overlay: boolean) => {
    const value = fieldValues[field.name];
    const common = overlay
      ? 'h-full w-full min-h-0 rounded border border-blue-400/70 bg-white/85 px-1 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-300'
      : 'w-full min-h-11 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100';
    if (field.type === 'checkbox') {
      return (
        <input
          type="checkbox"
          aria-label={field.name}
          checked={Boolean(value)}
          disabled={field.readOnly}
          onFocus={snapshot}
          onClick={e => e.stopPropagation()}
          onChange={e => setField(field.name, e.target.checked)}
          className={overlay ? 'h-full w-full cursor-pointer accent-blue-600' : 'h-6 w-6 cursor-pointer accent-blue-600'}
        />
      );
    }
    if (field.type === 'dropdown' || field.type === 'optionList' || field.type === 'radio') {
      return (
        <select
          aria-label={field.name}
          value={String(value ?? '')}
          disabled={field.readOnly}
          onFocus={snapshot}
          onClick={e => e.stopPropagation()}
          onChange={e => setField(field.name, e.target.value)}
          className={common}
        >
          <option value="">Select…</option>
          {field.options.map(option => <option key={option} value={option}>{option}</option>)}
        </select>
      );
    }
    return field.multiline && !overlay ? (
      <textarea
        aria-label={field.name}
        value={String(value ?? '')}
        disabled={field.readOnly}
        rows={3}
        onFocus={snapshot}
        onClick={e => e.stopPropagation()}
        onChange={e => setField(field.name, e.target.value)}
        className={common}
      />
    ) : (
      <input
        type="text"
        aria-label={field.name}
        value={String(value ?? '')}
        disabled={field.readOnly}
        onFocus={snapshot}
        onClick={e => e.stopPropagation()}
        onChange={e => setField(field.name, e.target.value)}
        className={common}
        style={overlay ? { fontSize: 'clamp(10px, 2.2cqw, 16px)' } : undefined}
      />
    );
  };

  const modeButton = (value: Mode, label: string, Icon: typeof Type) => (
    <button
      type="button"
      aria-pressed={mode === value}
      onClick={() => setMode(value)}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
        mode === value ? 'bg-blue-600 text-white' : 'border border-slate-300 text-slate-700 hover:border-blue-400 hover:text-blue-700'
      }`}
    >
      <Icon className="h-4 w-4" />{label}
    </button>
  );

  return (
    <>
      <SEOHead
        title="Fill PDF Form Online Free | ToolsCresta"
        description="Fill any PDF form free in your browser: real fields plus click-anywhere text, ticks and dates. No upload, no sign up."
        canonicalPath="/fill-pdf-form"
        jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'ToolsCresta Fill PDF Form Online Free', applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }}
      />
      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200/80 mb-3">
              <PenLine className="h-3.5 w-3.5" /><span>Fill Forms • Files Stay on Your Device</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Fill PDF Form Online Free</h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Fill an application or admission form without printing: type into the PDF's real form
              fields, or click anywhere on the page to add text, a tick mark or today's date.
              Preview the finished PDF, then download exactly what you previewed. Free, no sign up,
              and your form is never uploaded. Up to 50 MB.
            </p>
          </div>

          {!TOOL_FILL_FORM_ENABLED ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center" role="status">
              <h2 className="text-lg font-bold text-slate-900">Fill PDF Form is temporarily unavailable</h2>
              <p className="mt-2 text-sm text-slate-600">Please check back soon — all other ToolsCresta tools are still free and working.</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-10 space-y-6">
              <div
                onDrop={e => { e.preventDefault(); if (e.dataTransfer.files.length) void choose(e.dataTransfer.files[0]); }}
                onDragOver={e => e.preventDefault()}
                onClick={() => inputRef.current?.click()}
                className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-8 sm:p-10 text-center hover:border-blue-500 hover:bg-blue-50/20 transition"
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  aria-label="Select a PDF form to fill"
                  onChange={e => { if (e.target.files?.length) void choose(e.target.files[0]); e.target.value = ''; }}
                />
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  <UploadCloud className="h-8 w-8" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900">Click to select or drag &amp; drop your PDF form</h2>
                <p className="mt-1 text-xs text-slate-500">
                  One PDF up to 50 MB. Filled in your browser — your form and personal details are never uploaded.
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-start gap-2.5" role="alert">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <p>{error}</p>
                </div>
              )}

              {file && inspection && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">
                      {file.name} <span className="font-medium text-slate-500">· {formatBytes(file.size)} · {inspection.pageCount} {inspection.pageCount === 1 ? 'page' : 'pages'} · {fillableFields.length} fillable {fillableFields.length === 1 ? 'field' : 'fields'} found</span>
                    </p>
                    <button type="button" onClick={reset} disabled={busy} className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
                      <RotateCcw className="h-3.5 w-3.5" /><span>Start over</span>
                    </button>
                  </div>

                  {fillableFields.length === 0 && (
                    <p className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-800">
                      This PDF has no built-in form fields — no problem. Choose Text, Tick or Date below,
                      then click anywhere on the page to place it.
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2" role="group" aria-label="What to place on the page">
                    {modeButton('text', 'Text', Type)}
                    {modeButton('tick', 'Tick mark', Check)}
                    {modeButton('date', "Today's date", CalendarDays)}
                    <button
                      type="button"
                      onClick={undo}
                      disabled={!undoStack.length}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-700 disabled:opacity-40"
                    >
                      <Undo2 className="h-4 w-4" />Undo
                    </button>
                    <span className="ml-auto inline-flex items-center gap-1">
                      <button type="button" aria-label="Zoom out" onClick={() => setZoom(z => Math.max(0.6, +(z - 0.2).toFixed(2)))} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-300 text-slate-700"><ZoomOut className="h-4 w-4" /></button>
                      <span className="w-14 text-center text-xs font-semibold text-slate-600">{Math.round(zoom * 100)}%</span>
                      <button type="button" aria-label="Zoom in" onClick={() => setZoom(z => Math.min(2.4, +(z + 0.2).toFixed(2)))} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-300 text-slate-700"><ZoomIn className="h-4 w-4" /></button>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {filledBytes
                      ? 'You are previewing the finished PDF — this is exactly the file that will download. Press “Edit again” to change anything.'
                      : 'Click on the page to place the selected item. Blue boxes are the PDF’s own form fields — type straight into them.'}
                  </p>

                  <div className="overflow-auto rounded-2xl border border-slate-200 bg-slate-100 p-2 sm:p-4">
                    <div
                      className="relative mx-auto bg-white shadow"
                      style={{ width: `${zoom * 100}%`, maxWidth: zoom <= 1 ? '760px' : 'none', containerType: 'inline-size' }}
                      onClick={placeOnPage}
                    >
                      {(filledBytes ? previewImage : pageImage) ? (
                        <img
                          src={filledBytes ? previewImage : pageImage}
                          alt={`Page ${page + 1} of ${file.name}${filledBytes ? ' (filled preview)' : ''}`}
                          className="block w-full select-none"
                          draggable={false}
                        />
                      ) : (
                        <div className="flex aspect-[3/4] items-center justify-center text-sm text-slate-500">Rendering page…</div>
                      )}

                      {!filledBytes && fillableFields.flatMap(field =>
                        field.widgets.filter(w => w.pageIndex === page).map((widget, i) => (
                          <div
                            key={`${field.name}-${i}`}
                            className="absolute"
                            style={{
                              left: `${widget.x * 100}%`, top: `${widget.y * 100}%`,
                              width: `${widget.width * 100}%`, height: `${Math.max(widget.height * 100, 2.2)}%`,
                              minHeight: field.type === 'checkbox' ? undefined : '24px',
                            }}
                            onClick={e => e.stopPropagation()}
                          >
                            {fieldControl(field, true)}
                          </div>
                        )),
                      )}

                      {!filledBytes && annotations.filter(a => a.pageIndex === page).map(ann => (
                        <button
                          key={ann.id}
                          type="button"
                          aria-label={`${ann.kind} annotation: ${ann.text || 'empty'}`}
                          onClick={e => { e.stopPropagation(); setSelectedId(ann.id); }}
                          className={`absolute whitespace-pre-wrap text-left leading-tight ${selectedId === ann.id ? 'outline outline-2 outline-blue-500 outline-offset-1' : ''}`}
                          style={{
                            left: `${ann.x * 100}%`, top: `${ann.y * 100}%`,
                            fontSize: annFontCss(ann), color: ann.color,
                            minWidth: '24px', minHeight: '24px',
                          }}
                        >
                          {ann.kind === 'tick' ? '✓' : ann.text || 'Type here…'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button type="button" disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))} className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40">
                      <ChevronLeft className="h-4 w-4" />Previous
                    </button>
                    <span className="text-sm font-medium text-slate-600">Page {page + 1} of {inspection.pageCount}</span>
                    <button type="button" disabled={page >= inspection.pageCount - 1} onClick={() => setPage(p => Math.min(inspection.pageCount - 1, p + 1))} className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40">
                      Next<ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  {selected && !filledBytes && (
                    <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-bold text-slate-900">
                          {selected.kind === 'tick' ? 'Tick mark' : selected.kind === 'date' ? 'Date' : 'Text'} on page {selected.pageIndex + 1}
                        </h2>
                        <button
                          type="button"
                          onClick={() => { snapshot(); setAnnotations(prev => prev.filter(a => a.id !== selected.id)); setSelectedId(null); invalidatePreview(); }}
                          className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                        >
                          <X className="h-4 w-4" />Delete
                        </button>
                      </div>
                      {selected.kind !== 'tick' && (
                        <div>
                          <label htmlFor="fill-ann-text" className="block text-xs font-bold text-slate-700">Text</label>
                          <input
                            id="fill-ann-text"
                            type="text"
                            autoFocus={selected.kind === 'text' && !selected.text}
                            value={selected.text}
                            onFocus={snapshot}
                            onChange={e => updateAnnotation(selected.id, { text: e.target.value })}
                            placeholder="Type here — English or Urdu"
                            className="mt-1 w-full min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                          />
                        </div>
                      )}
                      <div className="flex flex-wrap items-end gap-4">
                        <div>
                          <label htmlFor="fill-ann-size" className="block text-xs font-bold text-slate-700">Size: {selected.fontSize}pt</label>
                          <input
                            id="fill-ann-size"
                            type="range" min={8} max={36} step={1}
                            value={selected.fontSize}
                            onChange={e => updateAnnotation(selected.id, { fontSize: Number(e.target.value) })}
                            className="mt-1 w-44"
                          />
                        </div>
                        <div>
                          <label htmlFor="fill-ann-color" className="block text-xs font-bold text-slate-700">Colour</label>
                          <input
                            id="fill-ann-color"
                            type="color"
                            value={selected.color}
                            onChange={e => updateAnnotation(selected.id, { color: e.target.value })}
                            className="mt-1 h-11 w-16 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {fillableFields.length > 0 && (
                    <section aria-label="Form fields" className="rounded-2xl border border-slate-200 p-4 sm:p-5">
                      <h2 className="text-sm font-bold text-slate-900">Form fields in this PDF</h2>
                      <p className="mt-1 text-xs text-slate-500">
                        The same fields shown as blue boxes on the page — listed here too, so nothing is
                        missed on a small screen. Filled fields are flattened into the page on download,
                        so every reader shows your answers.
                      </p>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        {fillableFields.map(field => (
                          <div key={field.name}>
                            <label className="block text-xs font-bold text-slate-700">
                              {field.name}{field.readOnly ? ' (read-only)' : ''}
                            </label>
                            <div className="mt-1">{fieldControl(field, false)}</div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    <strong className="text-slate-800">Urdu text:</strong> click-anywhere text supports Urdu —
                    it is drawn exactly as your browser shapes it. A built-in form field, however, can only
                    hold English/Latin text in this free tool; Urdu typed into a blue form field is refused
                    with a clear message instead of being saved as broken text. Need a signature too? Use the{' '}
                    <a href="/sign-pdf/" className="font-semibold text-blue-700 underline">Sign PDF tool</a> after filling.
                  </p>

                  <div className="flex flex-col gap-3 sm:flex-row">
                    {filledBytes ? (
                      <button
                        type="button"
                        onClick={invalidatePreview}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-800 hover:border-blue-400 hover:text-blue-700"
                      >
                        <PenLine className="h-4 w-4" />Edit again
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void generate()}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-blue-600 px-6 py-3 font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                      >
                        <Eye className="h-4 w-4" />{busy ? 'Preparing…' : 'Preview filled PDF'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void download()}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50"
                    >
                      <Download className="h-4 w-4" />Download filled PDF
                    </button>
                  </div>
                  <p className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Your files never leave your device — the form is filled in this browser tab, with no watermark.</span>
                  </p>
                </div>
              )}

              <nav aria-label="Related tools" className="border-t border-slate-100 pt-5">
                <h2 className="text-sm font-bold text-slate-900">Related free tools</h2>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {RELATED.map(([href, label]) => (
                    <li key={href}>
                      <a href={href} className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700">{label}</a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          )}

          <div className="mt-12"><AdSlot slotId="fill-pdf-form-page-bottom" format="horizontal" /></div>
          <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-slate-900">How to fill a PDF form online</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Select your PDF. If it contains real form fields, they appear as blue boxes on the page
              and in a list below it — type into either. If it has no fields, choose Text, Tick mark or
              Today's date and click exactly where the answer belongs; zoom in on a phone for small
              print, and use Undo if you tap the wrong spot. Then preview the finished PDF — the
              preview is rendered from the very file that downloads, so text cannot shift between
              preview and download.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Honest limits: PDFs up to 50 MB; password-protected forms must be unlocked first (this
              tool never asks for your password); click-anywhere Urdu is drawn correctly, while
              built-in form fields hold English/Latin text only and refuse Urdu plainly rather than
              saving broken characters. For a signature, finish here and add it with Sign PDF.
            </p>
          </section>
        </div>
      </div>
    </>
  );
};
