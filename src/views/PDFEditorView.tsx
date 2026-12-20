import React, { useState, useRef, useEffect } from 'react';
import { PDFDocument, PDFTextField } from 'pdf-lib';
import {
  FileText,
  UploadCloud,
  Download,
  RotateCw,
  Trash2,
  Copy,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Sliders,
  Hash,
  Stamp,
  Sparkles,
  Type,
  PenTool,
  Move,
  Maximize2,
  Plus,
  Calendar,
  Check,
  Undo2,
  Redo2,
  FilePlus2
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes, validatePdfBytes } from '../utils/pdf';
import { editExistingPdf, type PageEditState } from '../utils/pdfEditor';
import {
  type NormalizedElement,
  createDefaultTextElement,
  createSignatureElement,
  reorderArray,
  isWinAnsiEncodable,
  sanitizeExportFilename,
  matchPdfFontFamily,
  isBoldFontFamily,
  toggleBoldFontFamily,
  computePreviewRenderScale
} from '../utils/pdfEditorUtils';
import { renderPdfPageToDataUrl, getPdfPageTextHits, type PdfTextHit } from '../utils/pdfRenderer';
import { SignatureModal } from '../components/SignatureModal';

interface NativeTextField {
  name: string;
  originalValue: string;
}

interface PageDisplayItem {
  id: string;
  originalIndex: number;
  originalRotation: number;
  rotation: number;
  width: number;
  height: number;
  thumbnailUrl?: string;
}

