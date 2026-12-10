/** Age and sex written beside a new line. Confirmed profiles and saved lines stay elsewhere. */

const CN_DIGIT: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

const cnYears = (raw: string): number | undefined => {
  if (!raw || raw.includes('千')) return undefined;
  const hundred = raw.indexOf('百');
  if (hundred >= 0) {
    const hundreds = hundred === 0 ? 1 : CN_DIGIT[raw.slice(0, hundred)];
    const rest = cnYears(raw.slice(hundred + 1));
    return hundreds === undefined ? undefined : hundreds * 100 + (rest || 0);
  }
  const ten = raw.indexOf('十');
  if (ten >= 0) {
    const tens = ten === 0 ? 1 : CN_DIGIT[raw.slice(0, ten)];
    const ones = raw.slice(ten + 1);
    const unit = ones ? CN_DIGIT[ones] : 0;
    return tens === undefined || unit === undefined ? undefined : tens * 10 + unit;
  }
  return raw.length === 1 ? CN_DIGIT[raw] : undefined;
};

const appearanceYears = (apparentAge: string): number | undefined => {
  const years: number[] = [];
  for (const match of apparentAge.matchAll(/(\d+(?:\.\d+)?)\s*(?:多|余|来)?\s*岁/gu)) years.push(Number(match[1]));
  for (const match of apparentAge.matchAll(/([零〇一二两三四五六七八九十百千]+)\s*(?:多|余|来)?\s*岁/gu)) {
    const value = cnYears(match[1]);
    if (value !== undefined) years.push(value);
  }
  return years.find((year) => year >= 0 && year < 100);
};

const ageBand = (apparentAge: string): string => {
  const years = appearanceYears(apparentAge);
  if (years !== undefined) {
    if (years < 12) return '幼年';
    if (years < 18) return '少年';
    if (years <= 35) return '青年';
    if (years <= 55) return '中年';
    return '年长';
  }
  if (/幼年|婴儿|幼儿|孩童|儿童/u.test(apparentAge)) return '幼年';
  if (/少年|少女/u.test(apparentAge)) return '少年';
  if (/青年/u.test(apparentAge)) return '青年';
  if (/中年/u.test(apparentAge)) return '中年';
  if (/年长|老年|花甲/u.test(apparentAge) && !/数百|百岁|千岁|万岁/u.test(apparentAge)) return '年长';
  return '';
};

export const voiceSexWord = (gender: string | undefined): '女性' | '男性' | '' => {
  const value = (gender || '').trim();
  if (!value) return '';
  const female = /女|雌|\bfemale\b|\bwoman\b|\bgirl\b/iu.test(value);
  const male = /男|雄|\bmale\b|\bman\b|\bboy\b/iu.test(value);
  if (female === male) return '';
  return female ? '女性' : '男性';
};

/** Apparent age plus known sex. A lifespan of centuries does not become an old voice. Unknown sex stays blank. */
export const apparentVoiceIdentity = (gender: string | undefined, apparentAge: string | undefined): string => {
  const sex = voiceSexWord(gender);
  if (!sex) return '';
  return `${ageBand((apparentAge || '').trim())}${sex}发声身份`;
};

export const labelOnlyVoice = (value: string): boolean => /^(?:幼年|少年|青年|中年|年长)?(?:女性|男性)发声身份$/u.test(value.trim());

export const statesVoiceSex = (value: string): boolean => /(?:女|男)性发声身份|(?:女|男)声|\b(?:female|male)\s+voice\b|\ba\s+(?:young\s+)?(?:woman|man)\b/iu.test(value);

const voiceSexInText = (value: string): '女性' | '男性' | '' => {
  if (/女性|女声|\bfemale\b|\bwoman\b/iu.test(value)) return '女性';
  if (/男性|男声|\bmale\b|\bman\b/iu.test(value)) return '男性';
  return '';
};

const mannerBesideSex = (value: string): string => value
  .replace(/(?:幼年|少年|青年|中年|年长)?(?:女性|男性)发声身份/gu, '')
  .replace(/(?:女|男)声/gu, '')
  .replace(/^[，,、\s]+|[，,、\s]+$/gu, '')
  .replace(/[，,]{2,}/gu, '，')
  .trim();

const voiceAgeBand = (value: string): string => {
  if (/幼年|婴儿|幼儿|孩童|儿童/u.test(value)) return '幼年';
  if (/少年|少女/u.test(value)) return '少年';
  if (/青年/u.test(value)) return '青年';
  if (/中年/u.test(value)) return '中年';
  if (/高龄|老年|年长|苍老|花甲/u.test(value)) return '年长';
  return '';
};

