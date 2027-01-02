import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight, Calculator, Check, Copy, KeyRound, Plus, RefreshCw,
  ShieldCheck, Trash2, Type,
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { PHASE1_CONTENT } from '../data/phase1Content';
import { INSTALLED_TOOLS } from '../data/toolCatalog';
import { isToolFlagEnabled } from '../data/toolFlags';
import {
  GRADE_POINTS, UNIT_CATEGORIES, ageFromDob, averageStats, bmi, cgpa,
  clockDifference, convertUnit, dateDifference, discount, discountPercent,
  emi, evaluateScientific, formatDuration, formatNumber, fractionOperation,
  gpa, interest, parseDateInput, parseNumbers, percentage, timeToSeconds, tip,
  type PercentageMode,
} from '../utils/calculators';
import {
  countWords, formatMinutes, generatePassword, passwordStrength,
  type PasswordOptions,
} from '../utils/passwordWord';

type Navigate = (path: string) => void;

const CALCULATOR_IDS = [
  'percentage-calculator', 'gpa-calculator', 'cgpa-calculator', 'age-calculator',
  'bmi-calculator', 'emi-calculator', 'discount-calculator', 'tip-calculator',
  'date-difference-calculator', 'time-calculator', 'unit-converter',
  'scientific-calculator', 'fraction-calculator', 'average-calculator',
  'interest-calculator',
];

function track(action: string, tool: string) {
  const tag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
  // Tool name and action only — never the numbers, text or password entered.
  if (typeof tag === 'function') tag('event', 'tool_use', { tool, action });
}

const inputClass = 'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100';
const labelClass = 'mb-1 block text-sm font-semibold text-slate-700';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className={labelClass}>{label}</span>{children}</label>;
}
function Num({ label, value, onChange, step = 'any', min }: {
  label: string; value: string; onChange: (value: string) => void; step?: string; min?: string;
}) {
  return (
    <Field label={label}>
      <input className={inputClass} type="number" inputMode="decimal" step={step} min={min}
        value={value} onChange={event => onChange(event.target.value)} />
    </Field>
  );
}
function Select({ label, value, onChange, children }: {
  label: string; value: string; onChange: (value: string) => void; children: React.ReactNode;
}) {
  return (
    <Field label={label}>
      <select className={inputClass} value={value} onChange={event => onChange(event.target.value)}>{children}</select>
    </Field>
  );
}
function ModeTabs<T extends string>({ value, onChange, options }: {
  value: T; onChange: (value: T) => void; options: { value: T; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Calculator mode">
      {options.map(option => (
        <button key={option.value} type="button" role="tab" aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${value === option.value ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
          {option.label}
        </button>
      ))}
    </div>
  );
}
function CopyButton({ text, tool, label = 'Copy result' }: { text: string; tool: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" disabled={!text}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setCopied(true); track('copy', tool); }
        catch { setCopied(false); }
        window.setTimeout(() => setCopied(false), 2000);
      }}
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? 'Copied' : label}
    </button>
  );
}
function Result({ tool, headline, detail, copyText, children }: {
  tool: string; headline: string; detail?: string; copyText?: string; children?: React.ReactNode;
}) {
  return (
    <div data-calc-result className="rounded-2xl border border-blue-100 bg-blue-50/70 p-5" aria-live="polite">
      <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Result</p>
      <p className="mt-1 break-words text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{headline}</p>
      {detail && <p className="mt-2 text-sm leading-relaxed text-slate-700">{detail}</p>}
      {children}
      <div className="mt-4"><CopyButton text={copyText ?? headline} tool={tool} /></div>
    </div>
  );
}
function Problem({ children }: { children: React.ReactNode }) {
  return (
    <div data-calc-result className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-medium text-amber-900" aria-live="polite">
      {children}
    </div>
  );
}
const num = (value: string) => (value.trim() === '' ? NaN : Number(value));