export const PDFEditorView: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sourcePdfBytes, setSourcePdfBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<PageDisplayItem[]>([]);
  const [focusedPreview, setFocusedPreview] = useState<string | null>(null);
  const [focusedLoading, setFocusedLoading] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(100);
  const [replaceMode, setReplaceMode] = useState(false);
  const [textHits, setTextHits] = useState<PdfTextHit[]>([]);
  const [nativeTextFields, setNativeTextFields] = useState<NativeTextField[]>([]);
  const [nativeFieldChanges, setNativeFieldChanges] = useState<Record<string, string>>({});
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [writeOnPageMode, setWriteOnPageMode] = useState(false);
  const inlineEditorRef = useRef<HTMLTextAreaElement | null>(null);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);

  // Annotations (Words, Signatures, Stamps) per page
  const [annotations, setAnnotations] = useState<NormalizedElement[]>([]);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  // Signature modal state
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [isStampMenuOpen, setIsStampMenuOpen] = useState(false);
  const thumbnailRequestRef = useRef(0);

  // Document-level options
  const [addPageNumbers, setAddPageNumbers] = useState(false);
  const [pageNumberPosition, setPageNumberPosition] = useState<'bottom-center' | 'bottom-right' | 'top-right'>('bottom-center');
  const [watermarkText, setWatermarkText] = useState('');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.2);
  const [outputFileName, setOutputFileName] = useState('toolscresta-edited-document');

  // Processing & Export
  const [isProcessing, setIsProcessing] = useState(false);
  const [editedPdfBytes, setEditedPdfBytes] = useState<Uint8Array | null>(null);
  const [editedWordBlob, setEditedWordBlob] = useState<Blob | null>(null);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [wordProgress, setWordProgress] = useState<{ percent: number; message: string } | null>(null);
  const wordAbortRef = useRef<AbortController | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [historyCounts, setHistoryCounts] = useState({ undo: 0, redo: 0 });

  // Active page preview canvas / container ref for drag drop
  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const pageSurfaceRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Dragging state for elements
  const [isDraggingElement, setIsDraggingElement] = useState(false);
  const [isResizingElement, setIsResizingElement] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Undo/redo history: debounced snapshots of the editable state, so typing
  // or dragging coalesces into one step instead of dozens.
  interface EditorSnapshot {
    pages: PageDisplayItem[];
    annotations: NormalizedElement[];
    activePageIndex: number;
    addPageNumbers: boolean;
    pageNumberPosition: 'bottom-center' | 'bottom-right' | 'top-right';
    watermarkText: string;
    watermarkOpacity: number;
    nativeFieldChanges: Record<string, string>;
  }
  const undoStackRef = useRef<EditorSnapshot[]>([]);
  const redoStackRef = useRef<EditorSnapshot[]>([]);
  const lastSnapshotRef = useRef<string | null>(null);
  const historyTimerRef = useRef<number | undefined>(undefined);

  const makeSnapshot = (): EditorSnapshot => ({
    pages: pages.map(({ thumbnailUrl: _thumb, ...rest }) => rest),
    annotations,
    activePageIndex,
    addPageNumbers,
    pageNumberPosition,
    watermarkText,
    watermarkOpacity,
    nativeFieldChanges
  });

  useEffect(() => {
    if (!selectedFile) return;
    // Capture the just-loaded document as the baseline immediately, so even
    // a fast first edit is undoable.
    if (lastSnapshotRef.current === null && pages.length > 0) {
      lastSnapshotRef.current = JSON.stringify(makeSnapshot());
      return;
    }
    window.clearTimeout(historyTimerRef.current);
    historyTimerRef.current = window.setTimeout(() => {
      const snapshot = makeSnapshot();
      const key = JSON.stringify(snapshot);
      if (lastSnapshotRef.current === null) { lastSnapshotRef.current = key; return; }
      if (key === lastSnapshotRef.current) return;
      undoStackRef.current = [...undoStackRef.current.slice(-29),
        JSON.parse(lastSnapshotRef.current) as EditorSnapshot];
      redoStackRef.current = [];
      lastSnapshotRef.current = key;
      setHistoryCounts({ undo: undoStackRef.current.length, redo: 0 });
    }, 500);
    return () => window.clearTimeout(historyTimerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFile, pages, annotations, activePageIndex, addPageNumbers,
      pageNumberPosition, watermarkText, watermarkOpacity, nativeFieldChanges]);

  const restoreSnapshot = (snapshot: EditorSnapshot) => {
    window.clearTimeout(historyTimerRef.current);
    lastSnapshotRef.current = JSON.stringify(snapshot);
    setPages(current => snapshot.pages.map(page => ({
      ...page,
      thumbnailUrl: current.find(item => item.id === page.id)?.thumbnailUrl
    })));
    setAnnotations(snapshot.annotations);
    setActivePageIndex(Math.min(snapshot.activePageIndex, Math.max(0, snapshot.pages.length - 1)));
    setAddPageNumbers(snapshot.addPageNumbers);
    setPageNumberPosition(snapshot.pageNumberPosition);
    setWatermarkText(snapshot.watermarkText);
    setWatermarkOpacity(snapshot.watermarkOpacity);
    setNativeFieldChanges(snapshot.nativeFieldChanges);
    setSelectedElementId(null);
    setInlineEditingId(null);
    setEditedPdfBytes(null);
    if (sourcePdfBytes) renderThumbnails(sourcePdfBytes, snapshot.pages);
  };

  const handleUndo = () => {
    const previous = undoStackRef.current.pop();
    if (!previous || lastSnapshotRef.current === null) return;
    redoStackRef.current.push(JSON.parse(lastSnapshotRef.current) as EditorSnapshot);
    restoreSnapshot(previous);
    setHistoryCounts({ undo: undoStackRef.current.length, redo: redoStackRef.current.length });
  };

  const handleRedo = () => {
    const next = redoStackRef.current.pop();
    if (!next || lastSnapshotRef.current === null) return;
    undoStackRef.current.push(JSON.parse(lastSnapshotRef.current) as EditorSnapshot);
    restoreSnapshot(next);
    setHistoryCounts({ undo: undoStackRef.current.length, redo: redoStackRef.current.length });
  };

  // Load and render page thumbnails when file or rotation changes
  const renderThumbnails = async (bytes: Uint8Array, pageItems: PageDisplayItem[]) => {
    const requestId = ++thumbnailRequestRef.current;
    const updated = pageItems.map(p => ({ ...p }));
    let failures = 0;
    for (let i = 0; i < updated.length; i++) {
      if (requestId !== thumbnailRequestRef.current) return;
      if (updated[i].originalIndex < 0) continue; // blank page
      try {
        const url = await renderPdfPageToDataUrl(bytes, updated[i].originalIndex, {
          scale: 0.32,
          rotation: (updated[i].originalRotation + updated[i].rotation) % 360
        });
        updated[i].thumbnailUrl = url;
      } catch (e) {
        failures++;
        console.warn('Thumbnail render issue', e);
      }
    }
    if (failures > 0) {
      setErrorMessage('Some PDF page previews could not be rendered. Your original PDF has not been modified.');
    }
    if (requestId === thumbnailRequestRef.current) {
      setPages(current => current.map(p => updated.find(item => item.id === p.id) || p));
    }
  };

  // The focused page needs its own full-resolution render, not an enlarged
  // thumbnail. The bitmap is sized for the displayed CSS width times
  // devicePixelRatio, and zooming re-renders (debounced) instead of
  // stretching the old bitmap — stretching is what made bold text look
  // blurred and filled-in. The previous bitmap stays visible while the
  // sharper one renders, so zooming never flashes blank.
  const focusedRenderKeyRef = useRef<string>('');
  useEffect(() => {
    const page = pages[activePageIndex];
    if (!sourcePdfBytes || !page || page.originalIndex < 0) { setFocusedLoading(false); return; }
    const sideways = (page.originalRotation + page.rotation) % 180 !== 0;
    const displayWidthCss = pageSurfaceRef.current?.clientWidth || Math.round(560 * previewZoom / 100);
    const targetScale = computePreviewRenderScale({
      pageWidth: sideways ? page.height : page.width,
      pageHeight: sideways ? page.width : page.height,
      displayWidthCss,
      devicePixelRatio: window.devicePixelRatio || 1
    });
    const renderKey = [page.id, page.rotation, targetScale.toFixed(2)].join(':');
    if (renderKey === focusedRenderKeyRef.current) return;
    const pageChanged = !focusedRenderKeyRef.current.startsWith(page.id + ':');
    if (pageChanged) setFocusedPreview(null);
    let cancelled = false;
    setFocusedLoading(true);
    const timer = window.setTimeout(() => {
      renderPdfPageToDataUrl(sourcePdfBytes, page.originalIndex, {
        scale: targetScale,
        rotation: (page.originalRotation + page.rotation) % 360
      }).then(url => {
        if (!cancelled) { focusedRenderKeyRef.current = renderKey; setFocusedPreview(url); }
      }).catch(() => {
        if (!cancelled) setErrorMessage('Full-resolution PDF preview could not be rendered. The original PDF has not been changed.');
      }).finally(() => {
        if (!cancelled) setFocusedLoading(false);
      });
    }, pageChanged ? 0 : 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [sourcePdfBytes, activePageIndex, pages[activePageIndex]?.id, pages[activePageIndex]?.rotation, previewZoom]);

  // Detected text is for visible cover-and-replace only, not underlying PDF changes.
  useEffect(() => {
    const page = pages[activePageIndex];
    let cancelled = false;
    setTextHits([]);
    if (!replaceMode || !sourcePdfBytes || !page || page.originalIndex < 0 || (page.originalRotation + page.rotation) % 360 !== 0) return;
    getPdfPageTextHits(sourcePdfBytes, page.originalIndex).then(hits => {
      if (!cancelled) setTextHits(hits);
    }).catch(() => {
      if (!cancelled) setErrorMessage('Text positions could not be detected in this PDF.');
    });
    return () => { cancelled = true; };
  }, [replaceMode, sourcePdfBytes, activePageIndex, pages[activePageIndex]?.id, pages[activePageIndex]?.rotation]);

  const handleFileSelect = async (file: File) => {
    ++thumbnailRequestRef.current;
    setSelectedFile(null);
    setSourcePdfBytes(null);
    setPages([]);
    setErrorMessage(null);
    setEditedPdfBytes(null);
    setAnnotations([]);
    setFocusedPreview(null);
    setSelectedElementId(null);
    setInlineEditingId(null);
    setReplaceMode(false);
    setWriteOnPageMode(false);
    setNativeTextFields([]);
    setNativeFieldChanges({});
    setNoticeMessage(null);
    undoStackRef.current = [];
    redoStackRef.current = [];
    lastSnapshotRef.current = null;
    setHistoryCounts({ undo: 0, redo: 0 });

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage('Please select a valid PDF file with a .pdf extension.');
      return;
    }

    try {
      const buffer = new Uint8Array(await file.arrayBuffer());
      const validation = validatePdfBytes(buffer);

      if (!validation.valid) {
        setErrorMessage(validation.error || 'Invalid PDF file.');
        return;
      }

      const doc = await PDFDocument.load(buffer, { ignoreEncryption: false });
      if (doc.isEncrypted) {
        setErrorMessage('Password-protected or encrypted PDFs cannot be edited without credentials.');
        return;
      }

      const pageCount = doc.getPageCount();
      if (pageCount === 0) {
        setErrorMessage('This PDF has no pages, so there is nothing to edit. Please choose a different PDF.');
        return;
      }

      // A malformed form must not block editing the pages themselves.
      try {
        const allFields = doc.getForm().getFields()
          .filter((field): field is PDFTextField => field instanceof PDFTextField);
        setNativeTextFields(allFields.slice(0, 80)
          .map(field => ({ name: field.getName(), originalValue: field.getText() || '' })));
        if (allFields.length > 80) {
          setNoticeMessage(`This PDF has ${allFields.length} fillable text fields; the first 80 are shown for editing.`);
        }
      } catch {
        setNativeTextFields([]);
        setNoticeMessage('This PDF\'s form fields could not be read, so form editing is unavailable. Page editing still works.');
      }
      const pageItems: PageDisplayItem[] = [];

      for (let i = 0; i < pageCount; i++) {
        const page = doc.getPage(i);
        const { width, height } = page.getSize();
        pageItems.push({
          id: `page-${i}-${Date.now()}`,
          originalIndex: i,
          originalRotation: page.getRotation().angle,
          rotation: 0,
          width: Math.round(width),
          height: Math.round(height)
        });
      }

      setSelectedFile(file);
      setSourcePdfBytes(buffer);
      setPages(pageItems);
      setActivePageIndex(0);
      setOutputFileName(file.name.replace(/\.pdf$/i, '-edited'));

      // Asynchronously render thumbnails
      renderThumbnails(buffer, pageItems);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (/encrypt|password/i.test(message)) {
        setErrorMessage('This PDF is password-protected. Remove the password in your PDF reader first, then upload it again — ToolsCresta never asks for your PDF password.');
      } else {
        setErrorMessage('Could not decode or parse the selected PDF file. It may be damaged or not a real PDF.');
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      if (e.dataTransfer.files.length > 1) {
        setNoticeMessage('Only the first PDF was opened. Edit one PDF at a time.');
      }
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  // Insert a blank page (same size as the current page) after the current one.
  const addBlankPage = () => {
    const current = pages[activePageIndex];
    const blank: PageDisplayItem = {
      id: `page-blank-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      originalIndex: -1,
      originalRotation: 0,
      rotation: 0,
      width: current?.width || 612,
      height: current?.height || 792
    };
    const updated = [...pages];
    updated.splice(activePageIndex + 1, 0, blank);
    setAnnotations(prev => prev.map(ann =>
      ann.pageIndex > activePageIndex ? { ...ann, pageIndex: ann.pageIndex + 1 } : ann));
    setPages(updated);
    setActivePageIndex(activePageIndex + 1);
    setEditedPdfBytes(null);
  };

  // Rotate Page
  const rotatePage = (index: number) => {
    const updated = pages.map((p, i) =>
      i === index ? { ...p, rotation: (p.rotation + 90) % 360 } : p
    );
    setPages(updated);
    setEditedPdfBytes(null);
    if (sourcePdfBytes) {
      renderThumbnails(sourcePdfBytes, updated);
    }
  };

  const rotateAllPages = () => {
    const updated = pages.map((p) => ({ ...p, rotation: (p.rotation + 90) % 360 }));
    setPages(updated);
    setEditedPdfBytes(null);
    if (sourcePdfBytes) {
      renderThumbnails(sourcePdfBytes, updated);
    }
  };

  const resetAllRotations = () => {
    const updated = pages.map((p) => ({ ...p, rotation: 0 }));
    setPages(updated);
    setEditedPdfBytes(null);
    if (sourcePdfBytes) {
      renderThumbnails(sourcePdfBytes, updated);
    }
  };

  // Reorder Pages
  const movePage = (fromIndex: number, direction: 'left' | 'right') => {
    const toIndex = direction === 'left' ? fromIndex - 1 : fromIndex + 1;
    if (toIndex < 0 || toIndex >= pages.length) return;

    const updated = reorderArray(pages, fromIndex, toIndex);
    setPages(updated);
    setActivePageIndex(current =>
      current === fromIndex ? toIndex : current === toIndex ? fromIndex : current);
    setEditedPdfBytes(null);

    // Update annotation page references to follow the moved page
    setAnnotations((prev) =>
      prev.map((ann) => {
        if (ann.pageIndex === fromIndex) {
          return { ...ann, pageIndex: toIndex };
        } else if (ann.pageIndex === toIndex) {
          return { ...ann, pageIndex: fromIndex };
        }
        return ann;
      })
    );
  };

  // Duplicate Page
  const duplicatePage = (index: number) => {
    const target = pages[index];
    const duplicated: PageDisplayItem = {
      id: `page-dup-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      originalIndex: target.originalIndex,
      originalRotation: target.originalRotation,
      rotation: target.rotation,
      width: target.width,
      height: target.height,
      thumbnailUrl: target.thumbnailUrl
    };
    const updated = [...pages];
    updated.splice(index + 1, 0, duplicated);
    setAnnotations(prev => prev.flatMap(ann => {
      if (ann.pageIndex === index) return [ann, { ...ann, id: ann.id + '-copy-' + duplicated.id, pageIndex: index + 1 }];
      return [{ ...ann, pageIndex: ann.pageIndex > index ? ann.pageIndex + 1 : ann.pageIndex }];
    }));
    setPages(updated);
    setEditedPdfBytes(null);
  };

  // Delete Page
  const deletePage = (index: number) => {
    if (pages.length <= 1) {
      setErrorMessage('A PDF document must have at least one page.');
      return;
    }
    const updated = pages.filter((_, i) => i !== index);
    setPages(updated);
    // Remove annotations for deleted page and shift higher indices
    setAnnotations((prev) =>
      prev
        .filter((ann) => ann.pageIndex !== index)
        .map((ann) => (ann.pageIndex > index ? { ...ann, pageIndex: ann.pageIndex - 1 } : ann))
    );
    setActivePageIndex(current => current > index ? current - 1 : Math.min(current, updated.length - 1));
    setEditedPdfBytes(null);
  };

  // ----------------------------------------------------
  // ANNOTATION TOOLS (Text, Signature, Stamps)
  // ----------------------------------------------------
  // One click on Add Text should immediately allow typing, without requiring
  // a hidden double-click on the PDF. Users can also click a position on-page.
  const handleAddText = (x = 0.3, y = 0.4) => {
    const newText = createDefaultTextElement(activePageIndex, '', x, y);
    newText.fontFamily = 'Helvetica';
    newText.fontSize = 12;
    newText.color = '#000000';
    setAnnotations((prev) => [...prev, newText]);
    setSelectedElementId(newText.id);
    setInlineEditingId(newText.id);
    setReplaceMode(false);
    setWriteOnPageMode(false);
    setErrorMessage(null);
    setEditedPdfBytes(null);
  };

  const handleWriteOnPage = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!writeOnPageMode || !pageSurfaceRef.current) return;
    event.stopPropagation();
    const rect = pageSurfaceRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(0.65, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(0.92, (event.clientY - rect.top) / rect.height));
    handleAddText(x, y);
  };

  const handleApplySignature = (imageDataUrl: string) => {
    const newSig = createSignatureElement(activePageIndex, imageDataUrl, 0.4, 0.65, 0.32, 0.12);
    setAnnotations((prev) => [...prev, newSig]);
    setSelectedElementId(newSig.id);
    setEditedPdfBytes(null);
  };

  const visuallyReplaceText = (hit: PdfTextHit) => {
    const page = pages[activePageIndex];
    if (!page || (page.originalRotation + page.rotation) % 360 !== 0) return;
    // Cover patch in the sampled paper colour, padded slightly so descenders
    // and anti-aliased edges of the old glyphs are fully hidden.
    const padX = 2 / page.width;
    const padY = 2 / page.height;
    const cover: NormalizedElement = hit.coverImageDataUrl ? {
      id: `cover-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'image', pageIndex: activePageIndex,
      x: hit.coverX ?? hit.x, y: hit.coverY ?? hit.y,
      width: hit.coverWidth ?? hit.width, height: hit.coverHeight ?? hit.height,
      imageDataUrl: hit.coverImageDataUrl
    } : {
      id: `cover-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'whiteout', pageIndex: activePageIndex,
      x: Math.max(0, hit.x - padX), y: Math.max(0, hit.y - padY),
      width: Math.min(1, hit.width + padX * 2), height: Math.min(1, hit.height + padY * 2),
      color: hit.backgroundColor || '#FFFFFF'
    };
    const editable = createDefaultTextElement(activePageIndex, hit.text, hit.x, hit.y);
    // Room to type a longer replacement on one line, up to the page edge.
    editable.width = Math.max(0.08, Math.min(1 - hit.x - 0.02, Math.max(hit.width * 1.8, hit.width + 0.18)));
    editable.height = Math.max(hit.height, 0.03);
    // Match the original run: same weight/character, same point size, same
    // ink colour — bold form values stay bold instead of turning regular.
    editable.fontSize = Math.max(6, Math.min(72, hit.fontSize || Math.round(hit.height * page.height)));
    editable.fontFamily = matchPdfFontFamily(hit);
    editable.color = hit.color || '#000000';
    setAnnotations(prev => [...prev, cover, editable]);
    setSelectedElementId(editable.id);
    setInlineEditingId(editable.id);
    setReplaceMode(false);
    setEditedPdfBytes(null);
    setNoticeMessage(`Matched the original style: ${hit.bold ? 'bold' : 'regular'}${hit.serif ? ' serif' : hit.monospace ? ' monospace' : ''}, ${editable.fontSize}pt. Use the Bold, Size and colour controls to adjust.`);
  };

  const addMarkup = (type: 'highlight' | 'whiteout' | 'rectangle') => {
    const next: NormalizedElement = {
      id: `mark-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      pageIndex: activePageIndex, type,
      x: 0.15, y: 0.3, width: 0.35, height: 0.08,
      color: type === 'rectangle' ? '#EF4444' : '#FACC15',
      opacity: type === 'highlight' ? 0.28 : 1,
      borderWidth: type === 'rectangle' ? 2 : 0
    };
    setAnnotations(prev => [...prev, next]);
    setSelectedElementId(next.id);
    setEditedPdfBytes(null);
  };

  // Notebook-style margin lines: two vertical rules down the page.
  const addMarginLines = () => {
    const mk = (x: number, color: string): NormalizedElement => ({
      id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      pageIndex: activePageIndex, type: 'line',
      x, y: 0.03, width: 0.0025, height: 0.94, color, opacity: 0.9
    });
    const lines = [mk(0.09, '#F87171'), mk(0.105, '#F87171')];
    setAnnotations(prev => [...prev, ...lines]);
    setSelectedElementId(lines[0].id);
    setEditedPdfBytes(null);
  };

  const handleAddImage = async (file: File) => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024 || file.size === 0) {
      setErrorMessage('Choose a PNG, JPEG or WebP image up to 5 MB.');
      return;
    }
    setErrorMessage(null);
    const pageIndex = activePageIndex;
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('This image could not be opened.'));
        image.src = url;
      });
      if (image.naturalWidth * image.naturalHeight > 16000000) {
        throw new Error('Image is too large. Try one under 16 megapixels.');
      }
      const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not process image in this browser.');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/png');
      const next: NormalizedElement = {
        id: `image-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: 'image', pageIndex, x: 0.24, y: 0.25,
        width: 0.38, height: Math.min(0.45, Math.max(0.08, 0.38 * canvas.height / canvas.width)),
        imageDataUrl: data
      };
      setAnnotations(prev => [...prev, next]);
      setSelectedElementId(next.id);
      setEditedPdfBytes(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Image could not be loaded.');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleAddStamp = (type: 'APPROVED' | 'CONFIDENTIAL' | 'REJECTED' | 'DATE' | 'TIME') => {
    let text: string = type;
    let color = '#15803D'; // Green
    let bg = '#DCFCE7';

    if (type === 'CONFIDENTIAL') {
      color = '#B45309'; // Amber
      bg = '#FEF3C7';
    } else if (type === 'REJECTED') {
      color = '#B91C1C'; // Red
      bg = '#FEE2E2';
    } else if (type === 'TIME') {
      text = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      color = '#1D4ED8';
      bg = 'transparent'; // clean time text — no coloured box behind it
    } else if (type === 'DATE') {
      text = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
      color = '#1D4ED8';
      bg = 'transparent'; // clean date text — no coloured box behind it
    }

    const newStamp: NormalizedElement = {
      id: `stamp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type: 'text',
      pageIndex: activePageIndex,
      x: 0.35,
      y: 0.2,
      width: 0.3,
      height: 0.06,
      text,
      fontSize: 18,
      fontFamily: 'HelveticaBold',
      color,
      backgroundColor: bg
    };

    setIsStampMenuOpen(false);
    setAnnotations((prev) => [...prev, newStamp]);
    setSelectedElementId(newStamp.id);
    setEditedPdfBytes(null);
  };

  const updateSelectedElement = (updates: Partial<NormalizedElement>) => {
    if (!selectedElementId) return;
    setAnnotations((prev) =>
      prev.map((ann) => (ann.id === selectedElementId ? { ...ann, ...updates } : ann))
    );
    setEditedPdfBytes(null);
  };

  const deleteSelectedElement = () => {
    if (!selectedElementId) return;
    setAnnotations((prev) => prev.filter((ann) => ann.id !== selectedElementId));
    setSelectedElementId(null);
    setInlineEditingId(null);
    setEditedPdfBytes(null);
  };

  // Dragging logic for elements on page overlay
  const handleElementMouseDown = (
    e: React.PointerEvent,
    element: NormalizedElement
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedElementId(element.id);
    setIsDraggingElement(true);

    if (pageSurfaceRef.current) {
      const rect = pageSurfaceRef.current.getBoundingClientRect();
      const clickXNorm = (e.clientX - rect.left) / rect.width;
      const clickYNorm = (e.clientY - rect.top) / rect.height;
      setDragOffset({
        x: clickXNorm - element.x,
        y: clickYNorm - element.y
      });
    }
  };

  const handleContainerMouseMove = (e: React.PointerEvent) => {
    if ((!isDraggingElement && !isResizingElement) || !selectedElementId || !pageSurfaceRef.current) return;
    if (isResizingElement) {
      const rect = pageSurfaceRef.current.getBoundingClientRect();
      const element = annotations.find(ann => ann.id === selectedElementId);
      if (!element) return;
      const currX = (e.clientX - rect.left) / rect.width;
      const currY = (e.clientY - rect.top) / rect.height;
      const width = Math.max(0.03, Math.min(1 - element.x, currX - element.x));
      if (element.type === 'image' || element.type === 'signature') {
        const ratio = element.height / Math.max(0.01, element.width);
        updateSelectedElement({ width, height: Math.min(1 - element.y, width * ratio) });
      } else if (element.type === 'text') {
        updateSelectedElement({ width });
      } else {
        updateSelectedElement({ width, height: Math.max(0.015, Math.min(1 - element.y, currY - element.y)) });
      }
      return;
    }

    const rect = pageSurfaceRef.current.getBoundingClientRect();
    const currXNorm = (e.clientX - rect.left) / rect.width;
    const currYNorm = (e.clientY - rect.top) / rect.height;

    let newX = currXNorm - dragOffset.x;
    let newY = currYNorm - dragOffset.y;

    // Clamp so the whole element stays on the page
    const element = annotations.find(ann => ann.id === selectedElementId);
    const maxX = Math.max(0, 1 - (element?.width ?? 0.15));
    const maxY = element?.type === 'text' ? 0.95 : Math.max(0, 1 - (element?.height ?? 0.1));
    newX = Math.max(0, Math.min(maxX, newX));
    newY = Math.max(0, Math.min(maxY, newY));

    updateSelectedElement({ x: newX, y: newY });
  };

  const handleContainerMouseUp = () => {
    setIsDraggingElement(false);
    setIsResizingElement(false);
  };

  // Text in scripts the PDF standard fonts cannot encode (Urdu, Arabic,
  // emoji, ...) is rendered by the browser to a crisp PNG and placed as an
  // image, so the script shapes correctly instead of failing the export.
  const renderTextElementToPng = (ann: NormalizedElement): NormalizedElement => {
    const page = pages[ann.pageIndex];
    const sideways = page && (page.originalRotation + page.rotation) % 180 !== 0;
    const effWidth = page ? (sideways ? page.height : page.width) : 612;
    const effHeight = page ? (sideways ? page.width : page.height) : 792;
    const fontSize = ann.fontSize || 16;
    const scale = 4;
    const boxWidthPt = Math.max(40, ann.width * effWidth);
    const family = ann.fontFamily === 'TimesRoman' || ann.fontFamily === 'TimesRomanBold' ? 'Georgia, serif'
      : ann.fontFamily === 'Courier' || ann.fontFamily === 'CourierBold' ? 'monospace' : 'sans-serif';
    const weight = isBoldFontFamily(ann.fontFamily) ? 'bold ' : '';
    const measure = document.createElement('canvas').getContext('2d');
    if (!measure) return ann;
    measure.font = `${weight}${fontSize * scale}px ${family}`;
    const maxLineWidth = (boxWidthPt - 8) * scale;
    const lines: string[] = [];
    for (const paragraph of (ann.text || '').split('\n')) {
      if (!paragraph.trim()) { lines.push(''); continue; }
      let current = '';
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const candidate = current ? `${current} ${word}` : word;
        if (measure.measureText(candidate).width <= maxLineWidth) current = candidate;
        else { if (current) lines.push(current); current = word; }
      }
      if (current) lines.push(current);
    }
    const lineHeightPx = fontSize * 1.25 * scale;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(boxWidthPt * scale);
    canvas.height = Math.max(1, Math.round(lines.length * lineHeightPx + 8 * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return ann;
    if (ann.backgroundColor && ann.backgroundColor !== 'transparent') {
      ctx.fillStyle = ann.backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.font = `${weight}${fontSize * scale}px ${family}`;
    ctx.fillStyle = ann.color || '#0F172A';
    ctx.textBaseline = 'top';
    const rtl = /[\u0590-\u08FF]/.test(ann.text || '');
    ctx.textAlign = rtl ? 'right' : 'left';
    lines.forEach((line, index) => {
      ctx.fillText(line, rtl ? canvas.width - 4 * scale : 4 * scale, 4 * scale + index * lineHeightPx);
    });
    return {
      ...ann,
      type: 'image',
      imageDataUrl: canvas.toDataURL('image/png'),
      height: Math.min(0.95, (canvas.height / scale) / effHeight)
    };
  };

  const renderWatermarkToPng = (text: string): string => {
    const scale = 4;
    const measure = document.createElement('canvas').getContext('2d');
    if (!measure) return '';
    measure.font = `bold ${38 * scale}px sans-serif`;
    const width = Math.ceil(measure.measureText(text).width) + 16 * scale;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.ceil(38 * 1.3 * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.font = `bold ${38 * scale}px sans-serif`;
    ctx.fillStyle = 'rgb(128,128,128)';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    return canvas.toDataURL('image/png');
  };

  // Bake the current edits into PDF bytes (shared by PDF and Word export).
  const buildEditedPdfBytes = async (): Promise<Uint8Array> => {
    if (!sourcePdfBytes || pages.length === 0) throw new Error('Open a PDF first.');
    const pageStates: PageEditState[] = pages.map((p) => ({
      originalIndex: p.originalIndex,
      rotation: p.rotation,
      width: p.width,
      height: p.height
    }));
    const exportAnnotations = annotations
      .filter(ann => ann.type !== 'text' || (ann.text && ann.text.trim() !== ''))
      .map(ann => ann.type === 'text' && ann.text && !isWinAnsiEncodable(ann.text)
        ? renderTextElementToPng(ann)
        : ann);
    const watermarkNeedsImage = watermarkText.trim() !== '' && !isWinAnsiEncodable(watermarkText);
    return editExistingPdf(sourcePdfBytes, {
      pageStates,
      annotations: exportAnnotations,
      watermarkText: watermarkNeedsImage ? '' : watermarkText,
      watermarkImageDataUrl: watermarkNeedsImage ? renderWatermarkToPng(watermarkText.trim()) : '',
      watermarkOpacity,
      addPageNumbers,
      pageNumberPosition,
      textFieldUpdates: nativeFieldChanges
    });
  };

  // Export PDF
  const handleExportEditedPdf = async () => {
    if (!sourcePdfBytes || pages.length === 0) return;
    setIsProcessing(true);
    setErrorMessage(null);
    setEditedPdfBytes(null);
    try {
      setEditedPdfBytes(await buildEditedPdfBytes());
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to apply PDF edits.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Export as Word: bake edits first, then extract the edited document's
  // layout-preserving editable .docx with the shared PDF to Word logic.
  const handleExportWord = async () => {
    if (!sourcePdfBytes || pages.length === 0) return;
    setIsExportingWord(true);
    setErrorMessage(null);
    setEditedWordBlob(null);
    setWordProgress(null);
    const controller = new AbortController();
    wordAbortRef.current = controller;
    try {
      const editedBytes = await buildEditedPdfBytes();
      const { convertPdfBytesToDocxBlob } = await import('../utils/pdfToWord');
      setEditedWordBlob(await convertPdfBytesToDocxBlob(editedBytes, {
        signal: controller.signal,
        onProgress: (p) => setWordProgress({ percent: p.percent, message: p.message }),
      }));
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setNoticeMessage('Word export cancelled. No file was created.');
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to export as Word.');
      }
    } finally {
      wordAbortRef.current = null;
      setWordProgress(null);
      setIsExportingWord(false);
    }
  };

  const handleDownloadWord = () => {
    if (!editedWordBlob) return;
    const url = URL.createObjectURL(editedWordBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeExportFilename(outputFileName)}.docx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const handleDownload = () => {
    if (!editedPdfBytes) return;

    const blob = new Blob([editedPdfBytes as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeExportFilename(outputFileName)}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const handleReset = () => {
    ++thumbnailRequestRef.current;
    setIsStampMenuOpen(false);
    setNativeTextFields([]);
    setNativeFieldChanges({});
    setReplaceMode(false);
    setWriteOnPageMode(false);
    setInlineEditingId(null);
    setSelectedFile(null);
    setSourcePdfBytes(null);
    setPages([]);
    setAnnotations([]);
    setSelectedElementId(null);
    setEditedPdfBytes(null);
    setEditedWordBlob(null);
    setErrorMessage(null);
    setNoticeMessage(null);
    undoStackRef.current = [];
    redoStackRef.current = [];
    lastSnapshotRef.current = null;
    setHistoryCounts({ undo: 0, redo: 0 });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useEffect(() => {
    if (inlineEditingId) {
      inlineEditorRef.current?.focus();
      inlineEditorRef.current?.select();
    }
  }, [inlineEditingId]);

  // Keyboard: undo/redo, Delete removes the selected element, arrow keys
  // nudge it (Shift for bigger steps). Never hijack typing in fields.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'
        || target.tagName === 'SELECT' || target.isContentEditable);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        if (typing) return;
        event.preventDefault();
        if (event.shiftKey) handleRedo(); else handleUndo();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        if (typing) return;
        event.preventDefault();
        handleRedo();
        return;
      }
      if (typing || !selectedElementId) return;
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        deleteSelectedElement();
      } else if (event.key.startsWith('Arrow')) {
        event.preventDefault();
        const step = event.shiftKey ? 0.02 : 0.005;
        const element = annotations.find(ann => ann.id === selectedElementId);
        if (!element) return;
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
        updateSelectedElement({
          x: Math.max(0, Math.min(Math.max(0, 1 - element.width), element.x + dx)),
          y: Math.max(0, Math.min(0.95, element.y + dy))
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const activePage = pages[activePageIndex];
  const activePageAnnotations = annotations.filter((ann) => ann.pageIndex === activePageIndex);
  const selectedElement = annotations.find((ann) => ann.id === selectedElementId);

  return (
    <>
      <SEOHead
        title="Edit PDF Online Free – PDF Editor, Sign & Fill Forms | ToolsCresta"
        description="Edit PDF files online for free. Rearrange pages, rotate pages, add words, text boxes, and digital signatures directly on your documents with 100% on-device privacy."
        canonicalPath="/edit-pdf"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta Edit PDF Online Free',
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />

      <div className="pt-8 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto mb-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200/80 mb-3">
              <FileText className="h-3.5 w-3.5" />
              <span>Full Page Management • Add Words &amp; Signatures • 100% On-Device Privacy</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Edit PDF Online Free
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Edit PDF pages, rotate, reorder, add words, stamp calligraphy signatures, and place stamps.
              Processed entirely on your device with zero cloud uploads.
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
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileSelect(e.target.files[0]);
                    }
                  }}
                />
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 group-hover:scale-105 transition">
                  <UploadCloud className="h-8 w-8" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900">
                  Select or drag &amp; drop your PDF to edit
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Supports standard unencrypted PDF documents up to 25 MB. Files stay in your browser.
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
            /* Editor Studio Workspace */
            <div className="space-y-6">
              {errorMessage && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
                  {errorMessage}
                </div>
              )}
              {noticeMessage && (
                <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-800">
                  {noticeMessage}
                </div>
              )}
              {/* Top Document Summary & Global Toolbar */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shrink-0">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 truncate max-w-xs sm:max-w-md">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {pages.length} Pages • Editing Page {activePageIndex + 1} of {pages.length}
                    </p>
                  </div>
                </div>

                {/* Primary Tools on Current Page */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddText()}
                    className="flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 transition shadow-2xs"
                  >
                    <Type className="h-4 w-4 text-blue-600" />
                    <span>Add Words / Text</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsSignatureModalOpen(true)}
                    className="flex items-center gap-1.5 rounded-xl bg-purple-50 border border-purple-200 px-3.5 py-2 text-xs font-bold text-purple-700 hover:bg-purple-100 transition shadow-2xs"
                  >
                    <PenTool className="h-4 w-4 text-purple-600" />
                    <span>Add Signature</span>
                  </button>

                  <div className="relative group">
                    <button
                      type="button"
                      aria-expanded={isStampMenuOpen}
                      aria-haspopup="menu"
                      onClick={() => setIsStampMenuOpen(open => !open)}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                    >
                      <Stamp className="h-3.5 w-3.5 text-slate-600" />
                      <span>Add Stamp</span>
                    </button>
                    <div className={`absolute right-0 top-full mt-1 ${isStampMenuOpen ? "flex" : "hidden"} flex-col bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 z-30 w-44`}>
                      <button
                        type="button"
                        onClick={() => handleAddStamp('APPROVED')}
                        className="px-3 py-1.5 text-xs text-left font-semibold text-emerald-700 hover:bg-emerald-50 rounded-lg flex items-center justify-between"
                      >
                        <span>APPROVED</span>
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddStamp('CONFIDENTIAL')}
                        className="px-3 py-1.5 text-xs text-left font-semibold text-amber-700 hover:bg-amber-50 rounded-lg"
                      >
                        CONFIDENTIAL
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddStamp('REJECTED')}
                        className="px-3 py-1.5 text-xs text-left font-semibold text-red-700 hover:bg-red-50 rounded-lg"
                      >
                        REJECTED
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddStamp('DATE')}
                        className="px-3 py-1.5 text-xs text-left font-semibold text-blue-700 hover:bg-blue-50 rounded-lg flex items-center justify-between"
                      >
                        <span>Today&apos;s Date</span>
                        <Calendar className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddStamp('TIME')}
                        className="px-3 py-1.5 text-xs text-left font-semibold text-blue-700 hover:bg-blue-50 rounded-lg"
                      >
                        Current Time
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => rotatePage(activePageIndex)}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                    title="Rotate Current Page 90°"
                  >
                    <RotateCw className="h-3.5 w-3.5 text-blue-600" />
                    <span>Rotate Page</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
                  >
                    Close PDF
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3">
                <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) void handleAddImage(file);
                  e.target.value = '';
                }} />
                <button type="button" onClick={handleUndo} disabled={historyCounts.undo === 0}
                  className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40 hover:bg-blue-50" title="Undo (Ctrl+Z)">
                  <Undo2 className="h-3.5 w-3.5" /> Undo
                </button>
                <button type="button" onClick={handleRedo} disabled={historyCounts.redo === 0}
                  className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40 hover:bg-blue-50" title="Redo (Ctrl+Shift+Z)">
                  <Redo2 className="h-3.5 w-3.5" /> Redo
                </button>
                <button type="button" onClick={addBlankPage} title="Insert an empty page after the current page"
                  className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-blue-50">
                  <FilePlus2 className="h-3.5 w-3.5" /> Add Blank Page
                </button>
                <button type="button" onClick={() => deletePage(activePageIndex)} disabled={pages.length <= 1}
                  title="Remove the current page from the document"
                  className="flex items-center gap-1 rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-40 hover:bg-red-50">
                  <Trash2 className="h-3.5 w-3.5" /> Delete Current Page
                </button>
                <button type="button" onClick={() => imageInputRef.current?.click()} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-blue-50">+ Add Image / Logo</button>
                <button type="button" onClick={() => addMarkup('highlight')} title="Add a translucent highlight box — drag it over text, resize with the corner handle, adjust colour, strength and border" className="rounded-lg border border-yellow-300 bg-yellow-50 px-3 py-2 text-xs font-semibold text-yellow-900">Highlight Text</button>
                <button type="button" onClick={() => addMarkup('rectangle')} title="Draw an outline box around anything — resize with the corner handle, adjust border thickness and colour" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">Rectangle Outline</button>
                <button type="button" onClick={addMarginLines} title="Add notebook margin lines down the page — drag to position, resize or delete each line" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">Margin Lines</button>
                <button type="button" onClick={() => addMarkup('whiteout')} title="Cover text visually with a solid box (not secure redaction)" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">Cover Text (Visual)</button>
                <button type="button" onClick={() => { setWriteOnPageMode(value => !value); setInlineEditingId(null); setReplaceMode(false); }}
                  aria-pressed={writeOnPageMode} className={writeOnPageMode ? "rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white" : "rounded-lg border border-blue-300 px-3 py-2 text-xs font-semibold text-blue-700"}>
                  Write Anywhere (Click PDF)
                </button>
                <p className="basis-full text-[11px] text-slate-500">Tools: <strong>Add Words</strong> types new text · <strong>Highlight Text</strong> marks text with a see-through colour box · <strong>Rectangle Outline</strong> draws a border box · <strong>Cover Text</strong> hides text visually · <strong>Add Signature</strong> (top) signs the page · <strong>Add Stamp → Today&apos;s Date / Current Time</strong> adds a clean date or time with no coloured box behind it · <strong>Margin Lines</strong> adds notebook margin rules. Drag any item to move it, drag its bottom-right corner to resize, select it to change colour/size, or delete it.</p>
                {writeOnPageMode && <p role="status" className="basis-full text-sm font-semibold text-blue-700">Click anywhere on the PDF page to add a text box and start typing.</p>}
                <button type="button" onClick={() => { setReplaceMode(value => !value); setWriteOnPageMode(false); }} aria-pressed={replaceMode} className={replaceMode ? "rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white" : "rounded-lg border border-blue-300 px-3 py-2 text-xs font-semibold text-blue-700"}>Edit Existing Page Text (Visual)</button>
                {replaceMode && <p role="status" className="basis-full text-xs font-semibold text-blue-700">{pages[activePageIndex]?.originalIndex < 0 ? 'This is a blank page you added — there is no existing text to replace. Use Add Words instead.' : (pages[activePageIndex]?.originalRotation + pages[activePageIndex]?.rotation) % 360 !== 0 ? 'Reset page rotation before selecting existing text.' : textHits.length ? 'Click outlined text, then type directly over it or use the Edit Words panel.' : 'No selectable text detected yet. Scanned PDFs need OCR.'}</p>}
                <p className="basis-full text-[11px] text-slate-500">To edit existing selectable text, choose Edit Existing Page Text, click a line, type the replacement, and export. This is a visual cover-and-replace method, not secure redaction or actual deletion of original text. Scanned PDFs and text over complex backgrounds may not replace cleanly.</p>
              </div>

              {nativeTextFields.length > 0 && (
                <section aria-label="Edit native PDF form text" className="rounded-xl border border-indigo-200 bg-white p-4 space-y-3">
                  <h2 className="text-sm font-bold text-slate-900">Edit Fillable PDF Text Fields</h2>
                  <p className="text-xs text-slate-600">
                    These fields are part of the original PDF form. Changing them updates the actual form values.
                    On export, the form is flattened so the changed text remains visible; other fields also become non-editable.
                    The page preview shows the original form until you export.
                  </p>
                  <div className="grid gap-3 md:grid-cols-2">
                    {nativeTextFields.map(field => (
                      <label key={field.name} className="flex flex-col gap-1 text-xs font-semibold text-slate-800">
                        <span className="break-words">{field.name}</span>
                        <textarea rows={2} maxLength={2000}
                          value={nativeFieldChanges[field.name] ?? field.originalValue}
                          onChange={e => {
                            const next = e.target.value;
                            setNativeFieldChanges(prev => {
                              const updated = { ...prev };
                              if (next === field.originalValue) delete updated[field.name];
                              else updated[field.name] = next;
                              return updated;
                            });
                            setEditedPdfBytes(null);
                          }}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                      </label>
                    ))}
                  </div>
                  {Object.keys(nativeFieldChanges).length > 0 && <p role="status" className="text-xs font-semibold text-indigo-700">
                    {Object.keys(nativeFieldChanges).length} form field change(s) pending. Save & Export PDF to apply.
                  </p>}
                </section>
              )}

              {/* Main Two-Column Layout: Left Thumbnails + Focused Interactive Page, Right Inspector & Export */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Center / Left 8 Cols */}
                <div className="lg:col-span-8 space-y-4">
                  {/* Selected Element Floating Inspector */}
                  {selectedElement && (
                    <div className="bg-white rounded-xl border border-blue-200 shadow-sm p-3 flex flex-wrap items-center justify-between gap-3 animate-in fade-in">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1">
                          {selectedElement.type === 'text' ? (
                            <>
                              <Type className="h-3.5 w-3.5 text-blue-600" />
                              <span>Edit Words:</span>
                            </>
                          ) : (
                            <>
                              <PenTool className="h-3.5 w-3.5 text-purple-600" />
                              <span>{selectedElement.type === 'image' ? 'Image:' : selectedElement.type === 'signature' ? 'Signature:' : 'Markup:'}</span>
                            </>
                          )}
                        </span>

                        {selectedElement.type === 'text' && (
                          <div className="flex flex-col gap-1">
                            <label htmlFor="selected-pdf-text" className="text-[11px] font-semibold text-slate-600">Replacement text</label>
                            <textarea
                              id="selected-pdf-text"
                              rows={2}
                              maxLength={2000}
                              value={selectedElement.text || ''}
                              onChange={(e) => updateSelectedElement({ text: e.target.value })}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm text-slate-900 w-52 sm:w-72 focus:outline-blue-500"
                              placeholder="Type replacement text..."
                            />
                            <button type="button" onClick={() => setInlineEditingId(selectedElement.id)}
                              className="text-left text-xs font-semibold text-blue-700 hover:underline">
                              Edit directly on PDF page
                            </button>
                            {selectedElement.text && !isWinAnsiEncodable(selectedElement.text) && (
                              <p className="text-[11px] font-medium text-amber-700">
                                Urdu / emoji text exports as a crisp image so the script renders correctly.
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {selectedElement.type === 'text' && (
                          <>
                            {/* Font size */}
                            <label className="text-xs text-slate-700 flex items-center gap-1">
                              Size
                              <input type="number" min={6} max={72} step={1}
                                value={selectedElement.fontSize || 16}
                                onChange={e => updateSelectedElement({ fontSize: Math.max(6, Math.min(72, Number(e.target.value) || 6)) })}
                                className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700"
                                aria-label="Text font size" />
                            </label>
                            <button type="button" aria-pressed={isBoldFontFamily(selectedElement.fontFamily)}
                              onClick={() => updateSelectedElement({ fontFamily: toggleBoldFontFamily(selectedElement.fontFamily) })}
                              className={isBoldFontFamily(selectedElement.fontFamily)
                                ? 'rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white'
                                : 'rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700'}
                              title="Bold on/off">
                              B
                            </button>
                            <label className="text-xs text-slate-700 flex items-center gap-1">
                              Font
                              <select value={selectedElement.fontFamily || 'Helvetica'}
                                onChange={e => updateSelectedElement({ fontFamily: e.target.value as NormalizedElement['fontFamily'] })}
                                className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700">
                                <option value="Helvetica">Sans serif</option>
                                <option value="HelveticaBold">Bold sans</option>
                                <option value="TimesRoman">Serif</option>
                                <option value="TimesRomanBold">Bold serif</option>
                                <option value="Courier">Monospace</option>
                                <option value="CourierBold">Bold mono</option>
                              </select>
                            </label>

                            <label className="text-xs text-slate-700 flex items-center gap-1">
                              Width
                              <input type="range" min={0.03} max={0.95} step={0.01} value={selectedElement.width}
                                onChange={e => updateSelectedElement({ width: parseFloat(e.target.value) })}
                                className="w-20 accent-blue-600" aria-label="Text box width" />
                            </label>
                            {/* Color */}
                            <input
                              type="color"
                              value={selectedElement.color || '#0F172A'}
                              onChange={(e) => updateSelectedElement({ color: e.target.value })}
                              className="h-7 w-7 rounded border border-slate-200 cursor-pointer p-0.5"
                              title="Text Color"
                            />

                            {/* Highlight */}
                            <select
                              value={selectedElement.backgroundColor || 'transparent'}
                              onChange={(e) => updateSelectedElement({ backgroundColor: e.target.value })}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700"
                              title="Background Highlight"
                            >
                              <option value="transparent">No Highlight</option>
                              <option value="#FEF08A">Yellow</option>
                              <option value="#DBEAFE">Blue</option>
                              <option value="#DCFCE7">Green</option>
                              <option value="#FFFFFF">White</option>
                            </select>
                          </>
                        )}

                        {selectedElement.type !== 'text' && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-slate-500">Width:</span>
                            <input
                              type="range"
                              min={0.08}
                              max={0.9}
                              step={0.02}
                              value={selectedElement.width}
                              onChange={(e) => {
                                const width = parseFloat(e.target.value);
                                // Images/signatures keep their shape; markup resizes freely.
                                if (selectedElement.type === 'image' || selectedElement.type === 'signature') {
                                  const ratio = selectedElement.height / Math.max(0.01, selectedElement.width);
                                  updateSelectedElement({ width, height: Math.min(0.95, width * ratio) });
                                } else {
                                  updateSelectedElement({ width });
                                }
                              }}
                              className="w-24 accent-purple-600"
                              aria-label="Element width"
                            />
                            {(selectedElement.type === 'highlight' || selectedElement.type === 'rectangle' || selectedElement.type === 'whiteout' || selectedElement.type === 'line') && (
                              <>
                                <span className="text-xs text-slate-500">Height:</span>
                                <input type="range" min={0.02} max={0.8} step={0.01} value={selectedElement.height}
                                  onChange={e => updateSelectedElement({ height: parseFloat(e.target.value) })}
                                  className="w-20 accent-purple-600" aria-label="Element height" />
                                <input type="color" value={selectedElement.color || '#FACC15'}
                                  onChange={e => updateSelectedElement({ color: e.target.value })}
                                  className="h-7 w-7 rounded border border-slate-200 cursor-pointer p-0.5"
                                  title="Markup colour" aria-label="Markup colour" />
                              </>
                            )}
                            {(selectedElement.type === 'highlight' || selectedElement.type === 'rectangle') && (
                              <label className="text-xs text-slate-700 flex items-center gap-1">
                                Border
                                <input type="range" min={0} max={8} step={1} value={selectedElement.borderWidth ?? (selectedElement.type === 'rectangle' ? 2 : 0)}
                                  onChange={e => updateSelectedElement({ borderWidth: parseFloat(e.target.value) })}
                                  className="w-16 accent-slate-600" aria-label="Border thickness" />
                                <span className="tabular-nums">{selectedElement.borderWidth ?? (selectedElement.type === 'rectangle' ? 2 : 0)}pt</span>
                              </label>
                            )}
                            {selectedElement.type === 'highlight' && (
                              <label className="text-xs text-slate-700 flex items-center gap-1">
                                Strength
                                <input type="range" min={0.1} max={0.8} step={0.05} value={selectedElement.opacity ?? 0.28}
                                  onChange={e => updateSelectedElement({ opacity: parseFloat(e.target.value) })}
                                  className="w-20 accent-yellow-500" aria-label="Highlight strength" />
                              </label>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={deleteSelectedElement}
                          className="p-1 rounded-lg text-red-500 hover:bg-red-50 hover:text-red-700 transition"
                          title="Delete Element"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between rounded-xl bg-white border border-slate-200 p-3 gap-3">
                    <span className="text-xs font-semibold text-slate-700">PDF page zoom <span className="font-normal text-slate-500">(only the page zooms — controls stay the same size; scroll inside the grey area to pan)</span></span>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setPreviewZoom(v => Math.max(60, v - 20))} className="rounded border px-2 py-1 text-xs" aria-label="Zoom out">−</button>
                      <span className="text-xs tabular-nums">{previewZoom}%</span>
                      <button type="button" onClick={() => setPreviewZoom(v => Math.min(300, v + 20))} className="rounded border px-2 py-1 text-xs" aria-label="Zoom in">+</button>
                      <button type="button" onClick={() => setPreviewZoom(100)} className="rounded border px-2 py-1 text-xs">Fit</button>
                    </div>
                  </div>
                  {/* Focused Page Interactive Viewport */}
                  <div
                    ref={pageContainerRef}
                    onPointerMove={handleContainerMouseMove}
                    onPointerUp={handleContainerMouseUp}
                    onPointerCancel={handleContainerMouseUp}
                    onClick={(event) => {
                      if (!writeOnPageMode) setSelectedElementId(null);
                    }}
                    className="relative w-full rounded-2xl border-2 border-slate-300 bg-slate-100 shadow-inner max-h-[80vh] overflow-auto select-none"
                  >
                    {activePage && (
                      <div
                        ref={pageSurfaceRef}
                        data-testid="pdf-editor-page"
                        onClick={handleWriteOnPage}
                        className={`relative bg-white shadow-xl rounded-lg overflow-hidden ${writeOnPageMode ? 'cursor-text ring-4 ring-blue-200' : ''}`}
                        style={{
                          containerType: 'inline-size',
                          width: `${Math.round(560 * previewZoom / 100)}px`,
                          maxWidth: 'none',
                          margin: '16px auto',
                          aspectRatio: (activePage.originalRotation + activePage.rotation) % 180 === 0
                            ? `${activePage.width} / ${activePage.height}`
                            : `${activePage.height} / ${activePage.width}`
                        }}
                      >
                        {/* Rendered Background of PDF Page */}
                        {activePage.originalIndex < 0 ? (
                          <div className="w-full h-full bg-white flex items-start justify-center pt-6 pointer-events-none">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">Blank page</span>
                          </div>
                        ) : focusedPreview ? (
                          <img
                            src={focusedPreview}
                            alt={`High-resolution preview of page ${activePageIndex + 1}`}
                            className="w-full h-full object-contain pointer-events-none"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-white">
                            <FileText className="h-16 w-16 text-slate-300 mb-2" />
                            <p className="text-sm font-semibold text-slate-600">
                              Page {activePageIndex + 1}
                            </p>
                            <p className="text-xs text-slate-400">
                              {activePage.width} × {activePage.height} pts
                            </p>
                          </div>
                        )}

                        {replaceMode && (activePage.originalRotation + activePage.rotation) % 360 === 0 && textHits.map((hit, index) => (
                          <button key={index} type="button"
                            onClick={event => { event.stopPropagation(); visuallyReplaceText(hit); }}
                            title={'Visually replace: ' + hit.text.slice(0, 80)}
                            aria-label={'Visually replace: ' + hit.text.slice(0, 60)}
                            className="absolute z-10 cursor-text border border-blue-500 bg-blue-200/20 hover:bg-blue-300/40"
                            style={{ left: (hit.x * 100) + '%', top: (hit.y * 100) + '%',
                              width: (hit.width * 100) + '%', height: (hit.height * 100) + '%' }}
                          />
                        ))}
                        {/* Interactive Annotations Overlay on Page */}
                        {activePageAnnotations.map((element) => {
                          const isSelected = selectedElementId === element.id;
                          return (
                            <div
                              key={element.id}
                              onPointerDown={(e) => { if (inlineEditingId !== element.id) handleElementMouseDown(e, element); }}
                              onDoubleClick={e => { e.stopPropagation(); if (element.type === 'text') setInlineEditingId(element.id); }}
                              onClick={e => e.stopPropagation()}
                              className={`absolute cursor-move touch-none transition-shadow rounded-sm ${
                                isSelected
                                  ? 'ring-2 ring-blue-500 ring-offset-1 shadow-md'
                                  : 'hover:ring-1 hover:ring-blue-400'
                              }`}
                              style={{
                                left: `${element.x * 100}%`,
                                top: `${element.y * 100}%`,
                                width: `${element.width * 100}%`,
                                height: element.type === 'text' ? undefined : `${element.height * 100}%`,
                                minHeight: element.type === 'text' ? '24px' : undefined
                              }}
                            >
                              {element.type === 'text' && (inlineEditingId === element.id ? (
                                <div onPointerDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}
                                  className="relative z-20 w-full min-w-[180px]">
                                  <textarea ref={inlineEditorRef} autoFocus rows={3} maxLength={2000}
                                    value={element.text || ''}
                                    onChange={e => updateSelectedElement({ text: e.target.value })}
                                    onKeyDown={e => {
                                      if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
                                        e.stopPropagation();
                                        setInlineEditingId(null);
                                      }
                                    }}
                                    aria-label="Edit PDF replacement text"
                                    className="w-full min-h-[72px] rounded border-2 border-blue-600 bg-white p-2 text-slate-900 shadow-lg"
                                    style={{ fontSize: '14px', fontFamily: 'sans-serif' }} />
                                  <button type="button" onClick={e => {
                                      e.stopPropagation();
                                      setInlineEditingId(null);
                                      if (!element.text?.trim()) {
                                        setAnnotations(prev => prev.filter(ann => ann.id !== element.id));
                                        setSelectedElementId(null);
                                      }
                                    }}
                                    className="rounded bg-blue-600 px-2 py-1 text-xs font-semibold text-white shadow">Done</button>
                                </div>
                              ) : (
                                <div
                                  className="rounded leading-none whitespace-pre-wrap select-none"
                                  style={{
                                    fontSize: `calc(${element.fontSize || 16} * 100cqw / ${(activePage.originalRotation + activePage.rotation) % 180 === 0 ? activePage.width : activePage.height})`,
                                    color: element.color || '#000000',
                                    backgroundColor: element.backgroundColor || 'transparent',
                                    fontFamily:
                                      element.fontFamily === 'TimesRoman' || element.fontFamily === 'TimesRomanBold'
                                        ? 'Georgia, "Times New Roman", serif'
                                        : element.fontFamily === 'Courier' || element.fontFamily === 'CourierBold'
                                        ? '"Courier New", monospace'
                                        : 'Helvetica, Arial, sans-serif',
                                    fontWeight: isBoldFontFamily(element.fontFamily) ? 'bold' : 'normal'
                                  }}
                                >
                                  {element.text || <span className="italic opacity-50">Type here</span>}
                                </div>
                              ))}

                              {(element.type === 'signature' || element.type === 'image') && element.imageDataUrl && (
                                <img
                                  src={element.imageDataUrl}
                                  alt="Signature"
                                  className="w-full h-full object-contain pointer-events-none select-none drop-shadow-2xs"
                                />
                              )}

                              {(element.type === 'highlight' || element.type === 'whiteout' || element.type === 'rectangle' || element.type === 'line') && (
                                <div className="h-full w-full" style={{
                                  backgroundColor: element.type === 'highlight' ? (element.color || '#FACC15') : element.type === 'whiteout' ? (element.color || '#fff') : element.type === 'line' ? (element.color || '#F87171') : 'transparent',
                                  opacity: element.type === 'highlight' ? (element.opacity ?? 0.28) : element.type === 'line' ? 0.9 : 1,
                                  border: element.type === 'rectangle' ? `${element.borderWidth ?? 2}px solid ${element.color || '#ef4444'}` : element.type === 'highlight' && (element.borderWidth ?? 0) > 0 ? `${element.borderWidth}px solid ${element.color || '#FACC15'}` : element.type === 'whiteout' && isSelected ? '1px dashed #94a3b8' : 'none'
                                }} />
                              )}
                              {isSelected && inlineEditingId !== element.id && (
                                <button type="button" aria-label="Resize — drag to change size" title="Drag to resize"
                                  onPointerDown={e => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); setSelectedElementId(element.id); setIsResizingElement(true); }}
                                  onClick={e => e.stopPropagation()}
                                  className="absolute -bottom-2 -right-2 z-30 h-5 w-5 cursor-nwse-resize touch-none rounded-full border-2 border-white bg-blue-600 shadow" />
                              )}
                              {isSelected && (
                                <div className="absolute -top-3 -right-3 flex items-center gap-1 bg-white border border-slate-200 rounded-full shadow-xs px-1.5 py-0.5 text-[10px] text-slate-500 font-semibold pointer-events-none">
                                  <Move className="h-2.5 w-2.5 text-blue-600" />
                                  <span>Drag to position</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Horizontal Thumbnail Page Navigator Strip */}
                  <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs">
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                        <span>Document Pages ({pages.length})</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Click to select page • Use arrows to reorder
                      </span>
                    </div>

                    <div className="flex items-center gap-3 overflow-x-auto pb-2 pt-1 scrollbar-thin">
                      {pages.map((p, idx) => {
                        const isActive = idx === activePageIndex;
                        return (
                          <div
                            key={p.id}
                            className={`flex-shrink-0 w-28 rounded-xl border-2 p-1.5 transition text-center flex flex-col justify-between ${
                              isActive
                                ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                                : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setActivePageIndex(idx)}
                              className="w-full h-28 rounded bg-white border border-slate-200 flex items-center justify-center overflow-hidden mb-1.5 relative group"
                            >
                              {p.thumbnailUrl ? (
                                <img
                                  src={p.thumbnailUrl}
                                  alt={`Page ${idx + 1}`}
                                  className="w-full h-full object-contain"
                                />
                              ) : p.originalIndex < 0 ? (
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Blank</span>
                              ) : (
                                <FileText className="h-8 w-8 text-slate-300" />
                              )}
                              <span className="absolute bottom-1 right-1 bg-slate-900/80 text-white text-[10px] px-1.5 py-0.2 rounded font-mono">
                                p.{idx + 1}
                              </span>
                            </button>

                            {/* Page Controls */}
                            <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[10px]">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => movePage(idx, 'left')}
                                className="p-0.5 rounded text-slate-500 hover:text-slate-800 disabled:opacity-20"
                                title="Move Earlier"
                              >
                                <ArrowLeft className="h-3 w-3" />
                              </button>

                              <button
                                type="button"
                                onClick={() => rotatePage(idx)}
                                className="p-0.5 rounded text-blue-600 hover:bg-blue-100"
                                title="Rotate 90°"
                              >
                                <RotateCw className="h-3 w-3" />
                              </button>

                              <button
                                type="button"
                                onClick={() => duplicatePage(idx)}
                                className="p-0.5 rounded text-slate-600 hover:bg-slate-200"
                                title="Duplicate"
                              >
                                <Copy className="h-3 w-3" />
                              </button>

                              <button
                                type="button"
                                onClick={() => deletePage(idx)}
                                className="p-0.5 rounded text-red-500 hover:bg-red-50"
                                title="Delete this page"
                                aria-label={`Delete page ${idx + 1}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>

                              <button
                                type="button"
                                disabled={idx === pages.length - 1}
                                onClick={() => movePage(idx, 'right')}
                                className="p-0.5 rounded text-slate-500 hover:text-slate-800 disabled:opacity-20"
                                title="Move Later"
                              >
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right 4 Cols: Document Annotations & Final Export */}
                <div className="lg:col-span-4 space-y-5">
                  <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                      <Sliders className="h-4 w-4 text-blue-600" />
                      <span>Document Options</span>
                    </h3>

                    {/* Page Numbers */}
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-800">
                        <input
                          type="checkbox"
                          checked={addPageNumbers}
                          onChange={(e) => {
                            setAddPageNumbers(e.target.checked);
                            setEditedPdfBytes(null);
                          }}
                          className="rounded text-blue-600 focus:ring-blue-500"
                        />
                        <Hash className="h-3.5 w-3.5 text-blue-600" />
                        <span>Stamp Page Numbers</span>
                      </label>

                      {addPageNumbers && (
                        <div className="pl-5 pt-1">
                          <label htmlFor="num-pos" className="block text-[11px] text-slate-500 mb-1">
                            Number Position
                          </label>
                          <select
                            id="num-pos"
                            value={pageNumberPosition}
                            onChange={(e) => {
                              setPageNumberPosition(e.target.value as any);
                              setEditedPdfBytes(null);
                            }}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800"
                          >
                            <option value="bottom-center">Bottom Center (e.g. &quot;1 / 4&quot;)</option>
                            <option value="bottom-right">Bottom Right Corner</option>
                            <option value="top-right">Top Right Header</option>
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Text Watermark */}
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <label htmlFor="edit-watermark" className="block text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        <Stamp className="h-3.5 w-3.5 text-purple-600" />
                        <span>Document Watermark</span>
                      </label>
                      <input
                        id="edit-watermark"
                        type="text"
                        value={watermarkText}
                        onChange={(e) => {
                          setWatermarkText(e.target.value);
                          setEditedPdfBytes(null);
                        }}
                        placeholder="e.g. CONFIDENTIAL, DRAFT"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                      {watermarkText.trim() !== '' && !isWinAnsiEncodable(watermarkText) && (
                        <p className="text-[11px] font-medium text-amber-700">
                          Urdu / emoji watermark exports as a crisp image so the script renders correctly.
                        </p>
                      )}
                      {watermarkText.trim() !== '' && (
                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                          <span>Opacity: {Math.round(watermarkOpacity * 100)}%</span>
                          <input
                            type="range"
                            min={0.1}
                            max={0.6}
                            step={0.05}
                            value={watermarkOpacity}
                            onChange={(e) => {
                              setWatermarkOpacity(parseFloat(e.target.value));
                              setEditedPdfBytes(null);
                            }}
                            className="w-24 accent-blue-600"
                          />
                        </div>
                      )}
                    </div>

                    {/* Global Page Sequence Operations */}
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                        Batch Page Controls
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={rotateAllPages}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-1"
                        >
                          <RotateCw className="h-3 w-3 text-blue-600" />
                          <span>Rotate All 90°</span>
                        </button>
                        <button
                          type="button"
                          onClick={resetAllRotations}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition flex items-center justify-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Reset Rotations</span>
                        </button>
                      </div>
                    </div>

                    {/* Output Filename */}
                    <div>
                      <label htmlFor="edit-fname" className="block text-xs font-medium text-slate-700 mb-1">
                        Export Filename
                      </label>
                      <div className="flex items-center">
                        <input
                          id="edit-fname"
                          type="text"
                          value={outputFileName}
                          onChange={(e) => setOutputFileName(e.target.value)}
                          className="w-full rounded-l-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                        <span className="rounded-r-xl border border-l-0 border-slate-300 bg-slate-100 px-3 py-2 text-xs font-mono text-slate-500">
                          .pdf
                        </span>
                      </div>
                    </div>

                    {/* Apply & Export Action */}
                    <button
                      type="button"
                      disabled={isProcessing || pages.length === 0}
                      onClick={handleExportEditedPdf}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition"
                    >
                      {isProcessing ? (
                        <>
                          <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Baking Text &amp; Signatures into PDF...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          <span>Save &amp; Export PDF ({pages.length} Pages)</span>
                        </>
                      )}
                    </button>

                    {/* Export as Word */}
                    <button
                      type="button"
                      disabled={isExportingWord || isProcessing || pages.length === 0}
                      onClick={handleExportWord}
                      className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-blue-600 bg-white py-3 px-6 font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50 transition"
                    >
                      {isExportingWord ? (
                        <>
                          <div className="h-4 w-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                          <span>Preparing Word Document...</span>
                        </>
                      ) : (
                        <>
                          <FileText className="h-4 w-4" />
                          <span>Export as Word (.docx)</span>
                        </>
                      )}
                    </button>
                    {isExportingWord && (
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-slate-600">
                          <span role="status">{wordProgress?.message || 'Preparing the edited document…'}</span>
                          <span className="font-semibold">{wordProgress?.percent ?? 0}%</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={wordProgress?.percent ?? 0} aria-label="Word export progress">
                          <div className="h-full bg-blue-600 transition-all" style={{ width: `${wordProgress?.percent ?? 0}%` }} />
                        </div>
                        <button
                          type="button"
                          onClick={() => wordAbortRef.current?.abort()}
                          className="mt-2 rounded-lg border border-slate-300 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel Word export
                        </button>
                      </div>
                    )}
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      Word export keeps the edited document's layout: text stays in its place with its size, bold and colour, and images and lines are placed where they were. Scanned PDFs need OCR, so they cannot be read as Word text, and complex artwork may differ slightly.
                    </p>
                    {editedWordBlob && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3 animate-in fade-in">
                        <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          <span>Word Document Ready for Download!</span>
                        </div>
                        <p className="text-xs text-emerald-700">
                          Export Size: <strong>{formatBytes(editedWordBlob.size)}</strong>
                        </p>
                        <button
                          type="button"
                          onClick={handleDownloadWord}
                          className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-4 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition"
                        >
                          <Download className="h-4 w-4" />
                          <span>Download {sanitizeExportFilename(outputFileName)}.docx</span>
                        </button>
                      </div>
                    )}

                    {/* Download Ready Box */}
                    {editedPdfBytes && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3 animate-in fade-in">
                        <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          <span>Edited PDF Ready for Download!</span>
                        </div>
                        <p className="text-xs text-emerald-700">
                          Export Size: <strong>{formatBytes(editedPdfBytes.byteLength)}</strong>
                        </p>
                        <button
                          type="button"
                          onClick={handleDownload}
                          className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-4 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition"
                        >
                          <Download className="h-4 w-4" />
                          <span>Download {sanitizeExportFilename(outputFileName)}.pdf</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Privacy Badge */}
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 flex items-start gap-3">
                    <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Private On-Device PDF Processing</p>
                      <p className="mt-0.5 text-emerald-800">
                        Words, calligraphy signatures, page rotations, and stamps are rendered directly in browser memory. No confidential document data is ever stored on external servers.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Reserved Compliant Ad */}
          <div className="mt-12">
            <AdSlot slotId="pdf-editor-bottom" format="horizontal" />
          </div>

          {/* Educational Guide */}
          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                How to Edit PDF Pages, Add Words, and Sign Documents
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                ToolsCresta gives you desktop-grade PDF editing without pricey subscription software.
                Rearrange pages, rotate upside-down scans, add words or dates, and sign contracts with 100% on-device privacy.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Add Words &amp; Annotations</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Place custom text anywhere on any page. Adjust font family, font size, text color, and background highlight with drag-and-drop ease.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Draw or Type Signatures</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Sign electronically using your mouse or finger, choose from elegant cursive handwriting styles, or upload your own signature image.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Reorder &amp; Rotate Pages</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Reorganize pages using intuitive sequence controls, delete unneeded sheets, and rotate individual slides without losing vector quality.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Signature Studio Modal */}
      <SignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => setIsSignatureModalOpen(false)}
        onApplySignature={handleApplySignature}
      />
    </>
  );
};