/** A model age that contradicts the known voice age is not this beat's manner. */
const recastsVoiceAge = (identity: string, spoken: string): boolean => {
  const known = voiceAgeBand(identity);
  const claimed = voiceAgeBand(spoken);
  return Boolean(known && claimed && known !== claimed);
};

const mannerAfterIdentity = (identity: string, spoken: string): string => {
  const manner = mannerBesideSex(spoken);
  if (!manner || recastsVoiceAge(identity, manner) || identity.includes(manner)) return identity;
  return `${identity}，${manner}`;
};

/** A speech id that is exactly one character's name uses that character. Shared titles stay unchanged. */
export const uniqueSpokenNameIds = (speakers: readonly { id: string; name: string }[]): (id: string) => string => {
  const known = new Set(speakers.map((speaker) => speaker.id));
  const byName = new Map<string, string | null>();
  for (const speaker of speakers) {
    const name = speaker.name.trim();
    if (!name) continue;
    const current = byName.get(name);
    byName.set(name, current === undefined || current === speaker.id ? speaker.id : null);
  }
  return (id: string) => known.has(id) ? id : byName.get(id.trim()) || id;
};

/** Known age and sex stay on the line. This beat's manner is attached after them. */
export const combineSpokenVoice = (identity: string, current: string): string => {
  const base = identity.trim();
  const spoken = current.trim();
  if (!base) return spoken;
  if (!spoken || labelOnlyVoice(spoken)) return base;
  if (base.includes(spoken)) return base;
  if (spoken.includes(base)) return spoken;
  const baseSex = voiceSexInText(base);
  const spokenSex = voiceSexInText(spoken);
  if (baseSex && spokenSex && baseSex !== spokenSex) return mannerAfterIdentity(base, spoken);
  if (spokenSex && !baseSex) return spoken;
  if (recastsVoiceAge(base, spoken)) return base;
  if (baseSex && spokenSex) return mannerAfterIdentity(base, spoken);
  return `${base}，${spoken}`;
};

const ENGLISH_VOICE_LABELS: readonly [string, string][] = [
  ['幼年女性发声身份', 'a little girl'],
  ['少年女性发声身份', 'a teenage girl'],
  ['青年女性发声身份', 'a young woman'],
  ['中年女性发声身份', 'a middle-aged woman'],
  ['年长女性发声身份', 'an older woman'],
  ['女性发声身份', 'a woman'],
  ['幼年男性发声身份', 'a little boy'],
  ['少年男性发声身份', 'a teenage boy'],
  ['青年男性发声身份', 'a young man'],
  ['中年男性发声身份', 'a middle-aged man'],
  ['年长男性发声身份', 'an older man'],
  ['男性发声身份', 'a man'],
];

/** English keeps the age and sex already written on the Chinese line. */
export const translatedSpokenVoice = (source: string, translated: string): string => {
  const found = ENGLISH_VOICE_LABELS.find(([label]) => source.includes(label));
  if (!found) return translated;
  const [label, english] = found;
  const text = translated.split(label).join(' ')
    .replace(/[，,、]{2,}/gu, '，')
    .replace(/^[，,、\s]+|[，,、\s]+$/gu, '')
    .replace(/\s{2,}/gu, ' ')
    .trim();
  if (new RegExp(english.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'), 'iu').test(text)) return text;
  const sexPhrase = /\b(?:an older|a middle-aged|a teenage|a little|a young|an|a)\s+(?:woman|man|girl|boy)\b/iu;
  if (sexPhrase.test(text)) return text.replace(sexPhrase, english);
  return text ? `${english}, ${text}` : english;
};

/** New-draft voice text. A saved line that already states sex is left intact. */
export const groundedVoiceDescription = (
  profileText: string, gender: string | undefined, apparentAge: string | undefined, saved: string | undefined,
): string => {
  const sexLine = apparentVoiceIdentity(gender, apparentAge);
  const profile = profileText.trim();
  const prior = (saved || '').trim();
  if (profile) return statesVoiceSex(profile) || !sexLine ? profile : `${sexLine}，${profile}`;
  if (prior && statesVoiceSex(prior)) return prior;
  if (!sexLine) return prior && !labelOnlyVoice(prior) ? prior : '';
  if (prior && !labelOnlyVoice(prior) && !prior.includes(sexLine)) return `${sexLine}，${prior}`;
  return sexLine;
};
