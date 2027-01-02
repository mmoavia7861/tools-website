/**
 * Pure, client-side calculator logic for the Phase 1 calculators.
 * Every function validates its inputs and returns null (never NaN or
 * Infinity) for input that cannot produce a meaningful answer, so the
 * UI can show a plain message instead of a broken number.
 */

const finite = (...values: number[]) => values.every(value => Number.isFinite(value));

export function formatNumber(value: number, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value);
}

/* ---------------- Percentage ---------------- */
export type PercentageMode = 'percent-of' | 'what-percent' | 'change';
export function percentage(mode: PercentageMode, a: number, b: number): number | null {
  if (!finite(a, b)) return null;
  if (mode === 'percent-of') return (b * a) / 100;
  if (b === 0 && mode === 'what-percent') return null;
  if (mode === 'what-percent') return (a / b) * 100;
  if (a === 0) return null;
  return ((b - a) / a) * 100;
}

/* ---------------- GPA / CGPA ---------------- */
export const GRADE_POINTS: Record<string, number> = {
  A: 4.0, 'A-': 3.7, 'B+': 3.3, B: 3.0, 'B-': 2.7,
  'C+': 2.3, C: 2.0, 'C-': 1.7, 'D+': 1.3, D: 1.0, F: 0.0,
};
export interface GpaRow { credits: number; points: number }
export function gpa(rows: GpaRow[]): { gpa: number; credits: number; qualityPoints: number } | null {
  const valid = rows.filter(row => finite(row.credits, row.points) && row.credits > 0 && row.points >= 0);
  if (!valid.length || valid.length !== rows.length) return null;
  const credits = valid.reduce((sum, row) => sum + row.credits, 0);
  const qualityPoints = valid.reduce((sum, row) => sum + row.credits * row.points, 0);
  if (credits <= 0) return null;
  return { gpa: qualityPoints / credits, credits, qualityPoints };
}
export interface CgpaRow { gpa: number; credits: number }
export function cgpa(rows: CgpaRow[], weighted = true):
  { cgpa: number; credits: number } | null {
  if (!rows.length || rows.some(row => !finite(row.gpa, row.credits) || row.gpa < 0 || (weighted && row.credits <= 0))) return null;
  if (!weighted) return { cgpa: rows.reduce((sum, row) => sum + row.gpa, 0) / rows.length, credits: 0 };
  const credits = rows.reduce((sum, row) => sum + row.credits, 0);
  if (credits <= 0) return null;
  return { cgpa: rows.reduce((sum, row) => sum + row.gpa * row.credits, 0) / credits, credits };
}

/* ---------------- Dates / age ---------------- */
export interface DateParts { year: number; month: number; day: number }
export function parseDateInput(value: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (date.getUTCFullYear() !== parts.year || date.getUTCMonth() !== parts.month - 1 || date.getUTCDate() !== parts.day) return null;
  return parts;
}
const toUtc = (parts: DateParts) => Date.UTC(parts.year, parts.month - 1, parts.day);
const fromUtc = (time: number): DateParts => {
  const date = new Date(time);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};
export function calendarDiff(start: DateParts, end: DateParts):
  { years: number; months: number; days: number; totalDays: number } | null {
  const totalDays = Math.round((toUtc(end) - toUtc(start)) / 86_400_000);
  if (totalDays < 0) return null;
  let years = end.year - start.year;
  let months = end.month - start.month;
  let days = end.day - start.day;
  if (days < 0) {
    months -= 1;
    const previousMonthDays = new Date(Date.UTC(end.year, end.month - 1, 0)).getUTCDate();
    days += previousMonthDays;
  }
  if (months < 0) { years -= 1; months += 12; }
  return { years, months, days, totalDays };
}
export function ageFromDob(dob: DateParts, on: DateParts) {
  const diff = calendarDiff(dob, on);
  if (!diff) return null;
  let next = { year: on.year, month: dob.month, day: dob.day };
  // 29 February birthdays roll to 1 March in non-leap years (Date.UTC overflow).
  let nextTime = toUtc(next);
  if (nextTime <= toUtc(on)) { next = { year: on.year + 1, month: dob.month, day: dob.day }; nextTime = toUtc(next); }
  const weekday = new Date(toUtc(dob)).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  return {
    ...diff,
    totalWeeks: Math.floor(diff.totalDays / 7),
    weekday,
    nextBirthday: fromUtc(nextTime),
    daysToBirthday: Math.round((nextTime - toUtc(on)) / 86_400_000),
  };
}
export function dateDifference(start: DateParts, end: DateParts) {
  const signedDays = Math.round((toUtc(end) - toUtc(start)) / 86_400_000);
  const diff = signedDays >= 0 ? calendarDiff(start, end) : calendarDiff(end, start);
  if (!diff) return null;
  let workingDays = 0;
  const from = Math.min(toUtc(start), toUtc(end));
  const to = Math.max(toUtc(start), toUtc(end));
  for (let time = from; time <= to; time += 86_400_000) {
    const day = new Date(time).getUTCDay();
    if (day !== 0 && day !== 6) workingDays += 1;
  }
  return { ...diff, signedDays, weeks: Math.floor(diff.totalDays / 7), remainingDays: diff.totalDays % 7, workingDays };
}

