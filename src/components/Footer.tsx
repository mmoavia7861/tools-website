import React from 'react';
import { ShieldCheck } from 'lucide-react';
import type { ToolEntry } from '../data/toolCatalog';

interface FooterProps {
  navigate: (path: string) => void;
  tools: ToolEntry[];
}

// Same grouping as the navbar mega-menu, so the footer stays a set of
// short columns instead of one long list as the tool count grows.
// Any tool not listed here lands in "More Tools", so a new tool can
// never silently disappear from the footer.
const TOOL_GROUPS: { heading: string; paths: string[] }[] = [
  {
    heading: 'PDF Tools',
    paths: [
      '/scan-to-pdf', '/edit-pdf', '/merge-pdf', '/split-pdf', '/rotate-pdf', '/organize-pdf',
      '/compress-pdf', '/crop-pdf', '/add-page-numbers', '/watermark-pdf',
    ],
  },
  {
    heading: 'Convert',
    paths: [
      '/pdf-to-word', '/word-to-pdf', '/image-to-pdf', '/pdf-to-excel',
      '/excel-to-pdf', '/pdf-to-powerpoint', '/powerpoint-to-pdf',
      '/pdf-to-jpg', '/extract-images-from-pdf', '/html-to-pdf', '/ocr-pdf', '/pdf-to-text', '/pdf-to-markdown',
    ],
  },
  {
    heading: 'Security & More',
    paths: [
      '/sign-pdf', '/fill-pdf-form', '/protect-pdf', '/unlock-pdf', '/redact-pdf',
      '/compare-pdf', '/repair-pdf',
    ],
  },
  {
    heading: 'Image & More',
    paths: [
      '/qr-code-generator', '/background-remover', '/image-compressor',
      '/image-resizer', '/image-converter', '/heic-to-jpg', '/passport-photo-maker',
      '/image-to-text', '/magic-eraser', '/ai-upscaler',
    ],
  },
  {
    heading: 'Video Tools',
    paths: [
      '/compress-video', '/video-to-mp3', '/trim-video', '/resize-video', '/video-to-gif', '/audio-to-text',
    ],
  },
  {
    heading: 'AI Tools',
    paths: [
      '/ai-summarizer', '/chat-with-pdf', '/magic-eraser', '/ai-upscaler', '/ai-paraphraser',
      '/grammar-checker', '/audio-to-text', '/translate-pdf', '/ai-card-generator', '/background-remover',
    ],
  },
  {
    heading: 'Calculators',
    paths: [
      '/calculators', '/percentage-calculator', '/gpa-calculator', '/cgpa-calculator',
      '/age-calculator', '/bmi-calculator', '/emi-calculator', '/discount-calculator',
      '/tip-calculator', '/date-difference-calculator', '/time-calculator',
      '/unit-converter', '/scientific-calculator', '/fraction-calculator',
      '/average-calculator', '/interest-calculator',
    ],
  },
  {
    heading: 'Utilities',
    paths: ['/password-generator', '/word-counter', '/text-to-speech'],
  },
  {
    heading: 'Card Maker',
    paths: [
      '/visiting-card-generator', '/wedding-card-maker',
      '/birthday-card-maker', '/ai-card-generator', '/invitation-maker',
    ],
  },
];

const RESOURCE_LINKS = [
  { label: 'Guides & Blog', path: '/blog' },
  { label: 'About ToolsCresta', path: '/about' },
  { label: 'Contact & Support', path: '/contact' },
];

const LEGAL_LINKS = [
  { label: 'Privacy Policy', path: '/privacy-policy' },
  { label: 'Terms of Service', path: '/terms' },
  { label: 'Acceptable Use Policy', path: '/acceptable-use' },
  { label: 'Copyright & DMCA', path: '/copyright-dmca' },
];

