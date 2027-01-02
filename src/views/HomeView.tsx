import React, { useEffect, useState } from 'react';
import {
  QrCode,
  FileText,
  Sparkles,
  ShieldCheck,
  Zap,
  Lock,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  EyeOff,
  Cpu,
  CreditCard,
  Video
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { FAQ_ITEMS } from '../data/homeContent';
import { usePublicBlogPosts } from '../services/blogContent';
import type { ToolEntry } from '../data/toolCatalog';
import { usePublicHomeSettings } from '../services/siteContent';
import { readRecentTools } from '../utils/recentTools';

const TOOL_GROUPS = [
  { title: 'PDF & document tools', paths: ['/merge-pdf', '/split-pdf', '/rotate-pdf', '/organize-pdf', '/pdf-to-excel', '/excel-to-pdf', '/sign-pdf', '/ocr-pdf', '/pdf-to-powerpoint', '/powerpoint-to-pdf', '/extract-images-from-pdf', '/watermark-pdf', '/add-page-numbers', '/crop-pdf', '/html-to-pdf', '/repair-pdf', '/compare-pdf', '/redact-pdf', '/pdf-to-jpg', '/protect-pdf', '/unlock-pdf', '/compress-pdf', '/image-to-pdf', '/scan-to-pdf', '/edit-pdf', '/pdf-to-word', '/word-to-pdf'] },
  { title: 'AI tools', paths: ['/ai-summarizer', '/chat-with-pdf', '/magic-eraser', '/ai-upscaler', '/ai-paraphraser', '/grammar-checker', '/audio-to-text', '/translate-pdf', '/ai-card-generator'] },
  { title: 'PDF & document tools', paths: ['/merge-pdf', '/split-pdf', '/rotate-pdf', '/organize-pdf', '/pdf-to-excel', '/excel-to-pdf', '/sign-pdf', '/fill-pdf-form', '/ocr-pdf', '/pdf-to-text', '/pdf-to-markdown', '/pdf-to-powerpoint', '/powerpoint-to-pdf', '/extract-images-from-pdf', '/watermark-pdf', '/add-page-numbers', '/crop-pdf', '/html-to-pdf', '/repair-pdf', '/compare-pdf', '/redact-pdf', '/pdf-to-jpg', '/protect-pdf', '/unlock-pdf', '/compress-pdf', '/image-to-pdf', '/scan-to-pdf', '/ai-pdf-summarizer', '/edit-pdf', '/pdf-to-word', '/word-to-pdf'] },
  { title: 'QR, image & video tools', paths: ['/qr-code-generator', '/background-remover', '/image-compressor', '/image-resizer', '/image-converter', '/heic-to-jpg', '/passport-photo-maker', '/image-to-text', '/magic-eraser', '/ai-upscaler', '/compress-video', '/video-to-mp3', '/trim-video', '/resize-video', '/video-to-gif', '/audio-to-text'] },
  { title: 'Card Maker — visiting, wedding, birthday, AI & animated invitations', paths: ['/visiting-card-generator', '/ai-card-generator', '/wedding-card-maker', '/birthday-card-maker', '/invitation-maker'] },
  { title: 'Calculators & everyday utilities', paths: ['/calculators', '/percentage-calculator', '/gpa-calculator', '/cgpa-calculator', '/age-calculator', '/bmi-calculator', '/emi-calculator', '/discount-calculator', '/tip-calculator', '/date-difference-calculator', '/time-calculator', '/unit-converter', '/scientific-calculator', '/fraction-calculator', '/average-calculator', '/interest-calculator', '/password-generator', '/word-counter', '/text-to-speech'] }
] as const;

const groupedPaths = new Set<string>(TOOL_GROUPS.flatMap(group => [...group.paths]));
const isDocumentConverter = (path: string) => path === '/pdf-to-word' || path === '/word-to-pdf';

interface HomeViewProps {
  navigate: (path: string) => void;
  tools: ToolEntry[];
}

export const HomeView: React.FC<HomeViewProps> = ({ navigate, tools }) => {
  const home = usePublicHomeSettings();
  const toolGroups = [
    ...TOOL_GROUPS.map(group => ({
      title: group.title,
      tools: tools.filter(tool => group.paths.some(path => path === tool.path))
    })),
    { title: 'More tools', tools: tools.filter(tool => !groupedPaths.has(tool.path)) }
  ].filter(group => group.tools.length > 0);
  const { posts: blogPosts, loading: blogLoading } = usePublicBlogPosts();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [toolQuery, setToolQuery] = useState('');
  const [recentPaths, setRecentPaths] = useState<string[]>([]);
  // Seasonal New Year 2027 theme (Ivory Gold): live countdown to
  // 1 Jan 2027 (visitor's local midnight), auto-removes after 10 Jan 2027.
  const showNewYearTheme = new Date() <= new Date('2027-01-10T23:59:59');
  const [countdown, setCountdown] = useState(() => Math.max(0, new Date('2027-01-01T00:00:00').getTime() - Date.now()));
  useEffect(() => {
    if (!showNewYearTheme) return;
    const tick = () => setCountdown(Math.max(0, new Date('2027-01-01T00:00:00').getTime() - Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [showNewYearTheme]);
  const countdownParts = [
    { value: Math.floor(countdown / 86400000), label: 'Days' },
    { value: Math.floor(countdown / 3600000) % 24, label: 'Hours' },
    { value: Math.floor(countdown / 60000) % 60, label: 'Minutes' },
    { value: Math.floor(countdown / 1000) % 60, label: 'Seconds' }
  ];
  // Digit morph: over the final 48 hours the 6 of 2026 rises and fades
  // while the 7 of 2027 rises into its place, proportional to time left.
  // At 1 Jan 2027 progress is 1: 6 gone, 7 settled. Reduced motion snaps.
  const digitProgressRaw = Math.min(1, Math.max(0, 1 - countdown / (48 * 3600000)));
  const prefersReducedMotion = typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const digitProgress = prefersReducedMotion ? (countdown > 0 ? 0 : 1) : digitProgressRaw;
  useEffect(() => { setRecentPaths(readRecentTools()); }, []);
  const recentTools = recentPaths
    .map(path => tools.find(tool => tool.path === path))
    .filter((tool): tool is ToolEntry => Boolean(tool));
  const normalizedQuery = toolQuery.trim().toLowerCase();
  const visibleToolGroups = normalizedQuery
    ? toolGroups
        .map(group => ({
          ...group,
          tools: group.tools.filter(tool =>
            `${tool.title} ${tool.description} ${tool.path}`.toLowerCase().includes(normalizedQuery))
        }))
        .filter(group => group.tools.length > 0)
    : toolGroups;

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': 'https://toolscresta.com/#website',
    name: 'ToolsCresta',
    url: 'https://toolscresta.com/',
    description: home.description,
    publisher: {
      '@type': 'Organization',
      '@id': 'https://toolscresta.com/#organization',
      name: 'ToolsCresta',
      url: 'https://toolscresta.com/',
      email: 'support@toolscresta.com',
      contactPoint: {
        '@type': 'ContactPoint',
        email: 'support@toolscresta.com',
        contactType: 'customer support',
        url: 'https://toolscresta.com/contact/'
      },
      founder: {
        '@type': 'Person',
        '@id': 'https://toolscresta.com/#founder',
        name: 'Moavia Hassan',
        url: 'https://toolscresta.com/about/',
        sameAs: ['https://moaviaseo.com/']
      }
    }
  };

  return (
    <>
      <SEOHead
        title="Free Online Tools – PDF, QR & Image | ToolsCresta"
        description={home.description}
        canonicalPath="/"
        jsonLd={jsonLd}
      />

      {/* Hero Section */}
      <section className={showNewYearTheme
        ? 'relative overflow-hidden pt-12 pb-14 md:pt-16 md:pb-20 border-b border-[#E7D9B4] bg-[#FBF6EA]'
        : 'relative overflow-hidden pt-12 pb-16 md:pt-20 md:pb-24 border-b border-slate-200/60 bg-gradient-to-b from-blue-50/40 via-white to-slate-50/50'}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          {showNewYearTheme ? (
            <>
              <p aria-hidden="true" className="mb-4 text-sm tracking-[0.9em] text-[#B8860B]">✦✦✦</p>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#C99700] bg-[#FFFDF6] px-4 py-1.5 text-xs font-extrabold uppercase tracking-widest text-[#9A7200] shadow-xs mb-6">
                <Sparkles className="h-4 w-4" />
                <span>New Year 2027</span>
              </div>
              <h1 className="text-4xl font-extrabold tracking-tight text-[#14213D] sm:text-5xl md:text-6xl max-w-4xl mx-auto leading-tight">
                Happy New Year{' '}
                <span className="whitespace-nowrap text-[#B8860B]">
                  <span className="sr-only">{countdown > 0 ? '2026 turning into 2027' : '2027'}</span>
                  <span aria-hidden="true">202</span><span aria-hidden="true" className="ny-digit-slot">
                    <span className="ny-digit" style={{
                      transform: `translateY(${(-digitProgress * 0.95).toFixed(3)}em)`,
                      opacity: Math.max(0, 1 - digitProgress * 1.15)
                    }}>6</span>
                    <span className="ny-digit" style={{
                      transform: `translateY(${((1 - digitProgress) * 0.95).toFixed(3)}em)`,
                      opacity: Math.min(1, digitProgress * 1.15)
                    }}>7</span>
                  </span>
                </span><br />
                Free Online Tools for Everyone
              </h1>
              <p className="mt-5 max-w-2xl mx-auto text-base sm:text-lg text-slate-600 leading-relaxed">
                PDF, QR, image, video, card aur calculator tools — free, no sign up, no watermark.
                Naye saal ka card banao aur apno ko bhejo.
              </p>
              {countdown === 0 && (
                <p className="ny-celebration mt-8 text-xl font-extrabold text-[#B8860B] sm:text-2xl">
                  🎆 2027 aa gaya — Happy New Year! 🎆
                </p>
              )}
              {countdown > 0 && (
              <div className="mt-8 flex items-stretch justify-center gap-2.5 sm:gap-4" role="timer"
                aria-label={countdown > 0 ? 'Countdown to New Year 2027' : 'Happy New Year 2027'}>
                {countdownParts.map(part => (
                  <div key={part.label} className="w-[70px] rounded-2xl border border-[#E7D9B4] bg-white px-2 py-3 shadow-sm sm:w-24 sm:py-4">
                    <p className="text-3xl font-extrabold tabular-nums text-[#B8860B] sm:text-4xl">
                      {String(part.value).padStart(2, '0')}
                    </p>
                    <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 sm:text-xs">{part.label}</p>
                  </div>
                ))}
              </div>
              )}
            </>
          ) : (
            <>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3.5 py-1 text-xs font-semibold text-blue-700 shadow-xs mb-6">
                <ShieldCheck className="h-4 w-4" />
                <span>{home.announcement}</span>
              </div>
              <h1 className="text-4xl font-extrabold tracking-tight text-[#0F172A] sm:text-5xl md:text-6xl max-w-4xl mx-auto leading-tight">
                {home.headline} <br />
                <span className="text-blue-600">{home.highlight}</span>
              </h1>
              <p className="mt-5 max-w-2xl mx-auto text-base sm:text-lg text-slate-600 leading-relaxed">
                {home.description}
              </p>
            </>
          )}

          {showNewYearTheme ? (
            <>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <a href="/ai-card-generator/?occasion=new-year"
                  className="flex min-h-12 items-center gap-2 rounded-full bg-[#B8860B] px-7 py-3.5 text-base font-extrabold text-white shadow-md shadow-[#B8860B]/25 hover:bg-[#9A7200] focus:outline-none focus:ring-2 focus:ring-[#B8860B] focus:ring-offset-2 transition">
                  <span>Make a New Year Card</span>
                  <ArrowRight className="h-5 w-5" />
                </a>
                <button
                  type="button"
                  onClick={() => document.getElementById('all-tools-heading')?.scrollIntoView({ behavior: 'smooth' })}
                  className="flex min-h-12 items-center gap-2 rounded-full border border-[#C99700] bg-[#FFFDF6] px-6 py-3.5 text-base font-bold text-[#14213D] hover:bg-white transition"
                >
                  Explore {tools.length} Free Tools
                </button>
              </div>
              <div className="mt-12 grid grid-cols-2 gap-3 text-left lg:grid-cols-4 lg:gap-4 max-w-5xl mx-auto">
                {[
                  { icon: FileText, title: 'Compress PDF', text: 'PDF size kam karo, quality rakho', path: '/compress-pdf' },
                  { icon: Sparkles, title: 'AI Card Maker', text: 'New Year card AI se banao', path: '/ai-card-generator' },
                  { icon: QrCode, title: 'QR Generator', text: 'Free QR code seconds mein', path: '/qr-code-generator' },
                  { icon: EyeOff, title: 'Background Remover', text: 'Photo ka background hatao', path: '/background-remover' }
                ].map(card => (
                  <button key={card.path} type="button" onClick={() => navigate(card.path)}
                    className="rounded-2xl border border-[#E7D9B4] bg-white p-4 text-left shadow-xs hover:border-[#C99700] hover:shadow-md transition sm:p-5">
                    <card.icon className="mb-2 h-5 w-5 text-[#B8860B]" />
                    <span className="block text-sm font-bold text-[#14213D] sm:text-base">{card.title}</span>
                    <span className="mt-1 block text-xs text-slate-500 sm:text-sm">{card.text}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => document.getElementById('all-tools-heading')?.scrollIntoView({ behavior: 'smooth' })}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-base font-medium text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 transition"
            >
              <span>Explore Free Tools</span>
              <ArrowRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/about')}
              className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-base font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              How ToolsCresta Protects Privacy
            </button>
          </div>
          )}

          {/* Quick trust badges */}
          {!showNewYearTheme && (
          <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto text-left">
            <div className="flex items-center gap-2.5 rounded-xl bg-white/80 p-3 border border-slate-100 shadow-xs">
              <Cpu className="h-5 w-5 text-blue-600 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-slate-900">On-Device Logic</p>
                <p className="text-slate-500">Fast browser processing</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-white/80 p-3 border border-slate-100 shadow-xs">
              <EyeOff className="h-5 w-5 text-emerald-600 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-slate-900">File Privacy</p>
                <p className="text-slate-500">See each tool's policy</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-white/80 p-3 border border-slate-100 shadow-xs">
              <Zap className="h-5 w-5 text-amber-500 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-slate-900">Free browser tools</p>
                <p className="text-slate-500">Server limits may apply</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-white/80 p-3 border border-slate-100 shadow-xs">
              <Lock className="h-5 w-5 text-indigo-600 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-slate-900">No Signup</p>
                <p className="text-slate-500">Immediate access</p>
              </div>
            </div>
          </div>
          )}
        </div>
      </section>

      {/* All available tools: visible even when the visitor does not use the menu. */}
      <section aria-labelledby="all-tools-heading" className="bg-white border-b border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 id="all-tools-heading" className="text-2xl font-bold text-slate-900 mb-2">Browse all online tools</h2>
          <p className="text-sm text-slate-600 mb-5">Choose a tool to open its dedicated page. Features depend on your browser and device.</p>
          <div className="mb-6 max-w-md">
            <label htmlFor="tool-search" className="sr-only">Search tools</label>
            <input
              id="tool-search"
              type="search"
              value={toolQuery}
              onChange={event => setToolQuery(event.target.value)}
              placeholder="Search tools — try PDF, QR, GPA, BMI, password…"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>
          {visibleToolGroups.length === 0 && (
            <p className="mb-6 text-sm text-slate-600" role="status">
              No tool matches “{toolQuery.trim()}”. Try “PDF”, “QR”, “GPA” or clear the search to see all tools.
            </p>
          )}
          {recentTools.length > 0 && !normalizedQuery && (
            <div className="mb-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Recently used</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {recentTools.map(tool => (
                  <button
                    key={tool.path}
                    type="button"
                    onClick={() => navigate(tool.path)}
                    className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-700 transition"
                  >
                    {tool.title}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="space-y-6">
            {visibleToolGroups.map((group, groupIndex) => (
              <div key={group.title + groupIndex}
                id={visibleToolGroups.findIndex(g => g.title === group.title) === groupIndex
                  ? group.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
                  : undefined}
                className="scroll-mt-24">
                <h3 className="mb-2 text-sm font-semibold text-slate-900">{group.title}</h3>
                <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                  {group.tools.map(tool => (
                    <li key={tool.path}>
                      <a
                        href={import.meta.env.BASE_URL + tool.path.slice(1) + '/'}
                        onClick={event => {
                          if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                          event.preventDefault();
                          navigate(tool.path);
                        }}
                        className="block h-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm font-semibold text-blue-700 hover:border-blue-400 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                      >
                        {tool.title} <span aria-hidden="true">→</span>
                        {isDocumentConverter(tool.path) && (
                          <span className="mt-1 block text-xs font-normal text-slate-600">Browser mode or optional cloud upload</span>
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Admin-featured tools */}
      <section className="py-16 md:py-20 bg-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              Essential Production Tools
            </h2>
            <p className="mt-2 text-slate-600 text-sm sm:text-base">
              Explore purpose-built QR, PDF, image, card and calculator tools. Check each tool’s supported formats, limitations and privacy notes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tools.filter(tool => tool.featured).map(tool => (
              <article key={tool.id} className="flex flex-col justify-between rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs hover:shadow-md hover:border-blue-300 transition">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 mb-4">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{tool.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{tool.description}</p>
                </div>
                <button type="button" onClick={() => navigate(tool.path)}
                  className="mt-6 w-full flex justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                  Open tool <ArrowRight className="h-4 w-4" />
                </button>
              </article>
            ))}
            {tools.every(tool => !tool.featured) && (
              <p className="col-span-full text-center text-sm text-slate-600">Browse the tool directory above for all available utilities.</p>
            )}
          </div>
        </div>
      </section>

      {/* Reserved Compliant AdSlot */}
      <div className="mx-auto max-w-5xl px-4">
        <AdSlot slotId="home-mid-banner" format="horizontal" />
      </div>

      {/* Trust & Privacy Section */}
      <section className="py-16 bg-white border-y border-slate-200/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Engineered for Integrity
              </span>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Tools that respect your confidential documents and images
              </h2>
              <p className="mt-4 text-slate-600 leading-relaxed text-sm sm:text-base">
                Most web utilities secretly upload your files to remote cloud buckets, sell analytics to data brokers,
                or silently compress documents by degrading text into unreadable pixels. ToolsCresta was built to be fundamentally different.
              </p>

              <div className="mt-6 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Zero Retention Policy</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      We do not store uploaded PDFs or images in databases. Temporary processing memory is cleared immediately.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">No URL Fetching (SSRF Guard)</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      When you generate a QR code for a website, our servers never ping or scrape the URL. The string is encoded strictly on your device.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-purple-50 p-2 text-purple-600">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Honest Metrics</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      If an already-optimized PDF cannot be reduced further, we tell you directly. We never fake numbers or inflate compression statistics.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 shadow-xs">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Comparison Checklist</h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between py-2 border-b border-slate-200/80">
                  <span className="text-slate-600">On-device client-side QR generation</span>
                  <span className="font-semibold text-emerald-600">✓ ToolsCresta (Yes)</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-200/80">
                  <span className="text-slate-600">Permanent PDF upload retention</span>
                  <span className="font-semibold text-emerald-600">✕ None (Zero retention)</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-200/80">
                  <span className="text-slate-600">Requires registration or credit card</span>
                  <span className="font-semibold text-emerald-600">✕ Never</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-200/80">
                  <span className="text-slate-600">Transparent PNG alpha export</span>
                  <span className="font-semibold text-emerald-600">✓ Full 32-bit RGBA</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-600">Ad placement policy compliance</span>
                  <span className="font-semibold text-emerald-600">✓ Strict separation</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 bg-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Three Simple Steps to Results
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Every workflow is streamlined for speed without annoying modal gates or forced surveys.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="rounded-xl bg-white p-6 border border-slate-200 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-600 font-bold text-sm mb-4">
                1
              </div>
              <h3 className="font-bold text-slate-900">Select or Drop Your File</h3>
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                Choose a PDF, image, or enter your QR payload. Files are immediately inspected for valid magic-byte signatures.
              </p>
            </div>

            <div className="rounded-xl bg-white p-6 border border-slate-200 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-600 font-bold text-sm mb-4">
                2
              </div>
              <h3 className="font-bold text-slate-900">Adjust Output Settings</h3>
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                Pick your compression level, QR colors and margin, or transparent vs flattened solid background format.
              </p>
            </div>

            <div className="rounded-xl bg-white p-6 border border-slate-200 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-600 font-bold text-sm mb-4">
                3
              </div>
              <h3 className="font-bold text-slate-900">Download Instantly</h3>
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                Download high-resolution PNG, vector SVG, or optimized PDF. Your files are never held hostage or watermarked.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Educational Guides Section */}
      <section className="py-16 bg-white border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-10 gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Educational Resources & Guides
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Deepen your knowledge of digital document structures, barcode redundancy, and graphics encoding.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/blog')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              <span>View all guides</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {(blogLoading ? [] : blogPosts.slice(0, 3)).map((post) => (
              <article
                key={post.id}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-6 hover:bg-white hover:shadow-md transition duration-200"
              >
                <div>
                  <div className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider mb-2">
                    {post.readTime}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition">
                    <button
                      type="button"
                      onClick={() => navigate(`/blog/${post.slug}`)}
                      className="text-left"
                    >
                      {post.title}
                    </button>
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {post.excerpt}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => navigate(`/blog/${post.slug}`)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                  >
                    <span>Read Article</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 bg-[#F8FAFC] border-t border-slate-200">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Clear answers regarding privacy, file processing, and tool limitations.
            </p>
          </div>

          <div className="space-y-4">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-white transition shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    className="flex w-full items-center justify-between px-6 py-4 text-left font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 rounded-xl"
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-blue-600' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
};