/* ---------------- BMI ---------------- */
export function bmi(weightKg: number, heightM: number) {
  if (!finite(weightKg, heightM) || weightKg <= 0 || heightM <= 0) return null;
  const value = weightKg / (heightM * heightM);
  const category = value < 18.5 ? 'Underweight' : value < 25 ? 'Normal' : value < 30 ? 'Overweight' : 'Obese';
  return { bmi: value, category, healthyMinKg: 18.5 * heightM * heightM, healthyMaxKg: 24.9 * heightM * heightM };
}

/* ---------------- EMI / interest ---------------- */
export interface YearRow { year: number; principal: number; interest: number; balance: number }
export function emi(principal: number, annualRatePercent: number, months: number) {
  if (!finite(principal, annualRatePercent, months) || principal <= 0 || annualRatePercent < 0 || months <= 0 || !Number.isInteger(months)) return null;
  const r = annualRatePercent / 12 / 100;
  const payment = r === 0 ? principal / months : (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
  let balance = principal;
  const schedule: YearRow[] = [];
  for (let month = 1; month <= months; month += 1) {
    const interestPart = balance * r;
    const principalPart = Math.min(balance, payment - interestPart);
    balance = Math.max(0, balance - principalPart);
    const year = Math.ceil(month / 12);
    const row = schedule[year - 1] ?? { year, principal: 0, interest: 0, balance };
    row.principal += principalPart; row.interest += interestPart; row.balance = balance;
    schedule[year - 1] = row;
  }
  const total = payment * months;
  return { payment, total, totalInterest: total - principal, schedule };
}
export function interest(principal: number, annualRatePercent: number, years: number, compoundsPerYear = 1, compound = false) {
  if (!finite(principal, annualRatePercent, years, compoundsPerYear) || principal < 0 || annualRatePercent < 0 || years < 0 || compoundsPerYear <= 0) return null;
  const amount = compound
    ? principal * Math.pow(1 + annualRatePercent / (100 * compoundsPerYear), compoundsPerYear * years)
    : principal + (principal * annualRatePercent * years) / 100;
  const schedule: { year: number; interest: number; amount: number }[] = [];
  const wholeYears = Math.floor(years);
  for (let year = 1; year <= wholeYears; year += 1) {
    const yearAmount = compound
      ? principal * Math.pow(1 + annualRatePercent / (100 * compoundsPerYear), compoundsPerYear * year)
      : principal + (principal * annualRatePercent * year) / 100;
    schedule.push({ year, interest: yearAmount - principal, amount: yearAmount });
  }
  return { amount, interest: amount - principal, schedule };
}

/* ---------------- Discount / tip ---------------- */
export function discount(original: number, percent: number) {
  if (!finite(original, percent) || original < 0 || percent < 0 || percent > 100) return null;
  const saved = (original * percent) / 100;
  return { saved, final: original - saved };
}
export function discountPercent(original: number, final: number) {
  if (!finite(original, final) || original <= 0 || final < 0 || final > original) return null;
  return { percent: ((original - final) / original) * 100, saved: original - final };
}
export function tip(bill: number, percent: number, people: number) {
  if (!finite(bill, percent, people) || bill < 0 || percent < 0 || people <= 0 || !Number.isInteger(people)) return null;
  const tipAmount = (bill * percent) / 100;
  const total = bill + tipAmount;
  return { tipAmount, total, perPerson: total / people };
}

/* ---------------- Time ---------------- */
export function timeToSeconds(hours: number, minutes: number, seconds: number): number | null {
  if (!finite(hours, minutes, seconds) || hours < 0 || minutes < 0 || seconds < 0) return null;
  return hours * 3600 + minutes * 60 + seconds;
}
export function formatDuration(totalSeconds: number): string {
  const sign = totalSeconds < 0 ? '-' : '';
  const abs = Math.round(Math.abs(totalSeconds));
  const hours = Math.floor(abs / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  const seconds = abs % 60;
  const parts = [`${hours} hr`, `${minutes} min`];
  if (seconds) parts.push(`${seconds} sec`);
  return sign + parts.join(' ');
}
export function clockDifference(startSeconds: number, endSeconds: number) {
  if (!finite(startSeconds, endSeconds)) return null;
  let diff = endSeconds - startSeconds;
  const nextDay = diff < 0;
  if (nextDay) diff += 86_400;
  return { seconds: diff, nextDay };
}

/* ---------------- Units ---------------- */
export interface UnitDef { id: string; label: string; factor?: number }
export const UNIT_CATEGORIES: Record<string, { label: string; base: string; units: UnitDef[] }> = {
  length: { label: 'Length', base: 'metre', units: [
    { id: 'mm', label: 'Millimetres (mm)', factor: 0.001 }, { id: 'cm', label: 'Centimetres (cm)', factor: 0.01 },
    { id: 'm', label: 'Metres (m)', factor: 1 }, { id: 'km', label: 'Kilometres (km)', factor: 1000 },
    { id: 'in', label: 'Inches (in)', factor: 0.0254 }, { id: 'ft', label: 'Feet (ft)', factor: 0.3048 },
    { id: 'yd', label: 'Yards (yd)', factor: 0.9144 }, { id: 'mi', label: 'Miles (mi)', factor: 1609.344 }] },
  weight: { label: 'Weight', base: 'kilogram', units: [
    { id: 'g', label: 'Grams (g)', factor: 0.001 }, { id: 'kg', label: 'Kilograms (kg)', factor: 1 },
    { id: 't', label: 'Tonnes (t)', factor: 1000 }, { id: 'lb', label: 'Pounds (lb)', factor: 0.45359237 },
    { id: 'oz', label: 'Ounces (oz)', factor: 0.028349523125 }] },
  temperature: { label: 'Temperature', base: 'Celsius', units: [
    { id: 'c', label: 'Celsius (°C)' }, { id: 'f', label: 'Fahrenheit (°F)' }, { id: 'k', label: 'Kelvin (K)' }] },
  area: { label: 'Area', base: 'square metre', units: [
    { id: 'sqm', label: 'Square metres (m²)', factor: 1 }, { id: 'sqkm', label: 'Square kilometres (km²)', factor: 1e6 },
    { id: 'sqft', label: 'Square feet (ft²)', factor: 0.09290304 }, { id: 'sqin', label: 'Square inches (in²)', factor: 0.00064516 },
    { id: 'acre', label: 'Acres', factor: 4046.8564224 }, { id: 'ha', label: 'Hectares (ha)', factor: 10000 }] },
  volume: { label: 'Volume', base: 'litre', units: [
    { id: 'ml', label: 'Millilitres (ml)', factor: 0.001 }, { id: 'l', label: 'Litres (L)', factor: 1 },
    { id: 'm3', label: 'Cubic metres (m³)', factor: 1000 }, { id: 'gal', label: 'US gallons', factor: 3.785411784 },
    { id: 'cup', label: 'US cups', factor: 0.2365882365 }] },
  speed: { label: 'Speed', base: 'metre per second', units: [
    { id: 'ms', label: 'Metres/second (m/s)', factor: 1 }, { id: 'kmh', label: 'Kilometres/hour (km/h)', factor: 1 / 3.6 },
    { id: 'mph', label: 'Miles/hour (mph)', factor: 0.44704 }, { id: 'kn', label: 'Knots', factor: 0.5144444444 }] },
  data: { label: 'Data', base: 'byte', units: [
    { id: 'b', label: 'Bytes (B)', factor: 1 }, { id: 'kb', label: 'Kilobytes (KB)', factor: 1000 },
    { id: 'mb', label: 'Megabytes (MB)', factor: 1e6 }, { id: 'gb', label: 'Gigabytes (GB)', factor: 1e9 },
    { id: 'tb', label: 'Terabytes (TB)', factor: 1e12 }, { id: 'kib', label: 'Kibibytes (KiB)', factor: 1024 },
    { id: 'mib', label: 'Mebibytes (MiB)', factor: 1024 ** 2 }, { id: 'gib', label: 'Gibibytes (GiB)', factor: 1024 ** 3 }] },
};
export function convertUnit(category: string, value: number, fromId: string, toId: string): number | null {
  const group = UNIT_CATEGORIES[category];
  if (!group || !Number.isFinite(value)) return null;
  if (category === 'temperature') {
    const celsius = fromId === 'c' ? value : fromId === 'f' ? ((value - 32) * 5) / 9 : fromId === 'k' ? value - 273.15 : NaN;
    if (!Number.isFinite(celsius) || celsius < -273.15) return null;
    return toId === 'c' ? celsius : toId === 'f' ? (celsius * 9) / 5 + 32 : toId === 'k' ? celsius + 273.15 : null;
  }
  const from = group.units.find(unit => unit.id === fromId);
  const to = group.units.find(unit => unit.id === toId);
  if (!from?.factor || !to?.factor) return null;
  return (value * from.factor) / to.factor;
}

/* ---------------- Fractions / average ---------------- */
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export interface Fraction { numerator: number; denominator: number }
export function simplifyFraction(numerator: number, denominator: number): Fraction | null {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator) || denominator === 0) return null;
  const sign = denominator < 0 ? -1 : 1;
  const divisor = gcd(numerator, denominator) || 1;
  return { numerator: (sign * numerator) / divisor, denominator: Math.abs(denominator) / divisor };
}
export function fractionOperation(a: Fraction, b: Fraction, operation: '+' | '-' | '×' | '÷') {
  const left = simplifyFraction(a.numerator, a.denominator);
  const right = simplifyFraction(b.numerator, b.denominator);
  if (!left || !right) return null;
  let raw: Fraction;
  if (operation === '+') raw = { numerator: left.numerator * right.denominator + right.numerator * left.denominator, denominator: left.denominator * right.denominator };
  else if (operation === '-') raw = { numerator: left.numerator * right.denominator - right.numerator * left.denominator, denominator: left.denominator * right.denominator };
  else if (operation === '×') raw = { numerator: left.numerator * right.numerator, denominator: left.denominator * right.denominator };
  else {
    if (right.numerator === 0) return null;
    raw = { numerator: left.numerator * right.denominator, denominator: left.denominator * right.numerator };
  }
  const result = simplifyFraction(raw.numerator, raw.denominator);
  if (!result) return null;
  const whole = Math.trunc(result.numerator / result.denominator);
  const remainder = Math.abs(result.numerator % result.denominator);
  return { ...result, decimal: result.numerator / result.denominator, mixed: remainder === 0 ? String(whole) : whole === 0 ? `${result.numerator}/${result.denominator}` : `${whole} ${remainder}/${result.denominator}` };
}
export function parseNumbers(text: string): number[] {
  return text.split(/[\s,;]+/).map(part => part.trim()).filter(Boolean)
    .map(Number).filter(value => Number.isFinite(value));
}
export function averageStats(values: number[]) {
  if (!values.length || values.some(value => !Number.isFinite(value))) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((total, value) => total + value, 0);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  const counts = new Map<number, number>();
  values.forEach(value => counts.set(value, (counts.get(value) ?? 0) + 1));
  const maxCount = Math.max(...counts.values());
  const modes = maxCount > 1 ? [...counts.entries()].filter(([, count]) => count === maxCount).map(([value]) => value) : [];
  return { mean: sum / values.length, median, modes, sum, count: values.length, min: sorted[0], max: sorted[sorted.length - 1] };
}

