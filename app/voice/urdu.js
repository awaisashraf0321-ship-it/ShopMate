// Urdu for the voice parser: Urdu script (what Android hears) and Roman Urdu
// (what iPhones hear, and what many people type).
//
// understandUrdu() rewrites an Urdu sentence with the English words that
// parseExpense() already knows, and keeps the person's own words for the note.
// A sentence without Urdu passes through unchanged.

// ---------------------------------------------------------------- letters

/** One spelling per letter, Latin digits, and no vowel marks or punctuation. */
export const cleanUrdu = text =>
  String(text ?? '')
    .normalize('NFC')
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[هۀةۂ]/g, 'ہ')
    .replace(/ۓ/g, 'ے')
    // Vowel marks, tatweel and invisible joiners/direction marks.
    .replace(
      /[\u0610-\u061a\u064b-\u0652\u0654-\u065f\u0670\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,
      '',
    )
    .replace(/(\d)[٬،](?=\d)/g, '$1')
    .replace(/٫/g, '.')
    .replace(/[،۔؟؛]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const hasUrduScript = text => /[\u0600-\u06ff]/.test(text ?? '');

// ---------------------------------------------------------------- numbers

// 1 to 99. Every Urdu number under 100 has its own word.
const NUMBER_LIST = `
1 ایک ek aik
2 دو do
3 تین teen
4 چار chaar char
5 پانچ paanch panch
6 چھ چھے chhe che chay chhah
7 سات saat
8 آٹھ aath ath
9 نو nau
10 دس das dus
11 گیارہ gyarah gyara gyaarah
12 بارہ barah baarah
13 تیرہ terah
14 چودہ chaudah chaudha
15 پندرہ pandrah pandra
16 سولہ solah
17 سترہ satrah
18 اٹھارہ atharah athara
19 انیس unnis unees
20 بیس bees
21 اکیس ikkis ikkees
22 بائیس bais baees
23 تئیس تیئیس teis
24 چوبیس chaubis chaubees
25 پچیس pachis pachees pachchis
26 چھبیس chabbis chhabbis chabbees
27 ستائیس sattais
28 اٹھائیس athais atthais
29 انتیس untis untees
30 تیس tees
31 اکتیس iktis ikattis
32 بتیس battis
33 تینتیس taintis tentis
34 چونتیس chauntis
35 پینتیس paintis paintees
36 چھتیس chattis chhattis
37 سینتیس saintis
38 اڑتیس artis adtis
39 انتالیس untalis
40 چالیس chalis chalees
41 اکتالیس iktalis
42 بیالیس bayalis
43 تینتالیس taintalis
44 چوالیس chawalis chauwalis
45 پینتالیس paintalis paintalees
46 چھیالیس chiyalis
47 سینتالیس saintalis
48 اڑتالیس artalis adtalis
49 انچاس unchas
50 پچاس pachas pachaas
51 اکیاون اکاون ikyawan
52 باون bawan
53 ترپن تریپن tirpan
54 چون chawwan
55 پچپن pachpan
56 چھپن chappan chhappan
57 ستاون sattawan
58 اٹھاون athawan
59 انسٹھ unsath
60 ساٹھ saath sath
61 اکسٹھ iksath
62 باسٹھ basath
63 ترسٹھ تریسٹھ tirsath
64 چونسٹھ chaunsath
65 پینسٹھ painsath
66 چھیاسٹھ chiyasath
67 سڑسٹھ sarsath
68 اڑسٹھ arsath
69 انہتر unhattar
70 ستر sattar
71 اکہتر ikhattar
72 بہتر bahattar
73 تہتر tihattar
74 چوہتر chauhattar
75 پچہتر pachattar pachhattar
76 چھہتر chihattar
77 ستتر satattar
78 اٹھہتر athattar
79 اناسی unasi
80 اسی assi
81 اکیاسی ikyasi
82 بیاسی bayasi
83 تراسی tirasi
84 چوراسی chaurasi
85 پچاسی pachasi
86 چھیاسی chiyasi
87 ستاسی sattasi
88 اٹھاسی athasi
89 نواسی nawasi
90 نوے nabbe navve nawway
91 اکیانوے ikyanve
92 بانوے banve
93 ترانوے tiranve
94 چورانوے chauranve
95 پچانوے pachanve
96 چھیانوے chiyanve
97 ستانوے sattanve
98 اٹھانوے athanve
99 ننانوے ninanve
1.5 ڈیڑھ dedh derh dairh
2.5 ڈھائی اڑھائی dhai dhaai
`;

const NUMBERS = new Map(
  NUMBER_LIST.trim()
    .split('\n')
    .flatMap(line => {
      const [value, ...words] = line.split(' ');
      return words.map(word => [cleanUrdu(word), Number(value)]);
    }),
);

const SCALES = new Map([
  ...['سو', 'sau', 'ہنڈرڈ'].map(w => [w, 100]),
  ...['ہزار', 'hazar', 'hazaar', 'تھاؤزنڈ'].map(w => [w, 1000]),
  ...['لاکھ', 'lakh', 'lac', 'laakh'].map(w => [w, 100000]),
  ...['کروڑ', 'crore', 'karor'].map(w => [w, 10000000]),
]);

// "ساڑھے تین ہزار" = 3.5 thousand, "پونے دو سو" = 1.75 hundred.
const FRACTIONS = new Map([
  ...['ساڑھے', 'sadhe', 'sarhe', 'saadhe', 'saarhe'].map(w => [w, 0.5]),
  ...['سوا', 'sawa', 'sava'].map(w => [w, 0.25]),
  ...['پونے', 'paune', 'pone'].map(w => [w, -0.25]),
]);

// Also ordinary words ("saath" = with, "اسی" = this very, "teen", "bees"),
// so they only count as numbers next to other number words, or right before
// rupees, days or a date.
const AMBIGUOUS = new Set([
  ...['اسی', 'بہتر', 'چون', 'سوا'],
  ...['do', 'teen', 'char', 'bees', 'saath', 'sath', 'das', 'che', 'ath'],
  ...['pone', 'bais', 'artis', 'tees'],
]);

// English speakers use these too; parseExpense already understands them.
const SHARED = new Set(['lakh', 'lac', 'crore']);

const RUPEES =
  /^(روپے|روپیے|روپیہ|روپئے|روپیوں|روپوں|rs\.?|rupees?|rupay[ea]?|rupiya|rupaiya|rupaye)$/;

const COUNTED = /^(دن|روز|تاریخ|din|roz|tareekh|tarikh)$/;

const isDigits = word => /^\d[\d,]*(\.\d+)?$/.test(word);

/** Reads one number starting at `from`: { value, end } or null. */
const readNumber = (words, from) => {
  let total = 0;
  let current = null;
  let fraction = null;
  let lastScale = Infinity;
  let urdu = false;
  let i = from;
  for (; i < words.length; i += 1) {
    const word = words[i];
    const next = words[i + 1] ?? '';
    if (
      AMBIGUOUS.has(word) &&
      total === 0 &&
      !COUNTED.test(next) &&
      !SCALES.has(next) &&
      !RUPEES.test(next) &&
      !(FRACTIONS.has(word) && NUMBERS.has(next))
    ) {
      break;
    }
    if (FRACTIONS.has(word)) {
      if (current !== null || fraction !== null) break;
      fraction = FRACTIONS.get(word);
      urdu = true;
    } else if (NUMBERS.has(word) || isDigits(word)) {
      const value = NUMBERS.get(word) ?? parseFloat(word.replace(/,/g, ''));
      // "500 300" are two numbers; so is "do sau 3000".
      if (current !== null || value >= lastScale) break;
      current = value;
      if (NUMBERS.has(word)) urdu = true;
    } else if (SCALES.has(word)) {
      const scale = SCALES.get(word);
      if (scale >= lastScale) break;
      total += ((current ?? 1) + (fraction ?? 0)) * scale;
      current = null;
      fraction = null;
      lastScale = scale;
      if (!SHARED.has(word)) urdu = true;
    } else {
      break;
    }
  }
  if (!urdu || i === from) return null;
  const value = total + (current ?? 0) + (fraction ?? 0);
  return value > 0 ? { value: Math.round(value * 100) / 100, end: i } : null;
};

/** ["ڈھائی", "ہزار", "روپے"] -> ["2500", "روپے"] */
const numbersToDigits = words => {
  const lower = words.map(word => word.toLowerCase());
  const out = [];
  for (let i = 0; i < words.length; ) {
    const number = readNumber(lower, i);
    out.push(number ? String(number.value) : words[i]);
    i = number ? number.end : i + 1;
  }
  return out;
};

// ---------------------------------------------------------------- words

// "english: urdu | urdu". The English side is what parseExpense looks for.
const table = text =>
  text
    .trim()
    .split('\n')
    .flatMap(line => {
      const [english, phrases] = line.split(': ');
      return phrases.split(' | ').map(phrase => [cleanUrdu(phrase), english]);
    });

// When and how it was paid: shown in their own fields, so not in the note.
const DETAILS = table(`
yesterday: کل | گزشتہ روز
parso: پرسوں | parson
today: آج
days ago: دن پہلے | دن قبل | روز پہلے | din pehle | din pahle | din pehlay
last week: پچھلے ہفتے | گزشتہ ہفتے | pichle hafte | pichhle hafte | pichlay haftay
sunday: اتوار | itwar | itvar | ravivar
monday: پیر کو | پیر کے دن | سوموار | peer ko | pir ko | somwar | somvar
tuesday: منگل | mangal
wednesday: بدھ | budh
thursday: جمعرات | jumerat | jumeraat
friday: جمعہ | جمعے | juma | jumma | jummay
saturday: ہفتہ | ہفتے کو | ہفتے کے دن | hafte ko | haftay ko
last: پچھلے | گزشتہ | pichle | pichhle | pichlay
january: جنوری
february: فروری
march: مارچ
april: اپریل
may: مئی
june: جون
july: جولائی
august: اگست
september: ستمبر
october: اکتوبر
november: نومبر
december: دسمبر
cash: نقد | کیش | نقدی | naqdi | nakad | nakd
bank: بینک | بنک
card: کارڈ
easypaisa: ایزی پیسہ | ایزی پیسے | ایزی پیسا | ایزیپیسہ
jazzcash: جاز کیش | جازکیش
sadapay: سادہ پے | صدا پے
nayapay: نیا پے
raast: راست
online: آن لائن
transfer: ٹرانسفر
account: اکاؤنٹ | اکاونٹ
cheque: چیک
rupees: روپے | روپیے | روپیہ | روپئے | روپیوں | روپوں | rupiya | rupaiya | rupaya
`);

// What it was for: kept, in the person's own words, for the note.
const TOPICS = table(`
petrol: پیٹرول | پٹرول
diesel: ڈیزل
taxi: ٹیکسی
rickshaw: رکشہ | رکشا | رکشے | riksha | raksha
careem: کریم
uber: اوبر
indrive: ان ڈرائیو
bus: بس کا کرایہ | بس کرایہ
fare: کرایہ گاڑی | سفر کا کرایہ | گاڑی کا کرایہ | gari ka kiraya | gaadi ka kiraya
car: گاڑی | کار | gari | gaari | gaadi
bike: بائیک | موٹر سائیکل | موٹرسائیکل
mechanic: مکینک | مستری گاڑی
ticket: ٹکٹ
bill: بل
electricity bill: بجلی کا بل | بجلی کے بل | bijli ka bill
electricity: بجلی
gas bill: گیس کا بل | گیس بل | گیس کے بل | gas ka bill
water bill: پانی کا بل | پانی کے بل | pani ka bill | paani ka bill
gas bill: گیس
water: پانی
mobile: موبائل
phone: فون
internet: انٹرنیٹ | نیٹ
load: لوڈ | بیلنس | ایزی لوڈ
package: پیکج
medicine: دوا | دوائی | دوائیاں | دوائیں | ادویات | dawaiyan | davai | dawaai
doctor: ڈاکٹر
hospital: ہسپتال | اسپتال | haspatal | aspatal
test: ٹیسٹ
school: اسکول | سکول
fees: فیس | فیسیں
tuition: ٹیوشن
books: کتاب | کتابیں | کتابوں | kitab | kitabein | kitaben
university: یونیورسٹی
college: کالج
food: کھانا | کھانے | خوراک | khane | khaana | khaane
breakfast: ناشتہ | ناشتے | nashta | nashte
groceries: سودا | راشن | کریانہ | سودا سلف | گروسری | sauda | soda salaf | ration | rashan | karyana | kiryana
milk: دودھ | dudh
vegetables: سبزی | سبزیاں | sabziyan
fruit: پھل | فروٹ | phal
meat: گوشت | قیمہ | gosht | qeema | keema
chicken: مرغی | چکن | murghi | murgi
rice: چاول | chawal
flour: آٹا | آٹے | aata
sugar: چینی | cheeni | chini
oil: تیل
ghee: گھی
tea: چائے | chaye | chay patti
bread: روٹی | نان | ڈبل روٹی | roti | naan
eggs: انڈے | انڈا | anday | ande
biryani: بریانی
clothes: کپڑے | کپڑا | کپڑوں | kapde | kapda | kapra | kapron
shoes: جوتے | جوتا | جوتوں | joote | jute | jootay | jootey
shopping: شاپنگ | خریداری | kharidari | khareedari
suit: سوٹ
haircut: بال کٹوائے | حجامت | نائی | baal katwaye | hajamat
family: بچوں | بچے | خاندان | bachon | bachay | bachche
gift: تحفہ | تحفے | گفٹ | tohfa | tohfay | tohfe
soap: صابن | sabun
rent: کرایہ | کرائے | کرایے | kiraya | kiraye | karaya | kiraaya
furniture: فرنیچر
repair: مرمت | murammat | marammat
plumber: پلمبر
electrician: الیکٹریشن
maid: ماسی | کام والی | maasi
savings: بچت | bachat
committee: کمیٹی | کمیٹی کی قسط | kameti
gold: سونا | سونے کا | sona
movie: فلم | film
party: دعوت | پارٹی | dawat
trip: سیر | sair
office: دفتر | آفس | daftar
salary: تنخواہ | تنخواہیں | tankhwah | tankhah | tankha | tankhuwah
staff: ملازم | ملازمین | mulazim | mulazmeen
stock: اسٹاک | سٹاک | مال | maal
paper: کاغذ | kaghaz
printing: پرنٹنگ
delivery: ڈیلیوری | ڈلیوری
business: کاروبار | دکان | karobar | dukaan
personal: ذاتی | zaati
`);

const PHRASES = new Map([
  ...DETAILS.map(([phrase, english]) => [phrase, { english, detail: true }]),
  ...TOPICS.map(([phrase, english]) => [phrase, { english, detail: false }]),
]);
const LONGEST = Math.max(
  ...[...PHRASES.keys()].map(phrase => phrase.split(' ').length),
);

// Small joining words that say nothing about the expense.
const FILLER = new Set(
  (
    'میں نے مجھے پر پہ کا کے کی کو سے تک خرچ خرچہ خرچا خرچے اخراجات کیا کیے کئے ' +
    'کیئے کی کر کرو کریں دیا دیے دیئے دئے دی دو لیا لیے لئے لی ہے ہیں تھا تھے تھی ' +
    'ہوا ہوئے ہوئی گئے گیا گئی اور ادا ادائیگی شامل لکھو لکھیں لکھ درج خریدا ' +
    'خریدے خریدی لگے لگا لگی تاریخ دن ذریعے بذریعہ وہ یہ اس ' +
    'ne par pe pay pah ko kharch kharcha kharche kharchay kiya kiye kia kar karo ' +
    'karein kardiya dia diya diye di liya li lia hai hain tha thi thay hua hue ' +
    'hui huwa gaye gaya aur ada khareeda kharida khareede kharide khareedi ' +
    'kharidi lage laga lagi lagay maine mene mainay tareekh tarikh din zariye'
  ).split(' '),
);

/** Any sign that a Latin-letter sentence is Roman Urdu, not English. */
const ROMAN_SIGNS =
  /\b(ka|ke|ki|ko|ne|kal|aaj|parso|parson|naqad|naqd|rupay|rupaye|rupiya|kiye|kiya|diye|diya|liya|liye|hazar|hazaar|sau|kharch|kharcha|mein|maine|mene|pehle|kiraya|dawai|bijli|sabzi|doodh|dudh|kapray|kapre|tankhwah|roti|gosht)\b/i;

/**
 * { english, own }: the sentence for the parser, and the same sentence in the
 * person's own words with dates, payment words and joining words left out.
 */
export const understandUrdu = transcript => {
  const text = cleanUrdu(transcript);
  const script = hasUrduScript(text);
  if (!script && !ROMAN_SIGNS.test(numbersHint(text))) {
    return { english: text, own: text };
  }

  const words = numbersToDigits(text.split(' '));
  const english = [];
  const own = [];
  for (let i = 0; i < words.length; ) {
    let match = null;
    let length = Math.min(LONGEST, words.length - i);
    for (; length > 0; length -= 1) {
      match = PHRASES.get(
        words
          .slice(i, i + length)
          .join(' ')
          .toLowerCase(),
      );
      if (match) break;
    }
    if (match) {
      english.push(match.english);
      if (!match.detail) own.push(...words.slice(i, i + length));
      i += length;
    } else {
      english.push(words[i]);
      if (!FILLER.has(words[i].toLowerCase())) own.push(words[i]);
      i += 1;
    }
  }

  return {
    english: english
      .join(' ')
      // "5 تاریخ کو" -> "on the 5th"
      .replace(
        /(\d{1,2}) (?:تاریخ|tareekh|tarikh)(?: (?:کو|ko))?/gi,
        'on the $1th',
      ),
    own: own.join(' '),
  };
};

// "paanch sau petrol" has no joining words, but its numbers give it away.
function numbersHint(text) {
  const words = text.split(' ');
  const digits = numbersToDigits(words);
  return digits.length !== words.length || digits.join(' ') !== words.join(' ')
    ? `${text} sau`
    : text;
}
