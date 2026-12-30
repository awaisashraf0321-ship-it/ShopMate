import { parseExpense } from '../app/voice/parseExpense';
import { cleanUrdu, understandUrdu } from '../app/voice/urdu';
import NativeSpeech from '../specs/NativeSpeech';
import { pickLocale, speechError } from '../app/voice/useSpeech';

jest.mock('../specs/NativeSpeech', () => ({
  __esModule: true,
  default: { isAvailable: jest.fn() },
}));

const categories = [
  'Bill Expense',
  'Education & Learning',
  'Entertainment & Leisure',
  'Family & Personal Care',
  'Food & Groceries',
  'Health & Medical',
  'Home Expense',
  'Mobile & Internet',
  'Other',
  'Saving & Investments',
  'Shopping & Clothing',
  'Transportation',
].map((Name, i) => ({ Id: i + 1, Name }));
// Wednesday 18 November 2026
const today = new Date(2026, 10, 18);
const parse = text => parseExpense(text, { categories, today });
const day = r => `${r.date.getMonth() + 1}/${r.date.getDate()}`;

describe('Urdu amounts', () => {
  test.each([
    ['پانچ سو روپے', 500],
    ['سو روپے', 100],
    ['ایک ہزار دو سو روپے', 1200],
    ['ڈھائی ہزار روپے', 2500],
    ['ڈیڑھ سو', 150],
    ['ساڑھے تین ہزار', 3500],
    ['سوا دو سو روپے', 225],
    ['پونے دو سو روپے', 175],
    ['ایک لاکھ بیس ہزار', 120000],
    ['پانچ سو اسی کا پیٹرول', 580],
    ['اسی روپے کی روٹی', 80],
    ['پینتیس روپے', 35],
    ['۱۲۰۰ روپے', 1200],
    ['۱،۲۰۰ روپے', 1200],
    ['5 ہزار روپے', 5000],
    ['2 ہزار 500 روپے', 2500],
    ['paanch sau rupay', 500],
    ['ek sau bees ka petrol', 120],
    ['do hazar paanch sau', 2500],
    ['dhai hazar rupaye', 2500],
    ['sadhe teen hazar', 3500],
    ['das hazar kiraya', 10000],
    ['do shirt 3000 ki', 3000],
    ['دو شرٹ تین ہزار روپے کی', 3000],
  ])('%s -> %i', (text, amount) => {
    expect(parse(text).amount).toBe(amount);
  });
});

describe('Urdu sentences', () => {
  test('the example on screen, in Urdu script', () => {
    const r = parse('کل پیٹرول پر 1200 روپے نقد خرچ کیے');
    expect(r.amount).toBe(1200);
    expect(r.categoryName).toBe('Transportation');
    expect(r.paymentMode).toBe(1);
    expect(day(r)).toBe('11/17');
    expect(r.note).toBe('پیٹرول');
    expect(r.missing).toEqual([]);
  });

  test('the example on screen, in Roman Urdu', () => {
    const r = parse('Kal petrol par 1200 rupay naqd kharch kiye');
    expect(r.amount).toBe(1200);
    expect(r.categoryName).toBe('Transportation');
    expect(r.paymentMode).toBe(1);
    expect(day(r)).toBe('11/17');
    expect(r.note).toBe('Petrol');
  });

  test.each([
    ['بجلی کا بل چار ہزار پانچ سو بینک سے ادا کیا', 4500, 'Bill Expense', 2],
    ['میں نے ڈاکٹر کو دو ہزار روپے دیے', 2000, 'Health & Medical', null],
    ['بچوں کی اسکول فیس پانچ ہزار', 5000, 'Education & Learning', null],
    ['سبزی تین سو روپے کیش', 300, 'Food & Groceries', 1],
    ['موبائل لوڈ 500 ایزی پیسہ سے', 500, 'Mobile & Internet', 2],
    ['گھر کا کرایہ تیس ہزار', 30000, 'Home Expense', null],
    ['jootay dhai hazar cash', 2500, 'Shopping & Clothing', 1],
    ['bijli ka bill 4500 jazzcash se', 4500, 'Bill Expense', 2],
    ['dawaiyan paanch sau ki li', 500, 'Health & Medical', null],
  ])('%s', (text, amount, category, mode) => {
    const r = parse(text);
    expect(r.amount).toBe(amount);
    expect(r.categoryName).toBe(category);
    expect(r.categoryGuessed).toBe(false);
    expect(r.paymentMode).toBe(mode);
  });

  test('the note keeps the words as they were said', () => {
    expect(parse('بجلی کا بل چار ہزار پانچ سو بینک سے ادا کیا').note).toBe(
      'بجلی کا بل',
    );
  });
});

describe('Urdu dates', () => {
  test.each([
    ['آج چائے 100', '11/18'],
    ['پرسوں چائے 100', '11/16'],
    ['تین دن پہلے دودھ 200 روپے', '11/15'],
    ['teen din pehle doodh 200 rupay', '11/15'],
    ['پیر کو سبزی 300', '11/16'],
    ['jumma ko gosht 1500', '11/13'],
    ['5 تاریخ کو بجلی کا بل 4500', '11/5'],
    ['پانچ تاریخ کو بجلی کا بل 4500', '11/5'],
    ['3 نومبر کو ڈاکٹر 2000', '11/3'],
    ['پچھلے ہفتے راشن 8000', '11/11'],
  ])('%s -> %s', (text, date) => {
    const r = parse(text);
    expect(day(r)).toBe(date);
    expect(r.dateSaid).toBe(true);
    expect(r.amount).toBeGreaterThanOrEqual(100);
  });
});

test('Arabic keyboard letters and vowel marks are the same words', () => {
  expect(cleanUrdu('كپڑے بجلي')).toBe('کپڑے بجلی');
  expect(parse('نَقد 500').paymentMode).toBe(1);
});

test('English sentences are left alone', () => {
  const text = 'Spent 1,200 on petrol by cash yesterday';
  expect(understandUrdu(text)).toEqual({ english: text, own: text });
});

describe('listening language', () => {
  const phoneWith = (...locales) =>
    NativeSpeech.isAvailable.mockImplementation(async l => locales.includes(l));

  test('Android hears Urdu; iPhone uses Latin-letter Hindi', async () => {
    phoneWith('ur-PK', 'en-US');
    expect(await pickLocale('ur')).toBe('ur-PK');
    phoneWith('hi-Latn', 'en-US');
    expect(await pickLocale('ur')).toBe('hi-Latn');
    phoneWith('en-US');
    expect(await pickLocale('ur')).toBeNull();
    expect(await pickLocale('en')).toBe('en-US');
  });

  test('an unsupported language is explained', () => {
    expect(speechError('Speech recognition failed (12).', 'ur')).toMatch(
      /cannot listen in Urdu/,
    );
    expect(speechError('Speech recognition failed (5).', 'ur')).toMatch(/5/);
  });
});