/* ---------------- Scientific calculator (safe parser, no eval) ---------------- */
type Token = { type: 'number' | 'name' | 'op'; value: string };
function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < input.length) {
    const char = input[index];
    if (/\s/.test(char)) { index += 1; continue; }
    if (/[0-9.]/.test(char)) {
      const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i.exec(input.slice(index));
      if (!match) throw new Error('Invalid number.');
      tokens.push({ type: 'number', value: match[0] }); index += match[0].length; continue;
    }
    if (/[a-zπ]/i.test(char)) {
      const match = /^[a-zπ]+/i.exec(input.slice(index));
      tokens.push({ type: 'name', value: match![0].toLowerCase() }); index += match![0].length; continue;
    }
    if ('+-*/^(),!%'.includes(char)) { tokens.push({ type: 'op', value: char }); index += 1; continue; }
    if (char === '×') { tokens.push({ type: 'op', value: '*' }); index += 1; continue; }
    if (char === '÷') { tokens.push({ type: 'op', value: '/' }); index += 1; continue; }
    if (char === '−') { tokens.push({ type: 'op', value: '-' }); index += 1; continue; }
    throw new Error(`Unexpected character “${char}”.`);
  }
  return tokens;
}
function factorial(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 170) throw new Error('Factorial needs a whole number from 0 to 170.');
  let result = 1;
  for (let n = 2; n <= value; n += 1) result *= n;
  return result;
}
export function evaluateScientific(input: string, angleMode: 'deg' | 'rad' = 'deg'): number {
  const tokens = tokenize(input.replace(/,/g, ''));
  if (!tokens.length) throw new Error('Enter an expression.');
  let position = 0;
  const peek = () => tokens[position];
  const take = (value?: string) => {
    const token = tokens[position];
    if (!token || (value !== undefined && token.value !== value)) throw new Error('Incomplete expression.');
    position += 1; return token;
  };
  const toAngle = (value: number) => (angleMode === 'deg' ? (value * Math.PI) / 180 : value);
  const fromAngle = (value: number) => (angleMode === 'deg' ? (value * 180) / Math.PI : value);
  const functions: Record<string, (value: number) => number> = {
    sin: value => Math.sin(toAngle(value)), cos: value => Math.cos(toAngle(value)),
    tan: value => Math.tan(toAngle(value)), asin: value => fromAngle(Math.asin(value)),
    acos: value => fromAngle(Math.acos(value)), atan: value => fromAngle(Math.atan(value)),
    log: value => Math.log10(value), ln: value => Math.log(value),
    sqrt: value => Math.sqrt(value), abs: value => Math.abs(value),
  };
  function parseExpression(): number {
    let value = parseTerm();
    while (peek()?.value === '+' || peek()?.value === '-') {
      const op = take().value; const right = parseTerm();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }
  function startsPrimary(token?: Token) {
    return Boolean(token && (token.type === 'number' || token.type === 'name' || token.value === '('));
  }
  function parseTerm(): number {
    let value = parsePower();
    for (;;) {
      const token = peek();
      if (token?.value === '*' || token?.value === '/') {
        const op = take().value; const right = parsePower();
        if (op === '/' && right === 0) throw new Error('Cannot divide by zero.');
        value = op === '*' ? value * right : value / right;
      } else if (startsPrimary(token)) {
        value *= parsePower();
      } else return value;
    }
  }
  function parsePower(): number {
    const base = parseUnary();
    if (peek()?.value === '^') { take('^'); return Math.pow(base, parsePower()); }
    return base;
  }
  function parseUnary(): number {
    if (peek()?.value === '-') { take('-'); return -parseUnary(); }
    if (peek()?.value === '+') { take('+'); return parseUnary(); }
    return parsePostfix();
  }
  function parsePostfix(): number {
    let value = parsePrimary();
    while (peek()?.value === '!' || peek()?.value === '%') {
      const op = take().value;
      value = op === '!' ? factorial(value) : value / 100;
    }
    return value;
  }
  function parsePrimary(): number {
    const token = take();
    if (token.type === 'number') return Number(token.value);
    if (token.value === '(') { const value = parseExpression(); take(')'); return value; }
    if (token.type === 'name') {
      if (token.value === 'pi' || token.value === 'π') return Math.PI;
      if (token.value === 'e') return Math.E;
      const fn = functions[token.value];
      if (!fn) throw new Error(`Unknown function “${token.value}”.`);
      take('('); const value = parseExpression(); take(')');
      const result = fn(value);
      if (!Number.isFinite(result)) throw new Error('That value is outside the function’s range.');
      return result;
    }
    throw new Error('Incomplete expression.');
  }
  const result = parseExpression();
  if (position !== tokens.length) throw new Error('Check the expression and try again.');
  if (!Number.isFinite(result)) throw new Error('The result is too large or undefined.');
  // Clean floating point noise such as sin(30°) = 0.49999999999999994.
  return Math.abs(result - Math.round(result * 1e12) / 1e12) < 1e-12 ? Math.round(result * 1e12) / 1e12 : result;
}