export const Footer: React.FC<FooterProps> = ({ navigate, tools }) => {
  const byPath = new Map(tools.map(tool => [tool.path, tool]));
  const grouped = new Set(TOOL_GROUPS.flatMap(group => group.paths));
  const groups = TOOL_GROUPS.map(group => ({
    heading: group.heading,
    items: group.paths
      .map(path => byPath.get(path))
      .filter((tool): tool is ToolEntry => Boolean(tool)),
  }));
  const ungrouped = tools.filter(tool => !grouped.has(tool.path));
  if (ungrouped.length > 0) {
    groups[groups.length - 1].items.push(...ungrouped);
  }

  const go = (path: string) => (event: React.MouseEvent) => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      navigate(path);
    }
  };
  const linkClass = 'inline-flex min-h-11 items-center text-slate-600 hover:text-blue-600 transition sm:min-h-0';
  const headingClass = 'text-xs font-semibold uppercase tracking-wider text-slate-900';

  return (
    <footer className="border-t border-slate-200 bg-white text-slate-600 mt-20">
      <div className="mx-auto max-w-7xl px-4 pt-12 pb-28 sm:px-6 sm:pb-32 lg:px-8">
        {/* Brand row */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
                <svg
                  className="h-4 w-4 fill-current"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
                </svg>
              </div>
              <span className="text-lg font-bold text-[#0F172A]">
                Tools<span className="text-blue-600">Cresta</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Fast, secure, and private online utilities. Browser-first tools with optional server processing. See our Privacy Policy for details.
            </p>
            <div className="flex flex-wrap gap-2 pt-1" aria-label="ToolsCresta on social media">
              {[
                ['Instagram', 'https://www.instagram.com/toolscrestaofficial/'],
                ['Facebook', 'https://www.facebook.com/toolscrestaofficial/'],
                ['TikTok', 'https://www.tiktok.com/@toolscrestaofficial'],
              ].map(([label, href]) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:border-blue-300 hover:text-blue-700">
                  {label} @toolscrestaofficial
                </a>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-700 font-medium sm:pt-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Browser processing where supported</span>
          </div>
        </div>

        {/* Grouped link columns */}
        <nav
          aria-label="Footer"
          className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-6"
        >
          {groups.filter(group => group.items.length > 0).map(group => (
            <div key={group.heading}>
              <h3 className={headingClass}>{group.heading}</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {group.items.map(tool => (
                  <li key={tool.id}>
                    <a
                      href={import.meta.env.BASE_URL + tool.path.slice(1) + '/'}
                      onClick={go(tool.path)}
                      className={linkClass}
                    >
                      {tool.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h3 className={headingClass}>Resources</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {RESOURCE_LINKS.map(link => (
                <li key={link.path}>
                  <a
                    href={`${import.meta.env.BASE_URL}${link.path.slice(1)}/`}
                    onClick={go(link.path)}
                    className={linkClass}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <a href="mailto:support@toolscresta.com" className={`${linkClass} text-[13px] whitespace-nowrap`}>
                  support@toolscresta.com
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className={headingClass}>Legal & Privacy</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {LEGAL_LINKS.map(link => (
                <li key={link.path}>
                  <a
                    href={`${import.meta.env.BASE_URL}${link.path.slice(1)}/`}
                    onClick={go(link.path)}
                    className={linkClass}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        {/* Bottom Bar */}
        <div className="mt-10 border-t border-slate-100 pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>© {new Date().getFullYear()} ToolsCresta. All rights reserved. Built by <a href="https://moaviaseo.com/" className="hover:text-blue-600 transition">Moavia Hassan</a></p>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
              Free tools • Privacy information available
            </span>
            <button
              type="button"
              onClick={() => {
                try { localStorage.removeItem('toolscresta_privacy_consent'); } catch { /* storage blocked */ }
                const tag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
                if (typeof tag === 'function') {
                  tag('consent', 'update', { analytics_storage: 'denied' });
                }
                window.location.reload();
              }}
              className="text-slate-500 hover:text-slate-700 hover:underline"
            >
              Reset Cookie Preferences
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