function Shell({ id, navigate, children }: { id: string; navigate: Navigate; children: React.ReactNode }) {
  const content = PHASE1_CONTENT[id];
  const heading = content.title.split(' | ')[0];
  const related = content.related
    .map(path => INSTALLED_TOOLS.find(tool => tool.path === path.replace(/\/$/, '')))
    .filter((tool): tool is (typeof INSTALLED_TOOLS)[number] => Boolean(tool))
    .filter(tool => isToolFlagEnabled(tool.path));
  return (
    <>
      <SEOHead title={content.title} description={content.meta} canonicalPath={`/${id}`}
        jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: `ToolsCresta ${heading}`, applicationCategory: id === 'password-generator' ? 'SecurityApplication' : 'UtilityApplication', operatingSystem: 'Any (web browser)', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }} />
      <div className="bg-[#F8FAFC] py-10 pb-28">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-5 text-sm text-slate-500">
            <button type="button" className="min-h-11 font-medium text-blue-700 hover:underline" onClick={() => navigate('/')}>Home</button>
            {id !== 'calculators' && CALCULATOR_IDS.includes(id) && (
              <>{' / '}<button type="button" className="min-h-11 font-medium text-blue-700 hover:underline" onClick={() => navigate('/calculators')}>Calculators</button></>
            )}
            {' / '}<span aria-current="page">{content.name}</span>
          </nav>
          <div className="mx-auto mb-10 max-w-3xl text-center">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              {id === 'password-generator' ? <KeyRound className="h-3.5 w-3.5" />
                : id === 'word-counter' ? <Type className="h-3.5 w-3.5" />
                  : <Calculator className="h-3.5 w-3.5" />}
              <span>Free • No sign-up • Runs in your browser</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{heading}</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">{content.intro}</p>
          </div>
          <div className="space-y-6 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-8">
            {children}
            {CALCULATOR_IDS.includes(id) && (
              <button type="button"
                onClick={() => { track('calculate', id); document.querySelector('[data-calc-result]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}
                className="min-h-11 rounded-xl bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
                Calculate
              </button>
            )}
            <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{id === 'password-generator'
                ? 'Passwords are generated on this device and are never sent or stored.'
                : id === 'word-counter'
                  ? 'Your text is counted on this device and is never sent or stored.'
                  : 'Numbers you type are calculated on this device and are never sent or stored.'}</span>
            </p>
          </div>
          <section aria-labelledby="formula-heading" className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
            <h2 id="formula-heading" className="text-xl font-bold tracking-tight text-slate-900">Formula and worked example</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700"><strong>Formula:</strong> {content.formula}</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-700"><strong>Worked example:</strong> {content.example}</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-700"><strong>Honest limit:</strong> {content.limit}</p>
          </section>
          {related.length > 0 && (
            <nav aria-label="Related tools" className="mt-8">
              <h2 className="text-xl font-bold tracking-tight text-slate-900">Related free tools</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {related.map(tool => (
                  <button key={tool.id} type="button" onClick={() => navigate(tool.path)}
                    className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
                    {tool.title}
                  </button>
                ))}
              </div>
            </nav>
          )}
          <div className="mt-8"><AdSlot slotId={`${id}-page-bottom`} format="horizontal" /></div>
        </div>
      </div>
    </>
  );
}

export const ToolUnavailableView: React.FC<{ navigate: Navigate }> = ({ navigate }) => (
  <div className="bg-[#F8FAFC] py-16 pb-28">
    <div className="mx-auto max-w-2xl px-4 text-center">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Temporarily unavailable</h1>
      <p className="mt-3 text-slate-600">This tool is switched off for now. All other ToolsCresta tools are still free and working.</p>
      <button type="button" onClick={() => navigate('/')}
        className="mt-6 min-h-11 rounded-xl bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
        Browse free tools
      </button>
    </div>
  </div>
);

export const CalculatorsHubView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [query, setQuery] = useState('');
  const cards = CALCULATOR_IDS
    .filter(id => isToolFlagEnabled(`/${id}`))
    .map(id => PHASE1_CONTENT[id])
    .filter(tool => `${tool.name} ${tool.quick}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Shell id="calculators" navigate={navigate}>
      <Field label="Search calculators">
        <input className={inputClass} type="search" value={query} placeholder="Try GPA, BMI, EMI…"
          onChange={event => setQuery(event.target.value)} />
      </Field>
      {cards.length === 0
        ? <Problem>No calculator matches “{query.trim()}”. Clear the search to see all 15 calculators.</Problem>
        : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map(tool => (
              <button key={tool.id} type="button" onClick={() => navigate(`/${tool.id}`)}
                className="min-h-11 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
                <span className="flex items-center gap-2 font-bold text-slate-900">
                  <Calculator className="h-5 w-5 shrink-0 text-blue-600" />{tool.name}
                </span>
                <span className="mt-2 block text-sm leading-relaxed text-slate-600">{tool.quick}</span>
              </button>
            ))}
          </div>
        )}
      <div className="flex flex-wrap gap-2">
        {isToolFlagEnabled('/password-generator') && (
          <button type="button" onClick={() => navigate('/password-generator')}
            className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700">Password Generator</button>
        )}
        {isToolFlagEnabled('/word-counter') && (
          <button type="button" onClick={() => navigate('/word-counter')}
            className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700">Word Counter</button>
        )}
      </div>
    </Shell>
  );
};

export const PercentageCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [mode, setMode] = useState<PercentageMode>('what-percent');
  const [a, setA] = useState('680');
  const [b, setB] = useState('850');
  const result = percentage(mode, num(a), num(b));
  const labels = mode === 'percent-of'
    ? ['Percent (%)', 'Of number']
    : mode === 'what-percent' ? ['Part (e.g. obtained marks)', 'Whole (e.g. total marks)']
      : ['Old value', 'New value'];
  const meaning = result === null ? '' : mode === 'percent-of'
    ? `${formatNumber(num(a))}% of ${formatNumber(num(b))} = ${formatNumber(result)}`
    : mode === 'what-percent'
      ? `${formatNumber(num(a))} out of ${formatNumber(num(b))} = ${formatNumber(result)}%${result >= 0 && result <= 100 ? ` (rough grade band: ${result >= 90 ? 'A' : result >= 80 ? 'B' : result >= 70 ? 'C' : result >= 60 ? 'D' : 'below D'} — bands vary by institution)` : ''}`
      : `${formatNumber(num(a))} to ${formatNumber(num(b))} is a ${formatNumber(Math.abs(result))}% ${result < 0 ? 'decrease' : 'increase'}`;
  return (
    <Shell id="percentage-calculator" navigate={navigate}>
      <ModeTabs value={mode} onChange={value => { setMode(value); track('mode', 'percentage-calculator'); }}
        options={[{ value: 'percent-of', label: 'X% of Y' }, { value: 'what-percent', label: 'X is what % of Y' }, { value: 'change', label: 'Percentage change' }]} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Num label={labels[0]} value={a} onChange={setA} />
        <Num label={labels[1]} value={b} onChange={setB} />
      </div>
      {result === null
        ? <Problem>Enter both numbers. The whole (or old value) cannot be zero.</Problem>
        : <Result tool="percentage-calculator" headline={`${formatNumber(result)}${mode === 'percent-of' ? '' : '%'}`} detail={meaning} copyText={meaning} />}
    </Shell>
  );
};

interface GpaUiRow { name: string; credits: string; grade: string; points: string }
export const GpaCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [scale, setScale] = useState('4');
  const [rows, setRows] = useState<GpaUiRow[]>([
    { name: 'Math', credits: '3', grade: 'A', points: '4.0' },
    { name: 'English', credits: '3', grade: 'B+', points: '3.3' },
    { name: 'Physics', credits: '4', grade: 'B', points: '3.0' },
  ]);
  const update = (index: number, patch: Partial<GpaUiRow>) =>
    setRows(current => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const changeScale = (value: string) => {
    setScale(value);
    const factor = Number(value) / 4;
    setRows(current => current.map(row => ({ ...row, points: String(Math.round(GRADE_POINTS[row.grade] * factor * 100) / 100) })));
  };
  const result = gpa(rows.map(row => ({ credits: num(row.credits), points: num(row.points) })));
  return (
    <Shell id="gpa-calculator" navigate={navigate}>
      <div className="max-w-xs">
        <Select label="Grade scale" value={scale} onChange={changeScale}>
          <option value="4">4.0 scale</option><option value="5">5.0 scale</option><option value="10">10 scale</option>
        </Select>
      </div>
      <div className="space-y-3">
        {rows.map((row, index) => (
          <div key={index} className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_110px_110px_110px_44px]">
            <Field label={`Subject ${index + 1} (optional)`}>
              <input className={inputClass} value={row.name} onChange={event => update(index, { name: event.target.value })} />
            </Field>
            <Num label="Credit hours" value={row.credits} min="0" onChange={value => update(index, { credits: value })} />
            <Select label="Grade" value={row.grade} onChange={grade => update(index, {
              grade, points: String(Math.round(GRADE_POINTS[grade] * (Number(scale) / 4) * 100) / 100),
            })}>
              {Object.keys(GRADE_POINTS).map(grade => <option key={grade} value={grade}>{grade}</option>)}
            </Select>
            <Num label="Grade points" value={row.points} min="0" onChange={value => update(index, { points: value })} />
            <button type="button" aria-label={`Remove subject ${index + 1}`} disabled={rows.length === 1}
              onClick={() => setRows(current => current.filter((_, i) => i !== index))}
              className="mt-6 flex min-h-11 items-center justify-center rounded-xl border border-slate-300 text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-40">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setRows(current => [...current, { name: '', credits: '3', grade: 'B', points: String(3 * Number(scale) / 4) }])}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">
        <Plus className="h-4 w-4" /> Add subject
      </button>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[420px] text-left text-sm">
          <caption className="px-3 py-2 text-left font-bold text-slate-900">Grade points on the 4.0 scale</caption>
          <tbody>{Object.entries(GRADE_POINTS).map(([grade, points]) => (
            <tr key={grade} className="border-t border-slate-100"><th scope="row" className="px-3 py-2">{grade}</th><td className="px-3 py-2">{points.toFixed(1)}</td></tr>
          ))}</tbody>
        </table>
      </div>
      {result === null
        ? <Problem>Every subject needs credit hours above zero and grade points of zero or more.</Problem>
        : <Result tool="gpa-calculator" headline={result.gpa.toFixed(2)}
            detail={`Semester GPA from ${formatNumber(result.qualityPoints)} quality points over ${formatNumber(result.credits)} credit hours.`}
            copyText={`GPA: ${result.gpa.toFixed(2)} (${formatNumber(result.credits)} credit hours)`} />}
    </Shell>
  );
};

export const CgpaCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [weighted, setWeighted] = useState<'weighted' | 'simple'>('weighted');
  const [rows, setRows] = useState([
    { gpa: '3.20', credits: '15' }, { gpa: '3.50', credits: '18' }, { gpa: '3.39', credits: '16' },
  ]);
  const result = cgpa(rows.map(row => ({ gpa: num(row.gpa), credits: num(row.credits) })), weighted === 'weighted');
  const estimate = result && result.cgpa <= 4 ? (result.cgpa / 4) * 100 : null;
  return (
    <Shell id="cgpa-calculator" navigate={navigate}>
      <ModeTabs value={weighted} onChange={setWeighted}
        options={[{ value: 'weighted', label: 'Weighted by credit hours (accurate)' }, { value: 'simple', label: 'Simple average' }]} />
      {weighted === 'simple' && <Problem>Simple average treats every semester equally. If you know credit hours, the weighted method is more accurate.</Problem>}
      <div className="space-y-3">
        {rows.map((row, index) => (
          <div key={index} className="grid grid-cols-[1fr_1fr_44px] gap-3">
            <Num label={`Semester ${index + 1} GPA`} value={row.gpa} min="0"
              onChange={value => setRows(current => current.map((item, i) => (i === index ? { ...item, gpa: value } : item)))} />
            <Num label="Credit hours" value={row.credits} min="0"
              onChange={value => setRows(current => current.map((item, i) => (i === index ? { ...item, credits: value } : item)))} />
            <button type="button" aria-label={`Remove semester ${index + 1}`} disabled={rows.length === 1}
              onClick={() => setRows(current => current.filter((_, i) => i !== index))}
              className="mt-6 flex min-h-11 items-center justify-center rounded-xl border border-slate-300 text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-40">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setRows(current => [...current, { gpa: '', credits: '' }])}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">
        <Plus className="h-4 w-4" /> Add semester
      </button>
      {result === null
        ? <Problem>Enter a GPA for every semester{weighted === 'weighted' ? ' and credit hours above zero' : ''}.</Problem>
        : <Result tool="cgpa-calculator" headline={result.cgpa.toFixed(2)}
            detail={`${weighted === 'weighted' ? `Weighted over ${formatNumber(result.credits)} credit hours.` : 'Simple average of semester GPAs.'}${estimate !== null ? ` Rough percentage estimate: ${formatNumber(estimate, 1)}% — every university converts differently, so treat this as an estimate only.` : ''}`}
            copyText={`CGPA: ${result.cgpa.toFixed(2)}`} />}
    </Shell>
  );
};

const todayInput = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
const prettyDate = (parts: { year: number; month: number; day: number }) =>
  new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const AgeCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [dob, setDob] = useState('');
  const [on, setOn] = useState(todayInput());
  const dobParts = parseDateInput(dob);
  const onParts = parseDateInput(on);
  const result = dobParts && onParts ? ageFromDob(dobParts, onParts) : null;
  return (
    <Shell id="age-calculator" navigate={navigate}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date of birth"><input className={inputClass} type="date" value={dob} onChange={event => setDob(event.target.value)} /></Field>
        <Field label="Age on date"><input className={inputClass} type="date" value={on} onChange={event => setOn(event.target.value)} /></Field>
      </div>
      {!dob
        ? <Problem>Pick a date of birth to see the exact age. Try the worked example: 15 March 2005, checked on 2 January 2027, is 21 years, 9 months and 18 days.</Problem>
        : result === null
          ? <Problem>The date of birth must be on or before the “age on” date.</Problem>
          : <Result tool="age-calculator"
              headline={`${result.years} years, ${result.months} months, ${result.days} days`}
              detail={`Born on a ${result.weekday}. Total ${formatNumber(result.totalDays, 0)} days (${formatNumber(result.totalWeeks, 0)} full weeks). Next birthday: ${prettyDate(result.nextBirthday)} — ${formatNumber(result.daysToBirthday, 0)} days to go.`}
              copyText={`Age: ${result.years} years, ${result.months} months, ${result.days} days`} />}
    </Shell>
  );
};

export const BmiCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [units, setUnits] = useState<'metric' | 'imperial'>('metric');
  const [weight, setWeight] = useState('70');
  const [heightCm, setHeightCm] = useState('175');
  const [feet, setFeet] = useState('5');
  const [inches, setInches] = useState('9');
  const weightKg = units === 'metric' ? num(weight) : num(weight) * 0.45359237;
  const heightM = units === 'metric' ? num(heightCm) / 100 : (num(feet) * 12 + num(inches)) * 0.0254;
  const result = bmi(weightKg, heightM);
  const range = result
    ? units === 'metric'
      ? `${formatNumber(result.healthyMinKg, 1)}–${formatNumber(result.healthyMaxKg, 1)} kg`
      : `${formatNumber(result.healthyMinKg / 0.45359237, 1)}–${formatNumber(result.healthyMaxKg / 0.45359237, 1)} lb`
    : '';
  return (
    <Shell id="bmi-calculator" navigate={navigate}>
      <ModeTabs value={units} onChange={setUnits}
        options={[{ value: 'metric', label: 'Metric (kg, cm)' }, { value: 'imperial', label: 'Imperial (lb, ft/in)' }]} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Num label={units === 'metric' ? 'Weight (kg)' : 'Weight (lb)'} value={weight} min="0" onChange={setWeight} />
        {units === 'metric'
          ? <Num label="Height (cm)" value={heightCm} min="0" onChange={setHeightCm} />
          : <><Num label="Height (feet)" value={feet} min="0" onChange={setFeet} />
              <Num label="Height (inches)" value={inches} min="0" onChange={setInches} /></>}
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[360px] text-left text-sm">
          <caption className="px-3 py-2 text-left font-bold text-slate-900">BMI categories (adults)</caption>
          <tbody>
            {[['Below 18.5', 'Underweight'], ['18.5 – 24.9', 'Normal'], ['25 – 29.9', 'Overweight'], ['30 and above', 'Obese']]
              .map(([rangeText, category]) => (
                <tr key={category} className={`border-t border-slate-100 ${result?.category === category ? 'bg-blue-50 font-semibold' : ''}`}>
                  <th scope="row" className="px-3 py-2">{rangeText}</th><td className="px-3 py-2">{category}</td>
                </tr>))}
          </tbody>
        </table>
      </div>
      {result === null
        ? <Problem>Enter a weight and height above zero.</Problem>
        : <Result tool="bmi-calculator" headline={`${formatNumber(result.bmi, 1)} — ${result.category}`}
            detail={`Healthy weight range for this height: ${range}. General information only, not medical advice.`}
            copyText={`BMI: ${formatNumber(result.bmi, 1)} (${result.category})`} />}
    </Shell>
  );
};

export const EmiCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [amount, setAmount] = useState('1000000');
  const [rate, setRate] = useState('12');
  const [term, setTerm] = useState('5');
  const [termUnit, setTermUnit] = useState<'years' | 'months'>('years');
  const months = termUnit === 'years' ? Math.round(num(term) * 12) : Math.round(num(term));
  const result = emi(num(amount), num(rate), months);
  return (
    <Shell id="emi-calculator" navigate={navigate}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Num label="Loan amount" value={amount} min="0" onChange={setAmount} />
        <Num label="Annual interest rate (%)" value={rate} min="0" onChange={setRate} />
        <Num label="Term" value={term} min="0" onChange={setTerm} />
        <Select label="Term unit" value={termUnit} onChange={value => setTermUnit(value as 'years' | 'months')}>
          <option value="years">Years</option><option value="months">Months</option>
        </Select>
      </div>
      {result === null
        ? <Problem>Enter a loan amount above zero, a rate of zero or more, and a term of at least one month.</Problem>
        : <Result tool="emi-calculator" headline={`${formatNumber(result.payment)} / month`}
            detail={`Total repayment ${formatNumber(result.total)} over ${formatNumber(months, 0)} months, including ${formatNumber(result.totalInterest)} interest. Estimate only — bank fees and terms can differ.`}
            copyText={`EMI: ${formatNumber(result.payment)} per month; total interest ${formatNumber(result.totalInterest)}`}>
            <div className="mt-4 overflow-x-auto rounded-xl border border-blue-100 bg-white">
              <table className="w-full min-w-[480px] text-left text-sm">
                <caption className="px-3 py-2 text-left font-bold text-slate-900">Year-by-year repayment</caption>
                <thead><tr className="border-t border-slate-100 text-slate-500">
                  <th scope="col" className="px-3 py-2">Year</th><th scope="col" className="px-3 py-2">Principal</th>
                  <th scope="col" className="px-3 py-2">Interest</th><th scope="col" className="px-3 py-2">Balance left</th>
                </tr></thead>
                <tbody>{result.schedule.map(row => (
                  <tr key={row.year} className="border-t border-slate-100">
                    <th scope="row" className="px-3 py-2">{row.year}</th>
                    <td className="px-3 py-2">{formatNumber(row.principal)}</td>
                    <td className="px-3 py-2">{formatNumber(row.interest)}</td>
                    <td className="px-3 py-2">{formatNumber(row.balance)}</td>
                  </tr>))}</tbody>
              </table>
            </div>
          </Result>}
    </Shell>
  );
};

export const DiscountCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [mode, setMode] = useState<'final' | 'percent'>('final');
  const [original, setOriginal] = useState('5000');
  const [second, setSecond] = useState('30');
  const forward = mode === 'final' ? discount(num(original), num(second)) : null;
  const reverse = mode === 'percent' ? discountPercent(num(original), num(second)) : null;
  return (
    <Shell id="discount-calculator" navigate={navigate}>
      <ModeTabs value={mode} onChange={value => { setMode(value); setSecond(value === 'final' ? '30' : '3500'); }}
        options={[{ value: 'final', label: 'Find final price' }, { value: 'percent', label: 'Find discount %' }]} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Num label="Original price" value={original} min="0" onChange={setOriginal} />
        <Num label={mode === 'final' ? 'Discount (%)' : 'Final price'} value={second} min="0" onChange={setSecond} />
      </div>
      {mode === 'final'
        ? forward === null
          ? <Problem>Enter a price of zero or more and a discount between 0% and 100%.</Problem>
          : <Result tool="discount-calculator" headline={`Final price: ${formatNumber(forward.final)}`}
              detail={`You save ${formatNumber(forward.saved)} on ${formatNumber(num(original))}.`}
              copyText={`Final price ${formatNumber(forward.final)} (saved ${formatNumber(forward.saved)})`} />
        : reverse === null
          ? <Problem>Final price must be between zero and the original price.</Problem>
          : <Result tool="discount-calculator" headline={`${formatNumber(reverse.percent)}% off`}
              detail={`You save ${formatNumber(reverse.saved)}: ${formatNumber(num(original))} down to ${formatNumber(num(second))}.`}
              copyText={`${formatNumber(reverse.percent)}% off (saved ${formatNumber(reverse.saved)})`} />}
    </Shell>
  );
};

export const TipCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [bill, setBill] = useState('4000');
  const [percent, setPercent] = useState('10');
  const [people, setPeople] = useState('4');
  const result = tip(num(bill), num(percent), num(people));
  return (
    <Shell id="tip-calculator" navigate={navigate}>
      <div className="flex flex-wrap gap-2" aria-label="Quick tip percent">
        {[10, 15, 20].map(value => (
          <button key={value} type="button" onClick={() => setPercent(String(value))}
            className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${percent === String(value) ? 'bg-blue-600 text-white' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
            {value}%
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Num label="Bill amount" value={bill} min="0" onChange={setBill} />
        <Num label="Tip (%)" value={percent} min="0" onChange={setPercent} />
        <Num label="Number of people" value={people} min="1" step="1" onChange={setPeople} />
      </div>
      {result === null
        ? <Problem>Enter a bill and tip of zero or more, split between at least one person.</Problem>
        : <Result tool="tip-calculator" headline={`${formatNumber(result.perPerson)} per person`}
            detail={`Tip ${formatNumber(result.tipAmount)}; total bill ${formatNumber(result.total)} split between ${formatNumber(num(people), 0)} people.`}
            copyText={`${formatNumber(result.perPerson)} per person (total ${formatNumber(result.total)})`} />}
    </Shell>
  );
};

export const DateDifferenceCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [start, setStart] = useState('2027-01-01');
  const [end, setEnd] = useState('2027-03-15');
  const startParts = parseDateInput(start);
  const endParts = parseDateInput(end);
  const result = startParts && endParts ? dateDifference(startParts, endParts) : null;
  return (
    <Shell id="date-difference-calculator" navigate={navigate}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date"><input className={inputClass} type="date" value={start} onChange={event => setStart(event.target.value)} /></Field>
        <Field label="End date"><input className={inputClass} type="date" value={end} onChange={event => setEnd(event.target.value)} /></Field>
      </div>
      {result === null
        ? <Problem>Pick both dates.</Problem>
        : <Result tool="date-difference-calculator" headline={`${formatNumber(result.totalDays, 0)} days`}
            detail={`${result.weeks} weeks and ${result.remainingDays} days; or ${result.years} years, ${result.months} months and ${result.days} days. Working days (Mon–Fri, including both dates): ${formatNumber(result.workingDays, 0)}.${result.signedDays < 0 ? ' Note: the end date is before the start date.' : ''}`}
            copyText={`${formatNumber(result.totalDays, 0)} days (${result.weeks} weeks, ${result.remainingDays} days); ${formatNumber(result.workingDays, 0)} working days`} />}
    </Shell>
  );
};

export const TimeCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [mode, setMode] = useState<'durations' | 'clock'>('durations');
  const [operation, setOperation] = useState<'add' | 'subtract'>('add');
  const [first, setFirst] = useState(['2', '45', '0']);
  const [second, setSecond] = useState(['1', '30', '0']);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:30');
  const duration = (parts: string[]) => timeToSeconds(num(parts[0]), num(parts[1]), num(parts[2]));
  const firstSeconds = duration(first);
  const secondSeconds = duration(second);
  const total = firstSeconds === null || secondSeconds === null ? null
    : operation === 'add' ? firstSeconds + secondSeconds : firstSeconds - secondSeconds;
  const clockSeconds = (value: string) => {
    const [hours, minutes] = value.split(':').map(Number);
    return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 3600 + minutes * 60 : null;
  };
  const startSeconds = clockSeconds(startTime);
  const endSeconds = clockSeconds(endTime);
  const clock = startSeconds === null || endSeconds === null ? null : clockDifference(startSeconds, endSeconds);
  const durationFields = (label: string, parts: string[], setParts: (parts: string[]) => void) => (
    <fieldset className="rounded-xl border border-slate-200 p-3">
      <legend className="px-1 text-sm font-bold text-slate-900">{label}</legend>
      <div className="grid grid-cols-3 gap-3">
        {['Hours', 'Minutes', 'Seconds'].map((unit, index) => (
          <Num key={unit} label={unit} value={parts[index]} min="0"
            onChange={value => setParts(parts.map((part, i) => (i === index ? value : part)))} />
        ))}
      </div>
    </fieldset>
  );
  return (
    <Shell id="time-calculator" navigate={navigate}>
      <ModeTabs value={mode} onChange={setMode}
        options={[{ value: 'durations', label: 'Add / subtract time' }, { value: 'clock', label: 'Start to end time' }]} />
      {mode === 'durations' ? (
        <>
          <ModeTabs value={operation} onChange={setOperation}
            options={[{ value: 'add', label: 'Add (+)' }, { value: 'subtract', label: 'Subtract (−)' }]} />
          <div className="grid gap-4 lg:grid-cols-2">
            {durationFields('First duration', first, setFirst)}
            {durationFields('Second duration', second, setSecond)}
          </div>
          {total === null
            ? <Problem>Hours, minutes and seconds must be zero or more.</Problem>
            : <Result tool="time-calculator" headline={formatDuration(total)}
                detail={`Total ${formatNumber(total / 60)} minutes (${formatNumber(total, 0)} seconds).`}
                copyText={formatDuration(total)} />}
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start time"><input className={inputClass} type="time" value={startTime} onChange={event => setStartTime(event.target.value)} /></Field>
            <Field label="End time"><input className={inputClass} type="time" value={endTime} onChange={event => setEndTime(event.target.value)} /></Field>
          </div>
          {clock === null
            ? <Problem>Pick both clock times.</Problem>
            : <Result tool="time-calculator" headline={formatDuration(clock.seconds)}
                detail={`${formatNumber(clock.seconds / 60, 0)} minutes in total.${clock.nextDay ? ' The end time is treated as the next day (overnight).' : ''}`}
                copyText={formatDuration(clock.seconds)} />}
        </>
      )}
    </Shell>
  );
};

export const UnitConverterView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [category, setCategory] = useState('length');
  const [value, setValue] = useState('5');
  const [from, setFrom] = useState('ft');
  const [to, setTo] = useState('cm');
  const group = UNIT_CATEGORIES[category];
  const result = convertUnit(category, num(value), from, to);
  const fromUnit = group.units.find(unit => unit.id === from);
  const toUnit = group.units.find(unit => unit.id === to);
  const factorText = category === 'temperature'
    ? 'Temperature uses a formula, for example °F = °C × 9 ÷ 5 + 32.'
    : fromUnit?.factor && toUnit?.factor
      ? `1 ${fromUnit.label} = ${formatNumber(fromUnit.factor / toUnit.factor, 8)} ${toUnit.label}.`
      : '';
  const changeCategory = (next: string) => {
    setCategory(next);
    const units = UNIT_CATEGORIES[next].units;
    setFrom(units[0].id);
    setTo(units[1]?.id ?? units[0].id);
    setValue(next === 'temperature' ? '37' : '1');
    if (next === 'temperature') { setFrom('c'); setTo('f'); }
    if (next === 'length') { setFrom('ft'); setTo('cm'); setValue('5'); }
  };
  return (
    <Shell id="unit-converter" navigate={navigate}>
      <div className="flex flex-wrap gap-2" aria-label="Unit category">
        {Object.entries(UNIT_CATEGORIES).map(([id, item]) => (
          <button key={id} type="button" onClick={() => changeCategory(id)} aria-pressed={category === id}
            className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${category === id ? 'bg-blue-600 text-white' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto_1fr]">
        <Num label="Value" value={value} onChange={setValue} />
        <Select label="From" value={from} onChange={setFrom}>
          {group.units.map(unit => <option key={unit.id} value={unit.id}>{unit.label}</option>)}
        </Select>
        <button type="button" aria-label="Swap units"
          onClick={() => { setFrom(to); setTo(from); if (result !== null) setValue(String(Math.round(result * 1e8) / 1e8)); }}
          className="flex min-h-11 items-center justify-center rounded-xl border border-blue-300 px-3 text-blue-700 hover:bg-blue-50">
          <ArrowLeftRight className="h-5 w-5" />
        </button>
        <Select label="To" value={to} onChange={setTo}>
          {group.units.map(unit => <option key={unit.id} value={unit.id}>{unit.label}</option>)}
        </Select>
      </div>
      {result === null
        ? <Problem>Enter a valid value. Temperatures below absolute zero (−273.15 °C) do not exist.</Problem>
        : <Result tool="unit-converter"
            headline={`${formatNumber(num(value), 8)} ${fromUnit?.label.split(' (')[0]} = ${formatNumber(result, 8)} ${toUnit?.label.split(' (')[0]}`}
            detail={factorText}
            copyText={`${formatNumber(num(value), 8)} ${from} = ${formatNumber(result, 8)} ${to}`} />}
    </Shell>
  );
};

export const ScientificCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [expression, setExpression] = useState('sin(30)');
  const [angleMode, setAngleMode] = useState<'deg' | 'rad'>('deg');
  const [history, setHistory] = useState<{ expression: string; result: string }[]>([]);
  const evaluated = useMemo(() => {
    if (!expression.trim()) return { value: null as number | null, error: 'Type an expression or tap the buttons.' };
    try { return { value: evaluateScientific(expression, angleMode), error: '' }; }
    catch (error) { return { value: null, error: error instanceof Error ? error.message : 'Check the expression.' }; }
  }, [expression, angleMode]);
  const insert = (text: string) => setExpression(current => current + text);
  const calculate = () => {
    if (evaluated.value === null) return;
    track('calculate', 'scientific-calculator');
    setHistory(current => [{ expression, result: formatNumber(evaluated.value!, 10) }, ...current].slice(0, 8));
  };
  const buttons = ['7', '8', '9', '÷', '(', ')', '4', '5', '6', '×', '^', 'sqrt(',
    '1', '2', '3', '−', 'pi', 'e', '0', '.', '%', '+', '!', 'log(',
    'sin(', 'cos(', 'tan(', 'ln(', 'asin(', 'acos('];
  return (
    <Shell id="scientific-calculator" navigate={navigate}>
      <ModeTabs value={angleMode} onChange={setAngleMode}
        options={[{ value: 'deg', label: 'Degrees (DEG)' }, { value: 'rad', label: 'Radians (RAD)' }]} />
      <Field label="Expression">
        <input className={`${inputClass} font-mono text-lg`} value={expression}
          onChange={event => setExpression(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') calculate(); }}
          placeholder="sin(30), sqrt(144), 2^10…" autoComplete="off" />
      </Field>
      <div className="grid grid-cols-6 gap-2">
        {buttons.map(button => (
          <button key={button} type="button" onClick={() => insert(button === '÷' ? '/' : button === '×' ? '*' : button === '−' ? '-' : button)}
            className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-1 py-2 text-sm font-semibold text-slate-800 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
            {button}
          </button>
        ))}
        <button type="button" onClick={() => setExpression('')}
          className="min-h-11 rounded-xl border border-red-200 bg-red-50 px-1 py-2 text-sm font-bold text-red-700">C</button>
        <button type="button" onClick={() => setExpression(current => current.slice(0, -1))}
          className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-1 py-2 text-sm font-semibold text-slate-800">⌫</button>
        <button type="button" onClick={calculate}
          className="col-span-4 min-h-11 rounded-xl bg-blue-600 px-4 py-2 font-bold text-white hover:bg-blue-700">= Calculate</button>
      </div>
      {evaluated.value === null
        ? <Problem>{evaluated.error}</Problem>
        : <Result tool="scientific-calculator" headline={formatNumber(evaluated.value, 10)}
            detail={`${expression} in ${angleMode === 'deg' ? 'degree' : 'radian'} mode.`}
            copyText={formatNumber(evaluated.value, 10)} />}
      {history.length > 0 && (
        <div>
          <h2 className="font-bold text-slate-900">History</h2>
          <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {history.map((item, index) => (
              <li key={`${item.expression}-${index}`}>
                <button type="button" onClick={() => setExpression(item.expression)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50">
                  <span className="break-all font-mono text-slate-600">{item.expression}</span>
                  <strong className="shrink-0 text-slate-900">= {item.result}</strong>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Shell>
  );
};

export const FractionCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [first, setFirst] = useState({ whole: '0', numerator: '1', denominator: '2' });
  const [second, setSecond] = useState({ whole: '0', numerator: '1', denominator: '3' });
  const [operation, setOperation] = useState<'+' | '-' | '×' | '÷'>('+');
  const toFraction = (parts: typeof first) => {
    const whole = num(parts.whole) || 0;
    const numerator = num(parts.numerator);
    const denominator = num(parts.denominator);
    const sign = whole < 0 || numerator < 0 ? -1 : 1;
    return { numerator: sign * (Math.abs(whole) * Math.abs(denominator) + Math.abs(numerator)), denominator };
  };
  const left = toFraction(first);
  const right = toFraction(second);
  const result = fractionOperation(left, right, operation);
  const fields = (label: string, parts: typeof first, setParts: (parts: typeof first) => void) => (
    <fieldset className="rounded-xl border border-slate-200 p-3">
      <legend className="px-1 text-sm font-bold text-slate-900">{label}</legend>
      <div className="grid grid-cols-3 gap-3">
        <Num label="Whole (mixed)" value={parts.whole} step="1" onChange={value => setParts({ ...parts, whole: value })} />
        <Num label="Numerator" value={parts.numerator} step="1" onChange={value => setParts({ ...parts, numerator: value })} />
        <Num label="Denominator" value={parts.denominator} step="1" onChange={value => setParts({ ...parts, denominator: value })} />
      </div>
    </fieldset>
  );
  const stepText = result
    ? operation === '+' || operation === '-'
      ? `Common denominator ${left.denominator * right.denominator}: ${left.numerator * right.denominator}/${left.denominator * right.denominator} ${operation} ${right.numerator * left.denominator}/${left.denominator * right.denominator}, then simplify by the GCD.`
      : operation === '×'
        ? `Multiply straight across: ${left.numerator} × ${right.numerator} over ${left.denominator} × ${right.denominator}, then simplify by the GCD.`
        : `Flip the second fraction and multiply: ${left.numerator}/${left.denominator} × ${right.denominator}/${right.numerator}, then simplify by the GCD.`
    : '';
  return (
    <Shell id="fraction-calculator" navigate={navigate}>
      <div className="grid gap-4 lg:grid-cols-2">
        {fields('First fraction', first, setFirst)}
        {fields('Second fraction', second, setSecond)}
      </div>
      <ModeTabs value={operation} onChange={setOperation}
        options={[{ value: '+', label: 'Add (+)' }, { value: '-', label: 'Subtract (−)' }, { value: '×', label: 'Multiply (×)' }, { value: '÷', label: 'Divide (÷)' }]} />
      {result === null
        ? <Problem>Use whole numbers, and denominators cannot be zero. Dividing by a zero fraction is undefined.</Problem>
        : <Result tool="fraction-calculator" headline={`${result.numerator}/${result.denominator}`}
            detail={`Mixed number: ${result.mixed}. Decimal: ${formatNumber(result.decimal, 6)}. ${stepText}`}
            copyText={`${result.numerator}/${result.denominator} = ${formatNumber(result.decimal, 6)}`} />}
    </Shell>
  );
};

export const AverageCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [text, setText] = useState('10, 20, 30, 40');
  const values = useMemo(() => parseNumbers(text), [text]);
  const result = averageStats(values);
  return (
    <Shell id="average-calculator" navigate={navigate}>
      <Field label="Numbers (comma, space or new line separated)">
        <textarea className={`${inputClass} min-h-32`} value={text} inputMode="decimal"
          onChange={event => setText(event.target.value)} placeholder="10, 20, 30, 40" />
      </Field>
      {result === null
        ? <Problem>Enter at least one number.</Problem>
        : <Result tool="average-calculator" headline={`Average: ${formatNumber(result.mean, 6)}`}
            detail={`Median ${formatNumber(result.median, 6)}; mode ${result.modes.length ? result.modes.map(value => formatNumber(value, 6)).join(', ') : 'none (no number repeats)'}; sum ${formatNumber(result.sum, 6)}; count ${result.count}; smallest ${formatNumber(result.min, 6)}; largest ${formatNumber(result.max, 6)}.`}
            copyText={`Mean ${formatNumber(result.mean, 6)}, median ${formatNumber(result.median, 6)}, sum ${formatNumber(result.sum, 6)}, count ${result.count}`} />}
    </Shell>
  );
};

export const InterestCalculatorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [mode, setMode] = useState<'simple' | 'compound'>('compound');
  const [principal, setPrincipal] = useState('100000');
  const [rate, setRate] = useState('10');
  const [years, setYears] = useState('2');
  const [frequency, setFrequency] = useState('1');
  const result = interest(num(principal), num(rate), num(years), num(frequency), mode === 'compound');
  return (
    <Shell id="interest-calculator" navigate={navigate}>
      <ModeTabs value={mode} onChange={setMode}
        options={[{ value: 'simple', label: 'Simple interest' }, { value: 'compound', label: 'Compound interest' }]} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Num label="Principal amount" value={principal} min="0" onChange={setPrincipal} />
        <Num label="Annual rate (%)" value={rate} min="0" onChange={setRate} />
        <Num label="Years" value={years} min="0" onChange={setYears} />
        {mode === 'compound' && (
          <Select label="Interest added" value={frequency} onChange={setFrequency}>
            <option value="1">Yearly</option><option value="2">Half-yearly</option>
            <option value="4">Quarterly</option><option value="12">Monthly</option><option value="365">Daily</option>
          </Select>
        )}
      </div>
      {result === null
        ? <Problem>Principal, rate and years must be zero or more.</Problem>
        : <Result tool="interest-calculator" headline={`Total: ${formatNumber(result.amount)}`}
            detail={`Interest earned: ${formatNumber(result.interest)} on ${formatNumber(num(principal))} at ${formatNumber(num(rate))}% for ${formatNumber(num(years))} years (${mode}). Estimate only — taxes and bank terms can differ.`}
            copyText={`Interest ${formatNumber(result.interest)}; total ${formatNumber(result.amount)}`}>
            {result.schedule.length > 0 && (
              <div className="mt-4 overflow-x-auto rounded-xl border border-blue-100 bg-white">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <caption className="px-3 py-2 text-left font-bold text-slate-900">Year-by-year growth</caption>
                  <thead><tr className="border-t border-slate-100 text-slate-500">
                    <th scope="col" className="px-3 py-2">Year</th><th scope="col" className="px-3 py-2">Interest so far</th><th scope="col" className="px-3 py-2">Amount</th>
                  </tr></thead>
                  <tbody>{result.schedule.map(row => (
                    <tr key={row.year} className="border-t border-slate-100">
                      <th scope="row" className="px-3 py-2">{row.year}</th>
                      <td className="px-3 py-2">{formatNumber(row.interest)}</td>
                      <td className="px-3 py-2">{formatNumber(row.amount)}</td>
                    </tr>))}</tbody>
                </table>
              </div>
            )}
          </Result>}
    </Shell>
  );
};

export const PasswordGeneratorView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [options, setOptions] = useState<PasswordOptions>({
    length: 16, uppercase: true, lowercase: true, numbers: true, symbols: true, excludeSimilar: false,
  });
  const [passwords, setPasswords] = useState<string[]>([]);
  const [error, setError] = useState('');
  const strength = passwordStrength(options);
  const regenerate = (next: PasswordOptions) => {
    try {
      setPasswords(Array.from({ length: 5 }, () => generatePassword(next)));
      setError('');
    } catch {
      setPasswords([]);
      setError('Choose at least one character type.');
    }
  };
  useEffect(() => { regenerate(options); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const update = (patch: Partial<PasswordOptions>) => {
    const next = { ...options, ...patch };
    setOptions(next);
    regenerate(next);
  };
  const toggle = (key: 'uppercase' | 'lowercase' | 'numbers' | 'symbols' | 'excludeSimilar', label: string) => (
    <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">
      <input type="checkbox" className="h-5 w-5 accent-blue-600" checked={options[key]}
        onChange={event => update({ [key]: event.target.checked })} />
      {label}
    </label>
  );
  return (
    <Shell id="password-generator" navigate={navigate}>
      <Field label={`Password length: ${options.length} characters (8–64)`}>
        <input type="range" min="8" max="64" step="1" value={options.length}
          className="min-h-11 w-full accent-blue-600"
          onChange={event => update({ length: Number(event.target.value) })} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {toggle('uppercase', 'Uppercase (A–Z)')}
        {toggle('lowercase', 'Lowercase (a–z)')}
        {toggle('numbers', 'Numbers (0–9)')}
        {toggle('symbols', 'Symbols (!@#…)')}
        {toggle('excludeSimilar', 'Exclude similar (0/O, 1/l)')}
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <strong className="text-slate-900">Strength: {strength.label}</strong>
          <span className="text-slate-600">About {strength.bits} bits of entropy (estimate, not a guarantee)</span>
        </div>
        <div className="mt-2 flex gap-1" aria-label={`Strength ${strength.score} of 5`}>
          {[1, 2, 3, 4, 5].map(step => (
            <span key={step} className={`h-2.5 flex-1 rounded-full ${step <= strength.score ? 'bg-emerald-500' : 'bg-slate-200'}`} />
          ))}
        </div>
      </div>
      <button type="button" onClick={() => { regenerate(options); track('generate', 'password-generator'); }}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
        <RefreshCw className="h-4 w-4" /> Generate 5 new passwords
      </button>
      {error
        ? <Problem>{error}</Problem>
        : (
          <ul className="space-y-3">
            {passwords.map((password, index) => (
              <li key={`${password}-${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
                <code className="min-w-0 break-all font-mono text-lg font-bold text-slate-900">{password}</code>
                <CopyButton text={password} tool="password-generator" label="Copy" />
              </li>
            ))}
          </ul>
        )}
      <Problem>Save the password in a password manager before leaving this page. It is not stored here, and refreshing removes it. Use a unique password for every account.</Problem>
    </Shell>
  );
};

