import React from 'react';
export const ToolUnavailable: React.FC<{ name: string }> = ({ name }) => (
  <div className="py-10 pb-28 bg-[#F8FAFC]"><div className="mx-auto max-w-3xl px-4">
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
      <h1 className="text-2xl font-bold text-slate-900">{name} is temporarily unavailable</h1>
      <p className="mt-2 text-sm text-slate-600">This tool is paused right now. All other ToolsCresta tools are still free and working — please come back later.</p>
      <a className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white" href="/">See all free tools</a>
    </div></div></div>
);
