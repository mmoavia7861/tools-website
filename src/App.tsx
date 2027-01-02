/**
 * ToolsCresta Application Root
 * Free Online Tools — Fast, Secure, Private
 * Tool routes come from the catalog in src/data/toolCatalog.ts.
 */

import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CookieBanner } from './components/CookieBanner';
import ErrorBoundary from './components/ErrorBoundary';
const PointerEffects = React.lazy(() => import('./components/PointerEffects').then(module => ({ default: module.PointerEffects })));
const ToolAssistant = React.lazy(() => import('./components/ToolAssistant').then(module => ({ default: module.ToolAssistant })));
const ToolFeedback = React.lazy(() => import('./components/ToolFeedback').then(module => ({ default: module.ToolFeedback })));
import { HomeView } from './views/HomeView';
import { canVisitTool, canonicalToolPath, INSTALLED_TOOLS, visibleTools } from './data/toolCatalog';
import { isToolFlagEnabled } from './data/toolFlags';
import { usePublicToolCatalog } from './services/siteContent';
const QRGeneratorView = React.lazy(() => import('./views/QRGeneratorView').then(module => ({ default: module.QRGeneratorView })));
const PDFCompressorView = React.lazy(() => import('./views/PDFCompressorView').then(module => ({ default: module.PDFCompressorView })));
const ImageToPdfView = React.lazy(() => import('./views/ImageToPdfView').then(module => ({ default: module.ImageToPdfView })));
const ScanToPdfView = React.lazy(() => import('./views/ScanToPdfView').then(module => ({ default: module.ScanToPdfView })));
const AiSummarizerView = React.lazy(() => import('./views/AiSummarizerView').then(module => ({ default: module.AiSummarizerView })));
const ChatWithPdfView = React.lazy(() => import('./views/ChatWithPdfView').then(module => ({ default: module.ChatWithPdfView })));
const MergePdfView = React.lazy(() => import('./views/MergePdfView').then(module => ({ default: module.MergePdfView })));
const SplitPdfView = React.lazy(() => import('./views/SplitPdfView').then(module => ({ default: module.SplitPdfView })));
const RotatePdfView = React.lazy(() => import('./views/RotatePdfView').then(module => ({ default: module.RotatePdfView })));
const OrganizePdfView = React.lazy(() => import('./views/OrganizePdfView').then(module => ({ default: module.OrganizePdfView })));
const PdfToExcelView = React.lazy(() => import('./views/PdfToExcelView').then(module => ({ default: module.PdfToExcelView })));
const ExcelToPdfView = React.lazy(() => import('./views/ExcelToPdfView').then(module => ({ default: module.ExcelToPdfView })));
const SignPdfView = React.lazy(() => import('./views/SignPdfView').then(module => ({ default: module.SignPdfView })));
const FillPdfFormView = React.lazy(() => import('./views/FillPdfFormView').then(module => ({ default: module.FillPdfFormView })));
const PdfToTextView = React.lazy(() => import('./views/PdfToTextView').then(module => ({ default: module.PdfToTextView })));
const OcrPdfView = React.lazy(() => import('./views/OcrPdfView').then(module => ({ default: module.OcrPdfView })));
const PdfToPowerpointView = React.lazy(() => import('./views/PptToolsViews').then(module => ({ default: module.PdfToPowerpointView })));
const PowerpointToPdfView = React.lazy(() => import('./views/PptToolsViews').then(module => ({ default: module.PowerpointToPdfView })));
const ExtractImagesView = React.lazy(() => import('./views/PptToolsViews').then(module => ({ default: module.ExtractImagesView })));
const WatermarkPdfView = React.lazy(() => import('./views/SevenToolsViews').then(module => ({ default: module.WatermarkPdfView })));
const AddPageNumbersView = React.lazy(() => import('./views/SevenToolsViews').then(module => ({ default: module.AddPageNumbersView })));
const CropPdfView = React.lazy(() => import('./views/SevenToolsViews').then(module => ({ default: module.CropPdfView })));
const HtmlToPdfView = React.lazy(() => import('./views/SevenToolsViews').then(module => ({ default: module.HtmlToPdfView })));
const RepairPdfView = React.lazy(() => import('./views/SevenToolsViews').then(module => ({ default: module.RepairPdfView })));
const ComparePdfView = React.lazy(() => import('./views/SevenToolsViews').then(module => ({ default: module.ComparePdfView })));
const RedactPdfView = React.lazy(() => import('./views/SevenToolsViews').then(module => ({ default: module.RedactPdfView })));
const PdfToJpgView = React.lazy(() => import('./views/PdfToJpgView').then(module => ({ default: module.PdfToJpgView })));
const ProtectUnlockPdfView = React.lazy(() => import('./views/ProtectUnlockPdfView').then(module => ({ default: module.ProtectUnlockPdfView })));
const BackgroundRemoverView = React.lazy(() => import('./views/BackgroundRemoverView').then(module => ({ default: module.BackgroundRemoverView })));
const ImageCompressorView = React.lazy(() => import('./views/ImageToolsViews').then(module => ({ default: module.ImageCompressorView })));
const ImageResizerView = React.lazy(() => import('./views/ImageToolsViews').then(module => ({ default: module.ImageResizerView })));
const ImageConverterView = React.lazy(() => import('./views/ImageToolsViews').then(module => ({ default: module.ImageConverterView })));
const HeicToJpgView = React.lazy(() => import('./views/HeicToJpgView').then(module => ({ default: module.HeicToJpgView })));
const CalculatorsHubView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.CalculatorsHubView })));
const PercentageCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.PercentageCalculatorView })));
const GpaCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.GpaCalculatorView })));
const CgpaCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.CgpaCalculatorView })));
const AgeCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.AgeCalculatorView })));
const BmiCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.BmiCalculatorView })));
const EmiCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.EmiCalculatorView })));
const DiscountCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.DiscountCalculatorView })));
const TipCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.TipCalculatorView })));
const DateDifferenceCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.DateDifferenceCalculatorView })));
const TimeCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.TimeCalculatorView })));
const UnitConverterView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.UnitConverterView })));
const ScientificCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.ScientificCalculatorView })));
const FractionCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.FractionCalculatorView })));
const AverageCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.AverageCalculatorView })));
const InterestCalculatorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.InterestCalculatorView })));
const PasswordGeneratorView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.PasswordGeneratorView })));
const WordCounterView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.WordCounterView })));
const ToolUnavailableView = React.lazy(() => import('./views/CalculatorViews').then(module => ({ default: module.ToolUnavailableView })));
const BlogView = React.lazy(() => import('./views/BlogView').then(module => ({ default: module.BlogView })));
const BlogPostView = React.lazy(() => import('./views/BlogPostView').then(module => ({ default: module.BlogPostView })));
const AboutView = React.lazy(() => import('./views/AboutView').then(module => ({ default: module.AboutView })));
const ContactView = React.lazy(() => import('./views/ContactView').then(module => ({ default: module.ContactView })));
const LegalView = React.lazy(() => import('./views/LegalView').then(module => ({ default: module.LegalView })));
const PDFEditorView = React.lazy(() => import('./views/PDFEditorView').then(module => ({ default: module.PDFEditorView })));
const CardMakerView = React.lazy(() => import('./views/CardMakerView').then(module => ({ default: module.CardMakerView })));
const InviteView = React.lazy(() => import('./views/InviteView').then(module => ({ default: module.InviteView })));
const InvitationMakerView = React.lazy(() => import('./views/InvitationMakerView').then(module => ({ default: module.InvitationMakerView })));
const InviteGuestView = React.lazy(() => import('./views/InviteGuestView').then(module => ({ default: module.InviteGuestView })));
const DocumentConverterView = React.lazy(() => import('./views/DocumentConverterView').then(module => ({ default: module.DocumentConverterView })));
const VideoCompressorView = React.lazy(() => import('./views/VideoCompressorView').then(module => ({ default: module.VideoCompressorView })));
// Phase 2 tools (plan 5.1-5.6): each its own lazy chunk and URL.
const VideoToMp3View = React.lazy(() => import('./views/VideoToolsViews').then(module => ({ default: module.VideoToMp3View })));
const TrimVideoView = React.lazy(() => import('./views/VideoToolsViews').then(module => ({ default: module.TrimVideoView })));
const ResizeVideoView = React.lazy(() => import('./views/VideoToolsViews').then(module => ({ default: module.ResizeVideoView })));
const VideoToGifView = React.lazy(() => import('./views/VideoToolsViews').then(module => ({ default: module.VideoToGifView })));
const PassportPhotoView = React.lazy(() => import('./views/PassportPhotoView').then(module => ({ default: module.PassportPhotoView })));
const ImageToTextView = React.lazy(() => import('./views/Phase2TextViews').then(module => ({ default: module.ImageToTextView })));
const PdfToMarkdownView = React.lazy(() => import('./views/Phase2TextViews').then(module => ({ default: module.PdfToMarkdownView })));
const TextToSpeechView = React.lazy(() => import('./views/Phase2TextViews').then(module => ({ default: module.TextToSpeechView })));
// Phase 4 tools (plan 7.3-7.7): each its own lazy chunk and URL.
const MagicEraserView = React.lazy(() => import('./views/Phase4ImageViews').then(module => ({ default: module.MagicEraserView })));
const AiUpscalerView = React.lazy(() => import('./views/Phase4ImageViews').then(module => ({ default: module.AiUpscalerView })));
const AiParaphraserView = React.lazy(() => import('./views/Phase4TextViews').then(module => ({ default: module.AiParaphraserView })));
const GrammarCheckerView = React.lazy(() => import('./views/Phase4TextViews').then(module => ({ default: module.GrammarCheckerView })));
const TranslatePdfView = React.lazy(() => import('./views/Phase4TextViews').then(module => ({ default: module.TranslatePdfView })));
const AudioTranscribeView = React.lazy(() => import('./views/AudioTranscribeView').then(module => ({ default: module.AudioTranscribeView })));
const AdminView = React.lazy(() => import('./views/AdminView').then(module => ({ default: module.AdminView })));
import { NotFoundView } from './views/NotFoundView';
const ToolAnswerSection = React.lazy(() => import('./components/ToolAnswerSection').then(module => ({ default: module.ToolAnswerSection })));
import { InstallAppBanner } from './components/InstallAppBanner';
import { recordRecentTool } from './utils/recentTools';

