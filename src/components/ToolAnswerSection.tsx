import React from 'react';
import aeoContent from '../data/aeoContent.json';
import toolGuidance from '../data/toolGuidance.json';

interface AeoEntry {
  quickAnswer: string;
  facts: string[][];
}

const entries = aeoContent as Record<string, AeoEntry>;
interface GuidanceEntry { steps: string[]; faqs: { q: string; a: string }[] }
const guidance = toolGuidance as Record<string, GuidanceEntry>;

const RELATED_GUIDES: Record<string, { slug: string; title: string }[]> = {
  '/compress-pdf/': [{ slug: 'how-to-reduce-pdf-file-size-without-ruining-readability', title: 'How to reduce PDF file size without ruining readability' }],
  '/qr-code-generator/': [{ slug: 'how-qr-codes-work-and-when-to-use-them', title: 'How QR codes work and when to use them' }],
  '/background-remover/': [
    { slug: 'how-to-remove-background-from-image-free', title: 'How to remove a background from an image free' },
    { slug: 'transparent-png-vs-jpeg-which-format-should-you-use', title: 'Transparent PNG vs JPEG: which format should you use?' }
  ],
  '/pdf-to-jpg/': [{ slug: 'transparent-png-vs-jpeg-which-format-should-you-use', title: 'Transparent PNG vs JPEG: which format should you use?' }],
  '/extract-images-from-pdf/': [{ slug: 'transparent-png-vs-jpeg-which-format-should-you-use', title: 'Transparent PNG vs JPEG: which format should you use?' }],
  '/wedding-card-maker/': [{ slug: 'how-to-make-wedding-card-online-free-whatsapp', title: 'How to make a wedding card online free for WhatsApp' }],
  '/pdf-to-word/': [{ slug: 'how-to-convert-pdf-to-word-online-free', title: 'How to convert PDF to Word online free' }],
  '/image-to-pdf/': [{ slug: 'how-to-convert-jpg-to-pdf-online-free', title: 'How to convert JPG to PDF online free' }],
  '/image-converter/': [{ slug: 'transparent-png-vs-jpeg-which-format-should-you-use', title: 'Transparent PNG vs JPEG: which format should you use?' }],
  '/image-compressor/': [
    { slug: 'compress-image-to-100-kb-online-free', title: 'How to compress an image to 100 KB online free' },
    { slug: 'transparent-png-vs-jpeg-which-format-should-you-use', title: 'Transparent PNG vs JPEG: which format should you use?' }
  ]
};


/**
 * Answer-first AEO block: a direct Quick answer plus a facts table, rendered
 * visibly on the homepage and every tool page. The same data file feeds the
 * static (no-JS) HTML and structured data in scripts/prepare-pages-seo.mjs,
 * so visible content and schema never disagree.
 */
export const ToolAnswerSection: React.FC<{ path: string }> = ({ path }) => {
  const normalized = path === '/' ? '/' : `${path.replace(/\/+$/, '')}/`;
  const entry = entries[normalized];
  if (!entry) return null;
  const guides = RELATED_GUIDES[normalized] ?? [];
  const guide = normalized === '/' ? null : guidance[normalized];
  return (
    <section aria-label="Quick answer and key facts" className="bg-white border-t border-slate-200/80">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">Quick answer</h2>
        <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-700">{entry.quickAnswer}</p>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Key facts</caption>
            <tbody>
              {entry.facts.map(([label, value]) => (
                <tr key={label} className="border-b border-slate-100 last:border-b-0">
                  <th scope="row" className="w-36 sm:w-44 px-4 py-3 align-top font-semibold text-slate-900 bg-slate-50">{label}</th>
                  <td className="px-4 py-3 text-slate-600">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {guide && (
          <>
            <h2 className="mt-10 text-xl font-bold tracking-tight text-slate-900">How to use</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-6 text-sm sm:text-base leading-relaxed text-slate-700">
              {guide.steps.map(step => <li key={step}>{step}</li>)}
            </ol>
            <h2 className="mt-10 text-xl font-bold tracking-tight text-slate-900">Frequently asked questions</h2>
            <div className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200">
              {guide.faqs.map(({ q, a }) => (
                <details key={q} className="group px-4 py-3">
                  <summary className="cursor-pointer font-semibold text-slate-900">{q}</summary>
                  <p className="mt-2 text-sm sm:text-base leading-relaxed text-slate-700">{a}</p>
                </details>
              ))}
            </div>
          </>
        )}
        <div className="mt-6 text-sm">
          {guides.map(guide => (
            <p key={guide.slug} className="mt-1">
              <span className="font-semibold text-slate-900">Guide: </span>
              <a className="font-medium text-blue-700 hover:underline" href={`/blog/${guide.slug}/`}>
                {guide.title}
              </a>
            </p>
          ))}
          <p className="mt-1">
            <a className="font-medium text-blue-700 hover:underline" href="/blog/">
              All ToolsCresta guides
            </a>
          </p>
        </div>
      </div>
    </section>
  );
};
