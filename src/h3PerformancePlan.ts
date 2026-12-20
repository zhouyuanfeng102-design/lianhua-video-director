import type {
  H3IdentityBindings, H3IdentityEventBinding, H3PerformanceEvent, H3PerformancePlan,
  H3PerformanceReaction, H3PerformanceVoiceEvent, PromptCharacterParticipation,
} from './types';
import { H3_EXISTING_SOUND_SUMMARY_EN, H3_EXISTING_SOUND_SUMMARY_ZH, renderH3DeliverySections } from './h3DeliverySections';
import { h3TraitPictureLines, renderH3SceneReferenceRetention, renderH3SceneReferenceShots, type H3PictureUse } from './h3TraitPictures';

const object = (value: unknown): value is Record<string, unknown> => value !== null
  && typeof value === 'object' && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');
const optionalString = (value: unknown): boolean => value === undefined || typeof value === 'string';
const optionalTime = (value: unknown): boolean => value === undefined || finite(value);
const optionalStrings = (value: unknown): boolean => value === undefined || strings(value);

const readableReaction = (value: unknown): value is H3PerformanceReaction => object(value)
  && typeof value.characterId === 'string' && typeof value.description === 'string'
  && (value.presence === undefined || value.presence === 'visible' || value.presence === 'offscreen');

export const isH3PerformanceEvent = (value: unknown): value is H3PerformanceEvent => {
  if (!object(value) || typeof value.eventId !== 'string' || !optionalString(value.sourceFact)
    || !optionalTime(value.startSec) || !optionalTime(value.endSec)) return false;
  if (value.kind === 'visual') return typeof value.description === 'string'
    && optionalStrings(value.silentCharacterIds) && optionalString(value.soundDescription);
  if (value.kind !== 'speech' && value.kind !== 'vocal') return false;
  if (!strings(value.speakerCharacterIds) || !optionalStrings(value.listenerCharacterIds)
    || !['on-screen', 'off-screen', 'voiceover', 'inner-voice'].includes(String(value.channel))
    || !optionalString(value.delivery) || !optionalString(value.speakerAction)
    || !(value.reactions === undefined || Array.isArray(value.reactions) && value.reactions.every(readableReaction))) return false;
  if (value.kind === 'vocal') return typeof value.vocalDescription === 'string';
  return typeof value.dialogueId === 'string' && typeof value.text === 'string' && typeof value.language === 'string'
    && (value.continuesFromPreviousShot === undefined || typeof value.continuesFromPreviousShot === 'boolean')
    && (value.continuesInNextShot === undefined || typeof value.continuesInNextShot === 'boolean');
};

/** Read optional transport data only. An absent/unknown shape takes the old
 * compatible path; no content judgement, rejection, repair or model call. */
export const parseH3PerformancePlan = (value: unknown): H3PerformancePlan | undefined => {
  if (!object(value) || value.version !== 1 || !['shot', 'clip'].includes(String(value.timeBase))
    || !(value.descriptionLanguage === undefined || value.descriptionLanguage === 'zh' || value.descriptionLanguage === 'en')
    || !optionalString(value.preamble) || !optionalString(value.summary) || !optionalString(value.retentionAnalysis)
    || typeof value.overallSoundscape !== 'string' || typeof value.nonDiegeticMusic !== 'string'
    || !Array.isArray(value.shots) || !value.shots.length) return undefined;
  if (value.characters !== undefined && (!Array.isArray(value.characters) || !value.characters.every((entry) => object(entry)
    && typeof entry.characterId === 'string' && optionalString(entry.visualDescription)
    && optionalString(entry.name) && (entry.presence === undefined || entry.presence === 'visible' || entry.presence === 'offscreen')
    && optionalString(entry.voiceDescription)))) return undefined;
  if (!value.shots.every((shot) => object(shot) && finite(shot.shotIndex) && finite(shot.startSec)
    && typeof shot.visualDescription === 'string' && Array.isArray(shot.events) && shot.events.every(isH3PerformanceEvent))) return undefined;
  return normalizeH3PerformancePlan(value as unknown as H3PerformancePlan);
};

const copyEvent = (event: H3PerformanceEvent, offset: number): H3PerformanceEvent => ({
  ...event,
  ...(event.startSec !== undefined ? { startSec: Number((event.startSec + offset).toFixed(6)) } : {}),
  ...(event.endSec !== undefined ? { endSec: Number((event.endSec + offset).toFixed(6)) } : {}),
  ...(event.kind === 'visual'
    ? { ...(event.silentCharacterIds ? { silentCharacterIds: [...event.silentCharacterIds] } : {}) }
    : { speakerCharacterIds: [...event.speakerCharacterIds],
      ...(event.listenerCharacterIds ? { listenerCharacterIds: [...event.listenerCharacterIds] } : {}),
      ...(event.reactions ? { reactions: event.reactions.map((reaction) => ({ ...reaction })) } : {}) }),
});

/** A declared shot clock is converted once; a saved clip clock is idempotent.
 * No number is parsed from prose and no historical prompt is rewritten. */
export const normalizeH3PerformancePlan = (plan: H3PerformancePlan): H3PerformancePlan => ({
  ...plan, timeBase: 'clip',
  ...(plan.characters ? { characters: plan.characters.map((entry) => ({ ...entry })) } : {}),
  shots: plan.shots.map((shot) => ({ ...shot,
    events: shot.events.map((event) => copyEvent(event, plan.timeBase === 'shot' ? shot.startSec : 0)),
  })),
});

/** Source order breaks equal-time ties, including explicitly simultaneous
 * speakers. Visual subjects and uploaded pictures do not participate. */
export const h3PerformanceSpeakerTokens = (source: H3PerformancePlan): Map<string, string> => {
  const plan = normalizeH3PerformancePlan(source);
  const events = plan.shots.flatMap((shot) => shot.events.map((event) => ({ event, time: event.startSec ?? shot.startSec })))
    .filter((entry): entry is { event: Exclude<H3PerformanceEvent, { kind: 'visual' }>; time: number } => entry.event.kind !== 'visual')
    .sort((left, right) => left.time - right.time);
  const speakers = new Map<string, string>();
  events.forEach(({ event }) => event.speakerCharacterIds.forEach((id) => {
    if (!speakers.has(id)) speakers.set(id, `(S${speakers.size + 1})`);
  }));
  return speakers;
};

