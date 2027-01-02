import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ageFromDob, averageStats, bmi, cgpa, clockDifference, convertUnit,
  dateDifference, discount, discountPercent, emi, evaluateScientific,
  fractionOperation, gpa, interest, parseDateInput, parseNumbers,
  percentage, timeToSeconds, tip,
} from './calculators.ts';
import { countWords, generatePassword, passwordStrength } from './passwordWord.ts';

const close = (actual: number | null | undefined, expected: number, tolerance = 0.01) =>
  assert.ok(actual !== null && actual !== undefined && Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`);

test('worked examples from the plan: percentage, GPA and CGPA', () => {
  close(percentage('what-percent', 680, 850), 80);
  close(percentage('change', 2000, 2500), 25);
  close(percentage('percent-of', 15, 200), 30);
  assert.equal(percentage('what-percent', 5, 0), null);
  const semester = gpa([
    { credits: 3, points: 4.0 }, { credits: 3, points: 3.3 }, { credits: 4, points: 3.0 },
  ]);
  close(semester?.gpa, 3.39); assert.equal(semester?.credits, 10);
  const cumulative = cgpa([
    { gpa: 3.20, credits: 15 }, { gpa: 3.50, credits: 18 }, { gpa: 3.39, credits: 16 },
  ]);
  close(cumulative?.cgpa, 3.37); assert.equal(cumulative?.credits, 49);
  close(cgpa([{ gpa: 3, credits: 0 }, { gpa: 4, credits: 0 }], false)?.cgpa, 3.5);
});

test('worked examples: age, BMI, EMI, discount and tip', () => {
  const age = ageFromDob(parseDateInput('2005-03-15')!, parseDateInput('2027-01-02')!);
  assert.deepEqual([age?.years, age?.months, age?.days], [21, 9, 18]);
  assert.deepEqual(age?.nextBirthday, { year: 2027, month: 3, day: 15 });
  assert.equal(ageFromDob(parseDateInput('2027-01-03')!, parseDateInput('2027-01-02')!), null);
  const body = bmi(70, 1.75);
  close(body?.bmi, 22.9, 0.05); assert.equal(body?.category, 'Normal');
  const loan = emi(1_000_000, 12, 60);
  close(loan?.payment, 22_244, 1); close(loan?.total, 1_334_667, 5); close(loan?.totalInterest, 334_667, 5);
  assert.equal(loan?.schedule.length, 5);
  close(emi(1200, 0, 12)?.payment, 100);
  assert.deepEqual(discount(5000, 30), { saved: 1500, final: 3500 });
  close(discountPercent(5000, 3500)?.percent, 30);
  assert.deepEqual(tip(4000, 10, 4), { tipAmount: 400, total: 4400, perPerson: 1100 });
});

test('worked examples: dates, time and units', () => {
  const diff = dateDifference(parseDateInput('2027-01-01')!, parseDateInput('2027-03-15')!);
  assert.equal(diff?.totalDays, 73); assert.equal(diff?.weeks, 10); assert.equal(diff?.remainingDays, 3);
  assert.ok((diff?.workingDays ?? 0) > 0 && (diff?.workingDays ?? 99) < 73);
  const added = (timeToSeconds(2, 45, 0) ?? 0) + (timeToSeconds(1, 30, 0) ?? 0);
  assert.equal(added, 4 * 3600 + 15 * 60);
  assert.equal(clockDifference(9 * 3600, 17.5 * 3600)?.seconds, 8.5 * 3600);
  close(convertUnit('length', 5, 'ft', 'cm'), 152.4);
  close(convertUnit('weight', 100, 'kg', 'lb'), 220.46, 0.01);
  close(convertUnit('temperature', 37, 'c', 'f'), 98.6);
  close(convertUnit('data', 1, 'gb', 'mb'), 1000);
  assert.equal(convertUnit('temperature', -300, 'c', 'f'), null);
});

test('worked examples: scientific, fraction, average and interest', () => {
  close(evaluateScientific('sin(30)'), 0.5, 1e-9);
  close(evaluateScientific('sqrt(144)'), 12);
  close(evaluateScientific('2^10'), 1024);
  close(evaluateScientific('log(1000)+ln(e)'), 4, 1e-9);
  close(evaluateScientific('5!'), 120);
  assert.throws(() => evaluateScientific('1/0'), /divide by zero/);
  assert.throws(() => evaluateScientific('alert(1)'), /Unknown function/);
  const sum = fractionOperation({ numerator: 1, denominator: 2 }, { numerator: 1, denominator: 3 }, '+');
  assert.deepEqual([sum?.numerator, sum?.denominator], [5, 6]); close(sum?.decimal, 0.833, 0.001);
  const product = fractionOperation({ numerator: 3, denominator: 4 }, { numerator: 2, denominator: 5 }, '×');
  assert.deepEqual([product?.numerator, product?.denominator], [3, 10]);
  const stats = averageStats(parseNumbers('10, 20 30\n40'));
  assert.equal(stats?.mean, 25); assert.equal(stats?.median, 25); assert.equal(stats?.sum, 100);
  const simple = interest(100_000, 10, 2);
  assert.equal(simple?.interest, 20_000); assert.equal(simple?.amount, 120_000);
  const compound = interest(100_000, 10, 2, 1, true);
  close(compound?.amount, 121_000); close(compound?.interest, 21_000);
});

test('invalid input never yields NaN or Infinity', () => {
  for (const value of [
    percentage('change', 0, 5), gpa([])?.gpa, cgpa([])?.cgpa, bmi(0, 1.7)?.bmi,
    emi(-1, 5, 12)?.payment, discount(100, 101)?.final, tip(100, 10, 0)?.total,
    convertUnit('length', Number.NaN, 'm', 'cm'),
    fractionOperation({ numerator: 1, denominator: 0 }, { numerator: 1, denominator: 2 }, '+')?.decimal,
    averageStats([])?.mean, interest(-5, 10, 2)?.amount,
  ]) assert.ok(value === null || value === undefined || Number.isFinite(value));
});

test('password generator honours length, toggles and similar-character exclusion', () => {
  const all = { length: 64, uppercase: true, lowercase: true, numbers: true, symbols: true, excludeSimilar: true };
  const password = generatePassword(all);
  assert.equal(password.length, 64);
  assert.match(password, /[A-Z]/); assert.match(password, /[a-z]/);
  assert.match(password, /[0-9]/); assert.match(password, /[^A-Za-z0-9]/);
  assert.doesNotMatch(password, /[0O1lI]/);
  const digits = generatePassword({ length: 8, uppercase: false, lowercase: false, numbers: true, symbols: false, excludeSimilar: false });
  assert.match(digits, /^\d{8}$/);
  assert.throws(() => generatePassword({ length: 16, uppercase: false, lowercase: false, numbers: false, symbols: false, excludeSimilar: false }));
  assert.ok(passwordStrength(all).bits > passwordStrength({ ...all, length: 8 }).bits);
});

test('word counter counts live stats and keyword density', () => {
  const stats = countWords('ToolsCresta tools are free. Free tools help students!\n\nCount words now.');
  assert.equal(stats.words, 11);
  assert.equal(stats.sentences, 3);
  assert.equal(stats.paragraphs, 2);
  assert.ok(stats.characters > stats.charactersNoSpaces);
  assert.equal(stats.density[0].word, 'free');
  assert.equal(stats.density[0].count, 2);
  close(stats.readingMinutes, 11 / 200, 1e-9);
  close(stats.speakingMinutes, 11 / 130, 1e-9);
  const urdu = countWords('یہ ایک آزمائشی جملہ ہے');
  assert.equal(urdu.words, 5);
});