// Vite BASE_URL is /tools-website/ on GitHub Pages and / on standalone hosting.
const basePrefix = import.meta.env.BASE_URL.replace(/\/$/, '');
const browserPath = () => {
  const pathname = window.location.pathname;
  if (basePrefix && (pathname === basePrefix || pathname.startsWith(basePrefix + '/'))) {
    return pathname.slice(basePrefix.length) || '/';
  }
  return pathname || '/';
};

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(browserPath);
  const { tools: catalog, loading: catalogLoading } = usePublicToolCatalog();
  const liveTools = visibleTools(catalog).filter(tool => isToolFlagEnabled(tool.path));
  const [enableOptionalUi, setEnableOptionalUi] = useState(false);

  // Keep decorative effects and the optional chat assistant out of the initial
  // render and critical network request queue. They become available shortly
  // after page load without delaying QR/PDF tools or the main navigation.
  useEffect(() => {
    let timeout: number | undefined;
    const schedule = () => {
      timeout = window.setTimeout(() => setEnableOptionalUi(true), 900);
    };
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
    return () => {
      window.removeEventListener('load', schedule);
      if (timeout !== undefined) window.clearTimeout(timeout);
    };
  }, []);

  // Remember recently used tools in this browser only (paths, no files).
  useEffect(() => {
    const path = currentPath.replace(/\/+$/, '') || '/';
    if (INSTALLED_TOOLS.some(tool => tool.path === canonicalToolPath(path))) {
      recordRecentTool(canonicalToolPath(path));
    }
  }, [currentPath]);

  // Set the tab title the instant the route changes, before the lazy view
  // loads — otherwise the previous page's title (or a 404 title) lingers.
  const applyRouteTitle = (path: string) => {
    const clean = path.replace(/\/+$/, '') || '/';
    const tool = INSTALLED_TOOLS.find(t => t.path === canonicalToolPath(clean));
    const staticTitles: Record<string, string> = {
      '/': 'Free Online Tools – PDF, QR & Image | ToolsCresta',
      '/blog': 'Guides & Blog | ToolsCresta',
      '/about': 'About ToolsCresta | Free Online Tools',
      '/contact': 'Contact ToolsCresta | Support and Privacy Requests',
      '/privacy-policy': 'Privacy Policy | ToolsCresta',
      '/terms': 'Terms of Service | ToolsCresta',
      '/acceptable-use': 'Acceptable Use Policy | ToolsCresta',
      '/copyright-dmca': 'Copyright and DMCA Information | ToolsCresta',
      '/admin': 'ToolsCresta Admin Sign-in',
    };
    if (tool) document.title = tool.title + ' Online Free | ToolsCresta';
    else if (staticTitles[clean]) document.title = staticTitles[clean];
    else if (clean.startsWith('/blog/')) document.title = 'Guides & Blog | ToolsCresta';
    else if (clean.startsWith('/invite')) document.title = 'Invitation | ToolsCresta';
    else document.title = 'Page not found | ToolsCresta';
  };

  // Handle browser back/forward buttons
  useEffect(() => {
    const onPopState = () => {
      applyRouteTitle(browserPath());
      setCurrentPath(browserPath());
    };
    window.addEventListener('popstate', onPopState);

    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (path: string) => {
    const target = path === '/' ? `${basePrefix}/` : `${basePrefix}${path.replace(/\/$/, '')}/`;
    if (window.location.pathname !== target) {
      applyRouteTitle(path);
      window.history.pushState({}, '', target);
      setCurrentPath(path);
      window.scrollTo(0, 0);
    }
  };

  // Route matching
  const renderCurrentRoute = () => {
    // Normalization
    const path = currentPath.replace(/\/+$/, '') || '/';

    // Directory settings are presentation controls, not a code execution engine.
    // Render the tool immediately from the built-in catalog; only block the
    // route once a loaded catalog confirms the tool is disabled. Blocking on
    // the catalog fetch caused a "Loading tool availability…" flash and a
    // large layout shift on every tool page.
    if (!isToolFlagEnabled(path)) return <ToolUnavailableView navigate={navigate} />;
    if (INSTALLED_TOOLS.some(tool => tool.path === canonicalToolPath(path))) {
      if (!catalogLoading && !canVisitTool(catalog, path)) return <NotFoundView navigate={navigate} />;
    }

    if (path === '/') {
      return <HomeView navigate={navigate} tools={liveTools} />;
    }

    if (path === '/qr-code-generator') {
      return <QRGeneratorView />;
    }

    if (path === '/compress-pdf') {
      return <PDFCompressorView />;
    }

    if (path === '/merge-pdf') {
      return <MergePdfView />;
    }

    if (path === '/split-pdf') {
      return <SplitPdfView />;
    }

    if (path === '/rotate-pdf') {
      return <RotatePdfView />;
    }

    if (path === '/organize-pdf') {
      return <OrganizePdfView />;
    }

    if (path === '/pdf-to-excel') {
      return <PdfToExcelView />;
    }

    if (path === '/excel-to-pdf') {
      return <ExcelToPdfView />;
    }

    if (path === '/sign-pdf') {
      return <SignPdfView />;
    }

    if (path === '/fill-pdf-form') {
      return <FillPdfFormView />;
    }

    if (path === '/pdf-to-text') {
      return <PdfToTextView />;
    }

    if (path === '/ocr-pdf') {
      return <OcrPdfView />;
    }

    if (path === '/pdf-to-powerpoint') {
      return <PdfToPowerpointView />;
    }

    if (path === '/powerpoint-to-pdf') {
      return <PowerpointToPdfView />;
    }

    if (path === '/extract-images-from-pdf') {
      return <ExtractImagesView />;
    }

    if (path === '/watermark-pdf') {
      return <WatermarkPdfView />;
    }

    if (path === '/add-page-numbers') {
      return <AddPageNumbersView />;
    }

    if (path === '/crop-pdf') {
      return <CropPdfView />;
    }

    if (path === '/html-to-pdf') {
      return <HtmlToPdfView />;
    }

    if (path === '/repair-pdf') {
      return <RepairPdfView />;
    }

    if (path === '/compare-pdf') {
      return <ComparePdfView />;
    }

    if (path === '/redact-pdf') {
      return <RedactPdfView />;
    }

    if (path === '/pdf-to-jpg') {
      return <PdfToJpgView />;
    }

    if (path === '/protect-pdf') {
      return <ProtectUnlockPdfView mode="protect" />;
    }

    if (path === '/unlock-pdf') {
      return <ProtectUnlockPdfView mode="unlock" />;
    }

    if (path === '/image-to-pdf') {
      return <ImageToPdfView />;
    }

    if (path === '/scan-to-pdf') {
      return <ScanToPdfView />;
    }

    // Split per plan 7.1/7.2; the old combined URL redirects (see
    // public/_redirects + prerendered alias) and canonicalizes here.
    if (path === '/ai-summarizer' || path === '/ai-pdf-summarizer') {
      return <AiSummarizerView />;
    }
    if (path === '/chat-with-pdf') {
      return <ChatWithPdfView />;
    }

    if (path === '/edit-pdf') {
      return <PDFEditorView />;
    }

    if (path === '/background-remover') {
      return <BackgroundRemoverView />;
    }

    if (path === '/image-compressor') {
      return <ImageCompressorView />;
    }

    if (path === '/image-resizer') {
      return <ImageResizerView />;
    }

    if (path === '/image-converter') {
      return <ImageConverterView />;
    }

    if (path === '/heic-to-jpg') {
      return <HeicToJpgView />;
    }

    // Phase 1: calculators hub + 15 separate calculator pages, password
    // generator and word counter — each its own URL for SEO (plan 3B/4.4).
    if (path === '/calculators') return <CalculatorsHubView navigate={navigate} />;
    if (path === '/percentage-calculator') return <PercentageCalculatorView navigate={navigate} />;
    if (path === '/gpa-calculator') return <GpaCalculatorView navigate={navigate} />;
    if (path === '/cgpa-calculator') return <CgpaCalculatorView navigate={navigate} />;
    if (path === '/age-calculator') return <AgeCalculatorView navigate={navigate} />;
    if (path === '/bmi-calculator') return <BmiCalculatorView navigate={navigate} />;
    if (path === '/emi-calculator') return <EmiCalculatorView navigate={navigate} />;
    if (path === '/discount-calculator') return <DiscountCalculatorView navigate={navigate} />;
    if (path === '/tip-calculator') return <TipCalculatorView navigate={navigate} />;
    if (path === '/date-difference-calculator') return <DateDifferenceCalculatorView navigate={navigate} />;
    if (path === '/time-calculator') return <TimeCalculatorView navigate={navigate} />;
    if (path === '/unit-converter') return <UnitConverterView navigate={navigate} />;
    if (path === '/scientific-calculator') return <ScientificCalculatorView navigate={navigate} />;
    if (path === '/fraction-calculator') return <FractionCalculatorView navigate={navigate} />;
    if (path === '/average-calculator') return <AverageCalculatorView navigate={navigate} />;
    if (path === '/interest-calculator') return <InterestCalculatorView navigate={navigate} />;
    if (path === '/password-generator') return <PasswordGeneratorView navigate={navigate} />;
    if (path === '/word-counter') return <WordCounterView navigate={navigate} />;

    // One unified Card Maker; each route preselects its tab and keeps its
    // own SEO title/canonical. No card URL is closed or redirected.
    if (path === '/visiting-card-generator' || path === '/visiting-card' || path === '/visiting-card-maker') {
      return <CardMakerView key="visiting" initialTab="visiting" navigate={navigate} />;
    }
    if (path === '/wedding-card-maker') return <CardMakerView key="wedding" initialTab="wedding" navigate={navigate} />;
    if (path === '/birthday-card-maker') return <CardMakerView key="birthday" initialTab="birthday" navigate={navigate} />;
    if (path === '/ai-card-generator') return <CardMakerView key="ai" initialTab="ai" navigate={navigate} />;
    // NEW standalone Animated Invitation tool (separate from card maker).
    if (path === '/invitation-maker') return <InvitationMakerView />;

    if (path === '/pdf-to-word') return <DocumentConverterView mode="pdf-to-word" />;
    if (path === '/word-to-pdf') return <DocumentConverterView mode="word-to-pdf" />;

    if (path === '/compress-video' || path === '/video-compressor') {
      return <VideoCompressorView />;
    }

    // Phase 2: video tools, passport photo, image OCR, PDF to Markdown,
    // text to speech — separate pages, old tools untouched (plan 5.1-5.6).
    if (path === '/video-to-mp3') return <VideoToMp3View />;
    if (path === '/trim-video') return <TrimVideoView />;
    if (path === '/resize-video') return <ResizeVideoView />;
    if (path === '/video-to-gif') return <VideoToGifView />;
    if (path === '/passport-photo-maker') return <PassportPhotoView />;
    if (path === '/image-to-text') return <ImageToTextView />;
    if (path === '/pdf-to-markdown') return <PdfToMarkdownView />;
    if (path === '/text-to-speech') return <TextToSpeechView />;

    // Phase 4: Magic Eraser, AI Upscaler, Paraphraser, Grammar Checker,
    // Audio Transcribe, Translate PDF — separate pages (plan 7.3-7.7).
    if (path === '/magic-eraser') return <MagicEraserView />;
    if (path === '/ai-upscaler') return <AiUpscalerView />;
    if (path === '/ai-paraphraser') return <AiParaphraserView />;
    if (path === '/grammar-checker') return <GrammarCheckerView />;
    if (path === '/audio-to-text') return <AudioTranscribeView />;
    if (path === '/translate-pdf') return <TranslatePdfView />;

    if (path === '/blog') {
      return <BlogView navigate={navigate} />;
    }

    if (path.startsWith('/blog/')) {
      const slug = path.replace('/blog/', '');
      return <BlogPostView slug={slug} navigate={navigate} />;
    }

    if (path === '/about') {
      return <AboutView navigate={navigate} />;
    }

    if (path === '/contact') {
      return <ContactView />;
    }

    if (path === '/privacy-policy') {
      return <LegalView docType="privacy-policy" navigate={navigate} />;
    }

    if (path === '/terms') {
      return <LegalView docType="terms" navigate={navigate} />;
    }

    if (path === '/acceptable-use') {
      return <LegalView docType="acceptable-use" navigate={navigate} />;
    }

    if (path === '/copyright-dmca') {
      return <LegalView docType="copyright-dmca" navigate={navigate} />;
    }

    if (path === '/admin') {
      return <AdminView />;
    }

    return <NotFoundView navigate={navigate} />;
  };

  // Animated invitations are standalone pages guests open from a shared
  // link — no navbar, footer, cookie banner or assistant over the ceremony.
  const inviteGuest = currentPath.replace(/\/+$/, '').match(/^\/invite\/([a-z0-9]{10})$/);
  if (inviteGuest) {
    return (
      <React.Suspense fallback={<div role="status" aria-label="Loading invitation" className="flex min-h-screen items-center justify-center bg-[#FBF6EC] text-[#4A3421]">Opening your invitation…</div>}>
        <InviteGuestView id={inviteGuest[1]} />
      </React.Suspense>
    );
  }
  if (currentPath.replace(/\/+$/, '') === '/invite') {
    return (
      <React.Suspense fallback={<div role="status" aria-label="Loading invitation" className="flex min-h-screen items-center justify-center bg-[#FBF6EC] text-[#4A3421]">Opening your invitation…</div>}>
        <InviteView />
      </React.Suspense>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] font-sans">
      <Navbar currentPath={currentPath} navigate={navigate} tools={liveTools} />
      <main className="flex-1">
        <React.Suspense fallback={(
          <div role="status" aria-live="polite" aria-label="Loading tool" className="mx-auto max-w-7xl px-6 py-10 min-h-[70vh]">
            <div className="mx-auto max-w-2xl text-center">
              <div className="mx-auto h-9 w-64 max-w-full rounded-lg bg-slate-200/80 animate-pulse" />
              <div className="mx-auto mt-4 h-4 w-96 max-w-full rounded bg-slate-200/60 animate-pulse" />
            </div>
            <div className="mx-auto mt-10 max-w-5xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-10">
              <div className="h-56 rounded-2xl bg-slate-100 animate-pulse" />
              <div className="mt-6 h-12 rounded-xl bg-slate-200/70 animate-pulse" />
            </div>
          </div>
        )}>
          {renderCurrentRoute()}
        </React.Suspense>
        {/* Answer-first Quick answer + facts table on the homepage and tool
            pages (same data as the static HTML/schema; renders nothing on
            blog, legal, admin or unknown routes). */}
        {isToolFlagEnabled(currentPath) && (<React.Suspense fallback={null}><ToolAnswerSection path={currentPath} /></React.Suspense>)}
        {/* Real feedback + moderated reviews on every tool page. */}
        {(() => {
          const tool = INSTALLED_TOOLS.find(
            item => item.path === canonicalToolPath(currentPath.replace(/\/+$/, '') || '/'));
          return tool && isToolFlagEnabled(tool.path) ? (
            <ErrorBoundary fallback={null}>
              <React.Suspense fallback={null}>
                <ToolFeedback toolId={tool.id} toolTitle={tool.title} />
              </React.Suspense>
            </ErrorBoundary>
          ) : null;
        })()}
        <InstallAppBanner />
      </main>
      <Footer navigate={navigate} tools={liveTools} />
      <CookieBanner />
      {/* Optional enhancements are loaded only after core page assets finish. */}
      {enableOptionalUi && (<>
        <ErrorBoundary fallback={null}>
          <React.Suspense fallback={null}>
            <PointerEffects />
          </React.Suspense>
        </ErrorBoundary>
        <ErrorBoundary fallback={null}>
          <React.Suspense fallback={null}>
            <ToolAssistant navigate={navigate} />
          </React.Suspense>
        </ErrorBoundary>
      </>)}
    </div>
  );
}
