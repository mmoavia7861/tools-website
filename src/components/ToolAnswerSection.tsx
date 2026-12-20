import React from 'react';
import aeoContent from '../data/aeoContent.json';

interface AeoEntry {
  quickAnswer: string;
  facts: string[][];
}

const entries = aeoContent as Record<string, AeoEntry>;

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
      </div>
    </section>
  );
};