export const WordCounterView: React.FC<{ navigate: Navigate }> = ({ navigate }) => {
  const [text, setText] = useState('');
  const stats = useMemo(() => countWords(text), [text]);
  const cards: [string, string][] = [
    ['Words', formatNumber(stats.words, 0)],
    ['Characters', formatNumber(stats.characters, 0)],
    ['Characters (no spaces)', formatNumber(stats.charactersNoSpaces, 0)],
    ['Sentences', formatNumber(stats.sentences, 0)],
    ['Paragraphs', formatNumber(stats.paragraphs, 0)],
    ['Lines', formatNumber(stats.lines, 0)],
    ['Avg. word length', formatNumber(stats.averageWordLength, 1)],
    ['Reading time', formatMinutes(stats.readingMinutes)],
    ['Speaking time', formatMinutes(stats.speakingMinutes)],
  ];
  const summary = `${stats.words} words, ${stats.characters} characters (${stats.charactersNoSpaces} without spaces), ${stats.sentences} sentences, ${stats.paragraphs} paragraphs. Reading time ${formatMinutes(stats.readingMinutes)}, speaking time ${formatMinutes(stats.speakingMinutes)}.`;
  return (
    <Shell id="word-counter" navigate={navigate}>
      <div className="sticky top-16 z-10 grid grid-cols-3 gap-2 rounded-2xl border border-blue-100 bg-blue-50/95 p-3 backdrop-blur sm:grid-cols-5 lg:grid-cols-9">
        {cards.map(([label, value]) => (
          <div key={label} className="min-w-0 text-center">
            <p className="break-words text-lg font-extrabold text-slate-900">{value}</p>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          </div>
        ))}
      </div>
      <Field label="Your text">
        <textarea className={`${inputClass} min-h-64 leading-relaxed`} value={text}
          onChange={event => setText(event.target.value)}
          placeholder="Type or paste your essay, assignment, blog post or caption here…" />
      </Field>
      <div className="flex flex-wrap gap-2">
        <button type="button"
          onClick={() => setText('ToolsCresta tools are free. Free tools help students count words, check assignments and finish work faster.\n\nPaste your own text here and every count updates live.')}
          className="min-h-11 rounded-xl border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">
          Load sample text
        </button>
        <button type="button" onClick={() => setText('')}
          className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          Clear
        </button>
        <CopyButton text={summary} tool="word-counter" label="Copy summary" />
      </div>
      {stats.density.length > 0 && (
        <div>
          <h2 className="font-bold text-slate-900">Keyword density (most repeated words)</h2>
          <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[360px] text-left text-sm">
              <thead><tr className="text-slate-500">
                <th scope="col" className="px-3 py-2">Word</th><th scope="col" className="px-3 py-2">Count</th><th scope="col" className="px-3 py-2">Density</th>
              </tr></thead>
              <tbody>{stats.density.map(item => (
                <tr key={item.word} className="border-t border-slate-100">
                  <th scope="row" className="break-all px-3 py-2">{item.word}</th>
                  <td className="px-3 py-2">{item.count}</td>
                  <td className="px-3 py-2">{formatNumber(item.percent, 1)}%</td>
                </tr>))}</tbody>
            </table>
          </div>
        </div>
      )}
    </Shell>
  );
};