export interface RenderH3PerformancePlanInput {
  plan: H3PerformancePlan;
  characters: H3IdentityBindings['characters'];
  participation?: PromptCharacterParticipation;
  language: 'zh' | 'en';
  audioMode?: string;
  mode?: 'integrated' | 'full-reference';
  subjectTokens?: ReadonlyMap<string, string>;
  characterPictures?: ReadonlyMap<string, readonly number[]>;
  /** Only explicitly authored audio references, independent of picture slots. */
  characterAudio?: ReadonlyMap<string, readonly number[]>;
  pictureUses?: readonly H3PictureUse[];
  /** Keep a score only when this request asked for one, or a repair must
   * retain a score already confirmed in the source prompt. */
  keepScore?: boolean;
  /** Extra non-character definitions only. Character definitions and their
   * anchors are emitted from the paired plan by this renderer. */
  subjectDefinitions?: string;
  /** Selected picture style only. Director category is not a picture style. */
  pictureStyle?: string;
  /** Fixed clip length used by the official first/last-frame alignment line. */
  durationSec?: number;
  /** A separately authored speech schedule already uses the clip clock. */
  preserveSpeechTiming?: boolean;
  summary?: string;
  retentionAnalysis?: string;
}

export interface RenderH3PerformancePlanResult {
  prompt: string;
  body: string;
  plan: H3PerformancePlan;
  speakerTokens: Map<string, string>;
  characters: H3IdentityBindings['characters'];
  events: H3IdentityEventBinding[];
}

const unique = <T,>(values: readonly T[]): T[] => [...new Set(values)];
const seconds = (value: number): string => value.toFixed(2);
const cutTime = (value: number): string => {
  const milliseconds = Math.round(value * 1000);
  const minutes = Math.floor(milliseconds / 60000);
  return `${String(minutes).padStart(2, '0')}:${((milliseconds % 60000) / 1000).toFixed(3).padStart(6, '0')}`;
};
const dialogueLanguageTag = (value: string): string => {
  const token = value.trim();
  if (/^(chinese|zh|zh-cn|中文)$/iu.test(token)) return 'Chinese';
  if (/^(english|en|英文|英语)$/iu.test(token)) return 'English';
  return token || 'Chinese';
};

/** Canonicalize H3 language labels without touching source-authored dialogue. */
export const normalizeH3DialogueLanguageTags = (prompt: string): string => prompt.replace(
  /(<d>\s*)\[([^\]\r\n]+)\]/giu,
  (match, prefix: string, value: string) => {
    if (/^(?:chinese|zh|zh-cn|中文)$/iu.test(value.trim())) return `${prefix}[Chinese]`;
    if (/^(?:english|en|英文|英语)$/iu.test(value.trim())) return `${prefix}[English]`;
    return match;
  },
);
/** Garment words in a style line are read as clothes on the body. */
export const pictureStyleWithoutWardrobe = (value: string): string => value
 .replace(/(?:轻薄)?(?:修仙)?衣衫半透光与?/gu, '')
 .replace(/(?:thin\s+translucent\s+)?cultivation\s+robes?(?:\s+and\s+)?/giu, '')
 .replace(/[、，,]{2,}/gu, '、')
 .replace(/\s{2,}/gu, ' ')
 .trim();

/** Drop shot clauses already printed in 人物身份. A clause with any new fact stays. */
export const omitIdentityAlreadyWritten = (
  shot: string,
  identities: readonly { name?: string; visualDescription?: string }[],
): string => {
  const sources = identities.map((item) => (item.visualDescription || '').trim()).filter((text) => text.length >= 8);
  if (!sources.length || !shot.trim()) return shot;
  const names = identities.map((item) => (item.name || '').trim()).filter((name) => name.length >= 2)
   .sort((left, right) => right.length - left.length);
  const covered = (clause: string): boolean => {
    const text = clause.replace(/^[，,、；;\s]+|[，,、；;。！？!?\s]+$/gu, '').trim();
    return text.length >= 4 && sources.some((source) => source.includes(text));
  };
  return shot.split(/(?<=[。！？!?])/u).flatMap((sentence) => {
    const parts = sentence.split(/(?<=[，,、；;])/u);
    const kept = parts.filter((part) => !covered(part));
    if (kept.length === parts.length) return [sentence];
    const meaningful = kept.filter((part) => {
      const text = part.replace(/^[，,、；;\s]+|[，,、；;。！？!?\s]+$/gu, '').trim();
      return text.length >= 4 && !names.includes(text);
    });
    if (!meaningful.length) return [];
    const residue = meaningful.join('')
     .replace(/^[，,、；;\s]+/u, '')
     .replace(/[，,、；;]{2,}/gu, '，')
     .trim();
    if (!residue) return [];
    const substance = names.reduce((text, name) => text.split(name).join(''), residue).replace(/[，,、；;。！？!?\s]/gu, '');
    return substance.length >= 4 ? [residue] : [];
  }).join('');
};

/** Color, material, light and texture only. A custom name with no such clauses stays whole. */
export const h3PictureStyleLine = (value: string | undefined, en: boolean): string => {
  const raw = pictureStyleWithoutWardrobe((value || '').trim().replace(/^(?:画面风格|视觉风格|Picture style)\s*[:：]\s*/u, ''));
  if (!raw) return '';
  const parts = raw.split(/[；;]/u).map((part) => part.trim()).filter(Boolean);
  const kept = parts.filter((part) => /^(?:色彩|材质|光影|质感)\s*[:：]/u.test(part));
  const body = (kept.length ? kept.join('；') : raw).replace(/[。．]\s*$/u, '');
  return en ? `Picture style: ${body}.` : `画面风格：${body}。`;
};
const quoteVisibleText = (text: string): string => text.replace(/<d>[\s\S]*?<\/d>/gu, (block) => `\u0000${block}\u0000`)
 .replace(/(招牌|标牌|字幕|霓虹字?|横幅|标签)([^。\n]{0,16}?)[「『“"]([^」』”"]+)[」』”"]/gu, '$1$2"$3"')
 .replace(/(招牌|标牌|字幕|霓虹字?|横幅|标签)\s*[:：]\s*([^"。\n]{1,24})/gu, '$1: "$2"')
 .replace(/\u0000(<d>[\s\S]*?<\/d>)\u0000/gu, '$1');
const scoreMention = /配乐|背景音乐|非叙事音乐|音乐|伴奏|鼓点|旋律|配器|乐器|节拍|弦乐|钢琴|吉他|BGM|underscore|soundtrack|non-diegetic|\bpiano\b|\bviolin\b|\bstrings\b|\borchestra\b|\bguitar\b|\bscore\b|\bmusic\b|no music|no bgm|不要配乐|禁止配乐|不要背景音乐|without music|without a score|without bgm/iu;
const denialMusic = (value: string): boolean => {
  const compact = value.trim().replace(/[。.\s]/gu, '');
  if (!compact) return true;
  if (/^(?:n\/a|none|无|无配乐|无背景音乐|silence|nomusic|nobgm|不要配乐|禁止配乐|不要背景音乐)$/iu.test(compact)) return true;
  return /不要配乐|禁止配乐|不要背景音乐|无配乐|no music|no bgm/iu.test(value) && !/钢琴|弦乐|piano|violin|配器|旋律/iu.test(value);
};
/** A saved line is a score only when it names music and is not a refusal. */
export const h3KeepsScore = (value: string | undefined): boolean => {
  const text = (value || '').trim();
  return Boolean(text) && !denialMusic(text) && scoreMention.test(text);
};
/** User wording in this request. Style, category and story mood do not count. */
export const h3MusicRequested = (value: string | undefined): boolean => {
  const text = value || '';
  if (/不要配乐|禁止配乐|无配乐|不要背景音乐|no music|no bgm/iu.test(text)) return false;
  return /配乐|背景音乐|\bBGM\b|配器/u.test(text);
};
const musicLine = (value: string | undefined): string => (value || '').trim() || 'N/A';
const sentence = (text: string, language: 'zh' | 'en'): string => {
  const body = text.trim();
  return !body || /[.!?。！？：:;；]$/u.test(body) ? body : `${body}${language === 'en' ? '.' : '。'}`;
};

/** Identity anchors are metadata locators, not repeated scene prose. Keep the
 * first authored occurrence and remove later exact copies emitted by a model
 * or carried in an older definitions block. */
const deduplicateIdentityAnchors = (prompt: string, anchors: readonly string[]): string => {
  let result = prompt;
  for (const anchor of anchors) {
    if (!anchor) continue;
    const positions: number[] = [];
    let at = result.indexOf(anchor);
    while (at >= 0) {
      positions.push(at);
      at = result.indexOf(anchor, at + anchor.length);
    }
    for (const start of positions.slice(1).sort((left, right) => right - left)) {
      result = result.slice(0, start) + result.slice(start + anchor.length);
    }
  }
  return result;
};

/** Apply the adopted shot casting to reference duties without replacing custom instructions. */
export function scopeH3CharacterReferences(
  source: string,
  characters: ReadonlyArray<{ characterId: string; subjectToken?: string; name: string }>,
  participation: PromptCharacterParticipation | undefined,
  language: 'zh' | 'en',
): string {
  if (!participation) return source;
  const lines = source ? source.split(/\r?\n/u) : [];
  for (const { characterId, subjectToken, name } of characters) {
    if (!subjectToken) continue;
    const records = participation.characters.filter((person) => person.characterId === characterId);
    if (!records.length) continue;
    const seen = unique(records.filter((person) => person.presence === 'visible').map((person) => person.shotIndex))
     .sort((a, b) => a - b).map((index) => `[Shot ${index}]`);
    const scope = language === 'en'
      ? (seen.length ? ` (appears in ${seen.join(', ')})` : ' (voice or mention only)')
      : (seen.length ? `（出现在 ${seen.join('、')}）` : '（仅作为声源或被提及）');
    const at = lines.findIndex((line) => line.trimStart().startsWith(subjectToken));
    if (at < 0) lines.push(`${subjectToken}${scope}: fully_preserved - ${name}.`);
    else {
      const remainder = lines[at].trimStart().slice(subjectToken.length)
       .replace(/^\s*(?:\((?:appears in|voice or mention only|defined for visual consistency)[^)]*\)|（(?:出现在|仅作为声源或被提及)[^）]*）|appears in\s+\[Shot \d+\](?:\s*(?:、|,|and)\s*\[Shot \d+\])*)/u, '');
      lines[at] = subjectToken + scope + remainder;
    }
  }
  return lines.join('\n');
}

/** Construct only adopted visual performance and authored voice events. It
 * never merges the preceding free-text H3 back into this new body. */
export const renderH3PerformancePlan = (input: RenderH3PerformancePlanInput): RenderH3PerformancePlanResult => {
  const plan = normalizeH3PerformancePlan(input.plan);
  const language = input.language;
  plan.descriptionLanguage = language;
  const en = language === 'en';
  const authored = (text: string): string => text;
  const spokenLines = plan.shots.flatMap((shot) => shot.events.flatMap((event) => event.kind === 'speech' ? [event.text.trim()] : []));
  let soundscape = plan.overallSoundscape;
  for (const line of spokenLines) if (line.length >= 2) soundscape = soundscape.split(line).join('');
  soundscape = soundscape.replace(/<d>[\s\S]*?<\/d>/gu, '').replace(/台词\s*[:：]\s*无|Dialogue:\s*none/giu, '').replace(/[ \t]{2,}/gu, ' ').trim();
  plan.overallSoundscape = soundscape || (input.audioMode === 'none' ? 'N/A'
    : en ? H3_EXISTING_SOUND_SUMMARY_EN : H3_EXISTING_SOUND_SUMMARY_ZH);
  plan.nonDiegeticMusic = musicLine(plan.nonDiegeticMusic);
  const canAdjustTiming = (event: H3PerformanceEvent) => !input.preserveSpeechTiming || event.kind !== 'speech';
  const shiftEvent = (event: H3PerformanceEvent, offset: number) => {
    if (event.startSec !== undefined) event.startSec = Number((event.startSec + offset).toFixed(3));
    if (event.endSec !== undefined) event.endSec = Number((event.endSec + offset).toFixed(3));
  };
  // A shot clock that was left unmarked still starts near zero. Adding the cut
  // once keeps the later lines after the earlier ones. Repacking only the lines
  // that fall before the cut leaves the later shot-local numbers in place, and
  // those numbers then overlap the lines that were moved to the cut.
  const usesShotClock = (starts: number[], windowStart: number) => {
    if (!(windowStart > 0.001) || !starts.length) return false;
    const earliest = Math.min(...starts);
    return windowStart - earliest > Math.max(0.5, windowStart / 2);
  };
  plan.shots.forEach((shot, index) => {
    const windowStart = shot.startSec;
    const windowEnd = plan.shots[index + 1]?.startSec;
    const adjustable = shot.events.filter((event) => canAdjustTiming(event) && (event.startSec !== undefined || event.endSec !== undefined));
    if (usesShotClock(adjustable.map((event) => event.startSec ?? windowStart), windowStart)) {
      adjustable.forEach((event) => shiftEvent(event, windowStart));
      return;
    }
    const timed = adjustable.filter((event) => (event.startSec ?? windowStart) < windowStart - 0.001);
    if (timed.length) {
      const spans = timed.map((event) => Math.max(0.4, (event.endSec ?? event.startSec ?? windowStart) - (event.startSec ?? windowStart)));
      const available = windowEnd !== undefined ? Math.max(0.4 * timed.length, windowEnd - windowStart) : spans.reduce((sum, span) => sum + span, 0);
      const total = spans.reduce((sum, span) => sum + span, 0) || available;
      const scale = total > available ? available / total : 1;
      let cursor = windowStart;
      timed.forEach((event, eventIndex) => {
        const length = Math.max(0.2, spans[eventIndex] * scale);
        const end = windowEnd === undefined ? cursor + length : Math.min(windowEnd, cursor + length);
        event.startSec = Number(cursor.toFixed(3));
        event.endSec = Number(end.toFixed(3));
        cursor = event.endSec;
      });
    }
  });
  const fullReference = input.mode === 'full-reference';
  const speakerTokens = h3PerformanceSpeakerTokens(plan);
  const entries = new Map(input.characters.map((entry) => [entry.characterId, entry]));
  const descriptions = new Map((plan.characters || []).map((entry) => [entry.characterId, entry]));
  const offscreenOnly = (id: string) => {
    const recorded = input.participation?.characters.filter((person) => person.characterId === id);
    if (recorded?.length) return recorded.every((person) => person.presence !== 'visible');
    return descriptions.get(id)?.presence === 'offscreen';
  };
  const subjects = new Map<string, string>();
  const usedSubjects = new Set([
    ...[...(input.subjectDefinitions || '').matchAll(/<Subject\s+(\d+)>/gu)].map((match) => Number(match[1])),
    ...input.characters.flatMap((entry) => {
      const token = input.subjectTokens?.get(entry.characterId) || entry.subjectToken;
      const number = token?.match(/<Subject\s+(\d+)>/u)?.[1];
      return number ? [Number(number)] : [];
    }),
  ]);
  if (fullReference) input.characters.forEach((entry) => {
    const explicit = input.subjectTokens?.get(entry.characterId) || entry.subjectToken;
    const offscreen = offscreenOnly(entry.characterId);
    if (offscreen) {
      if (explicit) subjects.set(entry.characterId, explicit);
      return;
    }
    {
      let number = 1;
      while (usedSubjects.has(number)) number += 1;
      const subject = explicit || `<Subject ${number}>`;
      if (!explicit) usedSubjects.add(number);
      subjects.set(entry.characterId, subject);
    }
  });
  const name = (id: string): string => entries.get(id)?.name || descriptions.get(id)?.name
    || (speakerTokens.has(id) ? (en ? 'The declared voice source' : '已声明声源') : (en ? 'The declared character' : '已声明人物'));
  const label = (id: string): string => `${subjects.get(id) ? `${subjects.get(id)} ` : ''}${name(id)}`;
  const names = (ids: readonly string[]): string => unique(ids).map(label).join(en ? ' and ' : '与');
  const voiceLabel = (ids: readonly string[]): string => {
    const tokens = unique(ids).map((id) => speakerTokens.get(id)).filter((token): token is string => Boolean(token));
    return `${names(ids)}${tokens.length ? ` (${tokens.map((token) => token.slice(1, -1)).join(',')})` : ''}`;
  };
  const time = (event: H3PerformanceEvent): string => {
    if (event.startSec !== undefined && event.endSec !== undefined) return en
      ? `From ${seconds(event.startSec)} to ${seconds(event.endSec)} seconds of this clip, `
      : `本段${seconds(event.startSec)}–${seconds(event.endSec)}秒，`;
    if (event.startSec !== undefined) return en ? `At ${seconds(event.startSec)} seconds of this clip, ` : `本段${seconds(event.startSec)}秒，`;
    if (event.endSec !== undefined) return en ? `Until ${seconds(event.endSec)} seconds of this clip, ` : `至本段${seconds(event.endSec)}秒，`;
    return '';
  };
  const renderedCharacters = input.characters.map((entry) => {
    const { speakerToken: _oldVoice, subjectToken: _oldSubject, referenceAnchor: _oldAnchor, ...identity } = entry;
    const offscreenPresence = offscreenOnly(entry.characterId);
    const description = offscreenPresence ? '' : authored((descriptions.get(entry.characterId)?.visualDescription || '').replace(/\s*\(S\d+(?:\s*,\s*S\d+)*\)/gu, '').trim());
    const speakerToken = speakerTokens.get(entry.characterId);
    const pictures = input.characterPictures?.get(entry.characterId) || [];
    const pictureText = pictures.map((number) => {
      const owners = input.characters.filter((person) => person.name && (input.characterPictures?.get(person.characterId) || []).includes(number));
      return owners.length > 1 ? (en ? `<Picture ${number}> shows ${entry.name}` : `<Picture ${number}>里的${entry.name}`) : `<Picture ${number}>`;
    }).join(', ');
    const audio = input.characterAudio?.get(entry.characterId) || [];
    const audioText = offscreenPresence && audio.length ? `${en ? ', referenced from ' : '，声音参考为'}${audio.map((number) => `<Audio ${number}>`).join(', ')}` : '';
    const voiceOnly = offscreenPresence
      ? sentence(`${subjects.has(entry.characterId) ? `${subjects.get(entry.characterId)} ${en ? 'is the voice of' : '是'}` : (en ? 'Voice identity:' : '声音身份：')} ${entry.name}${audioText}${en ? ', remaining outside the frame' : '，留在画面外'}`, language)
      : '';
    const referenceAnchor = voiceOnly || (fullReference && subjects.has(entry.characterId)
      ? sentence(`${subjects.get(entry.characterId)} ${en ? 'is' : '是'} ${entry.name}${pictureText ? `${en ? ', whose face and clothes come from ' : '，脸和衣服来自'}${pictureText}` : ''}${description ? `${en ? ': ' : '：'}${description}` : ''}`, language)
      : sentence(`${en ? 'Identity' : '人物身份'}: ${entry.name}${description ? `${en ? ': ' : '：'}${description}` : ''}`, language));
    return { ...identity, ...(subjects.has(entry.characterId) ? { subjectToken: subjects.get(entry.characterId)! } : {}),
      ...(speakerToken ? { speakerToken } : {}), referenceAnchor };
  });
  const events: H3IdentityEventBinding[] = [];

  type Shot = H3PerformancePlan['shots'][number];
  const visibleShots = new Map<string, number[]>();
  for (const entry of renderedCharacters) {
    const shots = plan.shots.filter((shot) => {
      const recorded = input.participation?.characters.filter((person) =>
        person.characterId === entry.characterId && person.shotIndex === shot.shotIndex);
      if (recorded?.length) return recorded.some((person) => person.presence === 'visible');
      if (offscreenOnly(entry.characterId)) return false;
      const voiceEvents = shot.events.filter((event) => event.kind !== 'visual');
      if (voiceEvents.some((event) => event.channel === 'on-screen' && event.speakerCharacterIds.includes(entry.characterId)
        || event.reactions?.some((reaction) => reaction.characterId === entry.characterId && reaction.presence === 'visible'))) return true;
      if (voiceEvents.some((event) => event.channel === 'off-screen' && event.speakerCharacterIds.includes(entry.characterId))) return false;
      // Older documents can only locate a visual identity from their adopted visual prose.
      return Boolean(entry.name && (shot.visualDescription.includes(entry.name)
        || shot.events.some((event) => event.kind === 'visual' && event.description.includes(entry.name))));
    });
    visibleShots.set(entry.characterId, shots.map((shot) => shot.shotIndex));
  }
  const visible = (shot: Shot, id: string) => visibleShots.get(id)?.includes(shot.shotIndex) === true;
  const visibleDuring = (shot: Shot, event: Pick<H3PerformanceEvent, 'startSec' | 'endSec'>, id: string) => visible(shot, id)
    && !shot.events.some((other) => other.kind !== 'visual' && other.channel === 'off-screen'
      && other.speakerCharacterIds.includes(id)
      && (other.startSec ?? shot.startSec) < (event.endSec ?? Infinity)
      && (event.startSec ?? shot.startSec) < (other.endSec ?? Infinity));
  const reactions = (event: H3PerformanceVoiceEvent, speaking: ReadonlySet<string>, shot: Shot): string[] => {
    const output: string[] = [];
    const listeners = unique(event.listenerCharacterIds || []).filter((id) => !speaking.has(id));
    for (const id of listeners) {
      const reaction = event.reactions?.find((item) => item.characterId === id);
      const inFrame = visibleDuring(shot, event, id) && reaction?.presence !== 'offscreen';
      const noLip = inFrame && reaction?.presence === 'visible'
        ? (en ? ', with no speaking lip movement' : '，没有说话口型') : '';
      if (inFrame) output.push(en ? `${label(id)} listens without speaking${noLip}.` : `${label(id)}保持倾听、不发话${noLip}。`);
    }
    for (const reaction of event.reactions || []) {
      if (!reaction.description.trim()) continue;
      if (reaction.presence === 'offscreen') {
        output.push(sentence(`${en ? 'Off-screen, ' : '在画外，'}${reaction.description}`, language));
        continue;
      }
      if (!visibleDuring(shot, event, reaction.characterId)) continue;
      const speaker = speaking.has(reaction.characterId);
      const state = speaker ? '' : (en ? ' remains silent' : '保持静默');
      output.push(sentence(`${label(reaction.characterId)}${state}: ${reaction.description}`, language));
    }
    return output;
  };
  const voicePreface = (ids: readonly string[]): string => {
    const voices = unique(ids).map((id) => descriptions.get(id)?.voiceDescription?.trim()).filter((value): value is string => Boolean(value));
    const audio = unique(ids).flatMap((id) => input.characterAudio?.get(id) || []);
    const voice = voices.length ? (en ? `, ${voices.join(' and ')}` : `，${voices.join('、')}`) : '';
    const heard = audio.length ? (en ? `, with the voice referenced from ${audio.map((number) => `<Audio ${number}>`).join(', ')}` : `，声音参考为${audio.map((number) => `<Audio ${number}>`).join('、')}`) : '';
    return `${voice}${heard}`;
  };
  const joinSpoken = (parts: string[]): string => parts.reduce((acc, part, index) => {
    if (!index) return part;
    const prev = parts[index - 1];
    const afterLine = prev.endsWith('</d>');
    if (afterLine) return `${acc}\n${part}`;
    if (en) return `${acc} ${part}`;
    return `${acc}${part}`;
  }, '');
  const renderEvent = (event: H3PerformanceEvent, shot: H3PerformancePlan['shots'][number]): string => {
    const output: string[] = [];
    const speaking = new Set(shot.events.flatMap((other) =>
      other.kind === 'speech' && other.channel === 'on-screen' && (other.startSec ?? shot.startSec) < (event.endSec ?? Infinity)
        && (event.startSec ?? shot.startSec) < (other.endSec ?? Infinity)
        ? other.speakerCharacterIds : []));
    if (event.kind === 'visual') {
      const declaredSilent = unique(event.silentCharacterIds || [])
       .filter((id) => entries.has(id) || descriptions.get(id)?.name);
      const wordless = (performers: string, count: number) => en
        ? `${performers} ${count === 1 ? 'remains' : 'remain'} wordless during this action.`
        : `${performers}在这个动作中保持无言。`;
      // Some authors repeat the renderer's own silence sentence in the action
      // prose. Serialize that exact structured declaration only once.
      const description = declaredSilent.length
        ? [names(declaredSilent), declaredSilent.map(name).join(en ? ' and ' : '与')]
         .reduce((text, actors) => text.split(wordless(actors, declaredSilent.length)).join('').trim(), event.description)
        : event.description;
      if (description.trim()) output.push(sentence(time(event) + description, language));
      const silentActors = declaredSilent.filter((id) => visibleDuring(shot, event, id) && !speaking.has(id));
      if (silentActors.length && !/<d>/u.test(event.description)) {
        const timing = output.length ? '' : time(event);
        output.push(timing + wordless(names(silentActors), silentActors.length));
      }
      if (event.soundDescription?.trim()) output.push(sentence(event.soundDescription, language));
      const rendered = output.join(en ? ' ' : '');
      events.push({ eventId: event.eventId, kind: 'action', referenceAnchor: rendered });
      return rendered;
    }

    // Overlapping off-screen voices still count as speakers for audio roles.
    for (const other of shot.events) {
      if (other.kind !== 'speech' || (other.startSec ?? shot.startSec) >= (event.endSec ?? Infinity)
        || (event.startSec ?? shot.startSec) >= (other.endSec ?? Infinity)) continue;
      for (const id of other.speakerCharacterIds) speaking.add(id);
    }
    const narration = event.channel === 'voiceover';
    const unseen = narration || event.channel === 'off-screen' || event.channel === 'inner-voice';
    const spokenNames = (ids: readonly string[]): string => {
      const tokens = unique(ids).map((id) => speakerTokens.get(id)).filter((token): token is string => Boolean(token));
      const who = unique(ids).map(name).join(en ? ' and ' : '与');
      return `${who}${tokens.length ? ` (${tokens.map((token) => token.slice(1, -1)).join(',')})` : ''}`;
    };
    const speakers = unseen && event.channel !== 'off-screen'
      ? spokenNames(event.speakerCharacterIds) : voiceLabel(event.speakerCharacterIds);
    const inner = event.channel === 'inner-voice';
    const verb = event.channel === 'off-screen' ? (en ? 'says from off-screen' : '从画外说')
      : en ? (narration || inner) ? 'says in an off-screen voiceover' : 'says'
        : narration ? '以画外旁白说' : inner ? '在脑海中说' : '说';
    if (event.kind === 'speech') {
      const dialogue = `<d>[${dialogueLanguageTag(event.language)}] ${event.continuesFromPreviousShot ? '<scenetrans>' : ''}${event.text}${event.continuesInNextShot ? '<scenetrans>' : ''}</d>`;
      const preface = voicePreface(event.speakerCharacterIds);
      const comma = preface ? (en ? ',' : '，') : '';
      output.push(`${time(event)}${speakers}${preface}${comma}${en ? ` ${verb}: ` : `${verb}：`}${dialogue}`);
      if (narration || inner) {
        const faces = unique([...event.speakerCharacterIds, ...[...visibleShots.keys()]])
          .filter((id) => visible(shot, id));
        if (faces.length) output.push(en
          ? `On screen, ${faces.map(name).join(' and ')}'s lips remain completely closed.`
          : `画面里${faces.map(name).join('与')}的嘴唇保持闭合。`);
      }
    } else {
      const position = event.channel === 'on-screen' ? (en ? 'on-screen' : '画内') : (en ? 'off-screen' : '画外');
      const vocal = authored(event.vocalDescription || '');
      if (vocal) output.push(sentence(`${time(event)}${speakers}${en ? ` makes the authored ${position} non-verbal vocal sound` : `发出原定${position}非语言人声`}: ${vocal}`, language));
    }
    if (event.delivery?.trim()) {
      const delivery = authored(event.delivery);
      if (delivery) output.push(sentence(delivery, language));
    }
    if ((!unseen || event.channel === 'off-screen') && event.speakerAction?.trim()) {
      const action = authored(event.speakerAction);
      if (action) output.push(sentence(event.channel === 'off-screen'
        ? (en ? `Outside the frame, ${action}` : `镜头外，${action}`) : action, language));
    }
    for (const id of event.speakerCharacterIds) speaking.add(id);
    output.push(...reactions(event, speaking, shot));
    const speakerFaceHidden = /脸朝下|后脑朝向镜头|后脑对着镜头|back of the head/u.test(shot.visualDescription || '');
    if (event.kind === 'speech' && !unseen && !speakerFaceHidden) {
      const others = [...visibleShots.keys()].filter((id) => visibleDuring(shot, event, id) && !speaking.has(id));
      if (others.length) {
        const speakerMouth = names(event.speakerCharacterIds);
        output.push(en
          ? `The mouth shapes of this line remain on the mouth of ${speakerMouth}.`
          : `这一句的口型留在${speakerMouth}的嘴上。`);
        for (const id of others) {
          output.push(en ? `${label(id)}'s mouth remains closed.` : `${label(id)}的嘴保持闭合。`);
        }
      }
    }
    const rendered = joinSpoken(output);
    events.push({ eventId: event.eventId, kind: 'dialogue', ...(event.kind === 'speech' ? { dialogueId: event.dialogueId } : {}),
      ...(event.speakerCharacterIds.length === 1 ? { speakerCharacterId: event.speakerCharacterIds[0] } : {}),
      ...(event.listenerCharacterIds ? { listenerCharacterIds: [...event.listenerCharacterIds] } : {}), referenceAnchor: rendered });
    return rendered;
  };

  const voiceOnlyDefinitions = (plan.characters || []).filter((entry) => !entries.has(entry.characterId) && speakerTokens.has(entry.characterId))
    .map((entry) => {
      const audio = input.characterAudio?.get(entry.characterId) || [];
      return sentence(`${en ? 'Voice identity' : '声音身份'}: ${name(entry.characterId)}${audio.length ? `${en ? ', referenced from ' : '，声音参考为'}${audio.map((number) => `<Audio ${number}>`).join(', ')}` : ''}`, language);
    });
  const preamble = authored(plan.preamble?.trim() || '');
  const identityShotIndex = new Map<string, number>();
  if (!fullReference) {
    for (const entry of renderedCharacters) {
      const found = plan.shots.findIndex((shot) => visible(shot, entry.characterId));
      if (found >= 0) identityShotIndex.set(entry.characterId, found);
      else if (offscreenOnly(entry.characterId)) {
        const heard = plan.shots.findIndex((shot) => shot.events.some((event) =>
          event.kind !== 'visual' && event.speakerCharacterIds.includes(entry.characterId)));
        if (heard >= 0) identityShotIndex.set(entry.characterId, heard);
      }
    }
  }
  const clipEnd = Number.isFinite(input.durationSec) && (input.durationSec || 0) > 0 ? Number(input.durationSec) : undefined;
  if (clipEnd) {
    const timedEvents = plan.shots.flatMap((shot) => shot.events.filter((event) =>
      canAdjustTiming(event) && (event.startSec !== undefined || event.endSec !== undefined)));
    const lastSpoken = Math.max(0,...timedEvents.map((event) => event.endSec ?? event.startSec ?? 0));
    if (lastSpoken > clipEnd + 0.001) {
      const scale = clipEnd / lastSpoken;
      for (const event of timedEvents) {
        if (event.startSec !== undefined) event.startSec = Number((event.startSec * scale).toFixed(3));
        if (event.endSec !== undefined) event.endSec = Number((Math.min(clipEnd, event.endSec * scale)).toFixed(3));
      }
      for (const shot of plan.shots) {
        shot.visualDescription = shot.visualDescription
         .replace(/本段\s*(\d+(?:\.\d+)?)\s*[–\-到至]\s*(\d+(?:\.\d+)?)\s*秒/gu, (_whole, startText, endText) => {
            const from = Math.min(clipEnd, Number(startText) * scale);
            const to = Math.min(clipEnd, Number(endText) * scale);
            return `本段${from.toFixed(2)}–${to.toFixed(2)}秒`;
          })
         .replace(/From\s+(\d+(?:\.\d+)?)\s+to\s+(\d+(?:\.\d+)?)\s+seconds of this clip/giu, (_whole, startText, endText) => {
            const from = Math.min(clipEnd, Number(startText) * scale);
            const to = Math.min(clipEnd, Number(endText) * scale);
            return `From ${from.toFixed(2)} to ${to.toFixed(2)} seconds of this clip`;
          });
      }
    }
  }
  plan.shots.forEach((shot, index) => {
    const windowStart = shot.startSec;
    const windowEnd = plan.shots[index + 1]?.startSec;
    let proseCursor = windowStart;
    const proseStarts = [...shot.visualDescription.matchAll(/本段\s*(\d+(?:\.\d+)?)\s*[–\-到至]\s*\d+(?:\.\d+)?\s*秒|From\s+(\d+(?:\.\d+)?)\s+to\s+\d+(?:\.\d+)?\s+seconds of this clip/giu)]
      .map((match) => Number(match[1] ?? match[2]));
    const shiftProse = usesShotClock(proseStarts, windowStart);
    const moveRange = (startText: string, endText: string, write: (from: number, to: number) => string): string => {
      const start = Number(startText);
      const end = Number(endText);
      if (shiftProse) return write(Number((start + windowStart).toFixed(2)), Number((end + windowStart).toFixed(2)));
      if (!(start < windowStart - 0.001)) return '';
      const span = Math.max(0.2, end - start);
      const room = windowEnd !== undefined ? Math.max(0.2, windowEnd - proseCursor) : span;
      const length = Math.min(span, room);
      const from = proseCursor;
      const to = Number((from + length).toFixed(2));
      proseCursor = to;
      return write(from, to);
    };
    shot.visualDescription = shot.visualDescription
     .replace(/本段\s*(\d+(?:\.\d+)?)\s*[–\-到至]\s*(\d+(?:\.\d+)?)\s*秒/gu, (whole, startText, endText) => moveRange(startText, endText, (from, to) => `本段${from.toFixed(2)}–${to.toFixed(2)}秒`) || whole)
     .replace(/From\s+(\d+(?:\.\d+)?)\s+to\s+(\d+(?:\.\d+)?)\s+seconds of this clip/giu, (whole, startText, endText) => moveRange(startText, endText, (from, to) => `From ${from.toFixed(2)} to ${to.toFixed(2)} seconds of this clip`) || whole);
  });
  const pictureStyle = h3PictureStyleLine(input.pictureStyle, en);
  if (pictureStyle && plan.shots[0] && !/画面风格|Picture style/u.test(plan.shots[0].visualDescription)) {
    plan.shots[0].visualDescription = `${pictureStyle}${plan.shots[0].visualDescription}`;
  }
  const shots = plan.shots.map((shot, index) => {
    const marker = `[Shot ${shot.shotIndex}]${index ? ` At ${cutTime(shot.startSec)}` : ''}`;
    const visual = quoteVisibleText(omitIdentityAlreadyWritten(shot.visualDescription, (plan.characters || []).flatMap((entry) => {
      const visualDescription = entry.visualDescription?.trim() || '';
      if (visualDescription.length < 8 || offscreenOnly(entry.characterId)) return [];
      return [{ name: entry.name || name(entry.characterId), visualDescription }];
    })));
    const identitiesHere = fullReference ? '' : renderedCharacters
     .filter((entry) => identityShotIndex.get(entry.characterId) === index)
     .map((entry) => entry.referenceAnchor).filter(Boolean).join('\n');
    const openingExtras = !fullReference && !index ? [...voiceOnlyDefinitions, preamble].filter(Boolean).join('\n') : '';
    const offscreenInShot = unique((input.participation?.characters || []).filter((entry) =>
      entry.shotIndex === shot.shotIndex && entry.presence === 'offscreen' && !visible(shot, entry.characterId))
     .map((entry) => entry.name));
    const offscreenPosition = offscreenInShot.length ? (en
      ? `${offscreenInShot.join(' and ')} ${offscreenInShot.length === 1 ? 'remains' : 'remain'} outside the frame in this shot.`
      : `${offscreenInShot.join('与')}在这一镜保持画外。`) : '';
    return [marker, identitiesHere, openingExtras, visual ? sentence(authored(visual), language) : '', offscreenPosition,
     ...shot.events.map((event) => renderEvent(event, shot))].filter(Boolean).join('\n');
  });
  const definitions = [...renderedCharacters.map((entry) => entry.referenceAnchor),...voiceOnlyDefinitions].filter(Boolean);
  if (input.subjectDefinitions?.trim()) definitions.push(input.subjectDefinitions.trim());
  const compositionRoles: Record<string, string> = {
    'first-frame': en ? 'opening composition reference' : '开场构图参考',
    'last-frame': en ? 'ending composition reference' : '结尾构图参考',
    'middle-frame': en ? 'intermediate composition and continuity reference' : '中间构图与衔接参考',
    composition: en ? 'composition reference' : '构图参考',
    camera: en ? 'camera composition reference' : '镜头构图参考',
  };
  const traitRetention: string[] = [];
  const nextTraitSubject = (): string => {
    let number = 1;
    while (usedSubjects.has(number)) number += 1;
    usedSubjects.add(number);
    return `<Subject ${number}>`;
  };
  for (const use of input.pictureUses || []) {
    const written = definitions.join('\n');
    const declared = new RegExp(`^<Picture ${use.number}>\\s+(?:is\\b|用于|是|为)`, 'mu').test(written)
      || new RegExp(`<Subject\\s+\\d+>[^\\n]*<Picture\\s+${use.number}>(?![0-9])`, 'u').test(written);
    if (declared) continue;
    const trait = h3TraitPictureLines(use.role, en);
    const composition = compositionRoles[use.role];
    if (trait) {
      const subject = nextTraitSubject();
      definitions.push(trait.definition(subject, use.number));
      if (use.role !== 'scene') traitRetention.push(trait.retention(subject));
      continue;
    }
    if (use.text) definitions.push(sentence(`<Picture ${use.number}> ${use.text}`, language));
    else if (composition) definitions.push(sentence(`<Picture ${use.number}> ${en ? 'is the' : '用于'} ${composition}`, language));
  }
  const body = renderH3SceneReferenceShots(normalizeH3DialogueLanguageTags([fullReference ? preamble : '',...shots]
   .filter(Boolean).join('\n\n')), fullReference ? definitions.join('\n') : '', input.pictureUses, en);
  const summary = (input.summary ?? plan.summary)?.trim() || (en ? 'The authored scene unfolds in the following shots.' : '按下列镜头展开已确认的场景表演。');
  const partRetention = (input.pictureUses || []).flatMap((use) => use.text && !h3TraitPictureLines(use.role, en)
    ? [`<Picture ${use.number}>: ${use.text}`] : []);
  const retainedSubjects = scopeH3CharacterReferences((input.retentionAnalysis ?? plan.retentionAnalysis)?.trim() || (en
    ? 'Keep the referenced identities and the authored scene relationships.' : '保留参考身份与已确认的场景关系。'),
    renderedCharacters.filter((entry) => input.characterPictures?.get(entry.characterId)?.length), input.participation, language);
  const retention = renderH3SceneReferenceRetention([retainedSubjects,
 ...partRetention,...traitRetention].filter(Boolean).join('\n'), definitions.join('\n'), input.pictureUses, en);
  const duration = Number.isFinite(input.durationSec) ? Math.max(0, input.durationSec || 0)
    : Math.max(0,...plan.shots.map((shot) => shot.startSec),...plan.shots.flatMap((shot) => shot.events.map((event) => event.endSec ?? event.startSec ?? 0)));
  const firstFrame = (input.pictureUses || []).find((use) => use.role === 'first-frame');
  const lastFrame = (input.pictureUses || []).find((use) => use.role === 'last-frame');
  const shotCount = plan.shots.length || 1;
  const end = duration.toFixed(2);
  const alignment = fullReference ? '' : firstFrame && lastFrame
    ? `How the reference pictures align with the target video — Picture ${firstFrame.number} (from Shot 1) aligns with the 0.00-second mark of the target video; Picture ${lastFrame.number} (from Shot ${shotCount}) aligns with the ${end}-second mark of the target video.`
    : firstFrame
      ? `For the target video, at 0.00 seconds into the target video, <Picture ${firstFrame.number}> (from [Shot 1]) is fully referenced.`
      : lastFrame
        ? `How the reference pictures align with the target video — <Picture ${lastFrame.number}> (from [Shot ${shotCount}]) aligns with the ${end}-second mark of the target video.`
        : '';
  const prompt = deduplicateIdentityAnchors(renderH3DeliverySections({ body, subjectDefinitions: definitions.join('\n'),
    summary: /^\[reference generation[^\]]*\]/u.test(summary) ? summary : `[reference generation] ${summary}`,
    retentionAnalysis: retention, overallSoundscape: plan.overallSoundscape, nonDiegeticMusic: plan.nonDiegeticMusic,
  }, { mode: fullReference ? 'full-reference' : 'integrated', language }), renderedCharacters.map((entry) => entry.referenceAnchor));
  return { prompt: alignment ? `${alignment}\n\n${prompt}` : prompt, body, plan, speakerTokens, characters: renderedCharacters, events };
};
