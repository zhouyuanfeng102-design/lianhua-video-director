import { applyAppendageRoot } from './appendageRoot';
import type { H3IdentityBindings, PromptCharacterParticipation } from './types';
import { characterParticipationCoverageIssues, characterParticipationIssues, inspectCharacterParticipation } from './characterParticipation';
import { readH3StagingShotMetadata, type H3StagingShotMetadata } from './h3StagingMetadata';
import { parseH3PerformancePlan } from './h3PerformancePlan';
import { readH3SceneCast } from './h3SceneCast';
import { H3DeliveryValidationError, H3IdentityMetadataError, H3_IDENTITY_SCHEMA_RULE, copyH3IdentityEventBindings, h3FieldIssue, inspectH3IdentityBindings, type H3DeliveryFieldIssue } from './h3DeliverySchema';

const record = (value: unknown): value is Record<string, unknown> => value !== null
  && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

export type H3IdentityBindingIssueCode = 'invalid-bindings' | 'anchor-empty' | 'anchor-missing' | 'anchor-ambiguous'
  | 'duplicate-character' | 'unknown-character';
export interface H3IdentityBindingIssue {
  code: H3IdentityBindingIssueCode;
  characterId: string;
  name: string;
  message: string;
}
export type H3IdentityCharacter = Readonly<{ id: string; name: string }>;

const anchorIssue = (prompt: string, anchor: string): Pick<H3IdentityBindingIssue, 'code' | 'message'> | undefined => {
  if (!anchor.trim()) return { code: 'anchor-empty', message: '身份定位句为空。' };
  const first = prompt.indexOf(anchor);
  if (first < 0) return { code: 'anchor-missing', message: '身份定位句不在当前语言的正文中。' };
  if (prompt.indexOf(anchor, first + 1) >= 0) return { code: 'anchor-ambiguous', message: '身份定位句在正文中重复，无法唯一定位。' };
  return undefined;
};

/** One exact location for explicit identity metadata. No prose or token audit. */
export const h3IdentityAnchorIssue = (prompt: string, anchor: string): string | undefined => anchorIssue(prompt, anchor)?.message;

/** Check readable metadata and explicit IDs against their exact text locations. */
export const getH3IdentityBindingIssues = (
  prompt: string, bindings: H3IdentityBindings | undefined, characters?: readonly H3IdentityCharacter[],
): H3IdentityBindingIssue[] => {
  if (bindings === undefined) return [];
  const normalized = normalizeH3IdentityBindings(bindings);
  if (!normalized) return [{ code: 'invalid-bindings', characterId: '', name: '', message: '人物身份绑定元数据格式无效。' }];
  const issues: H3IdentityBindingIssue[] = [];
  for (const entry of normalized.characters) {
    const add = (code: H3IdentityBindingIssueCode, message: string): void => { issues.push({ code, characterId: entry.characterId, name: entry.name, message }); };
    const issue = anchorIssue(prompt, entry.referenceAnchor);
    if (issue) add(issue.code, issue.message);
    if (normalized.characters.filter((other) => other.characterId === entry.characterId).length > 1) {
      add('duplicate-character', '人物编号被多个绑定记录共用。');
    }
    if (characters) {
      const matches = characters.filter((character) => character.id === entry.characterId);
      if (matches.length !== 1) add('unknown-character', '人物编号不在本次源人物资料中，或来源编号不唯一。');
    }
    // Explicit IDs and a unique offset establish the association. Display
    // names, Subject/S metadata and authored wording remain unchanged; they do
    // not impose additional conditions on a known character's picture anchor.
  }
  return issues;
};

/** Metadata may change its exact anchor, never silently lose an existing ID. */
export const h3IdentityBindingRetentionIssue = (source: H3IdentityBindings | undefined, candidate: H3IdentityBindings | undefined): string | undefined => {
  if (!source) return undefined;
  if (!candidate) return '本次交付遗漏 identityBindings，不能把正文与已有绑定记录分开保存。';
  for (const entry of source.characters) {
    const matches = candidate.characters.filter((item) => item.characterId === entry.characterId);
    if (matches.length !== 1) return `本次交付遗漏或重复人物“${entry.name}”的绑定记录，不能清空元数据来消除错误。`;
    const changed = (['name', 'subjectToken', 'speakerToken'] as const).filter((key) => matches[0][key] !== entry[key]);
    if (changed.length) {
      const labels = { name: '原名', subjectToken: '参考主体编号', speakerToken: '声源编号' };
      return `人物“${entry.name}”的${changed.map((key) => labels[key]).join('、')}与已确认映射不一致；须保留已确认映射。`;
    }
  }
  return undefined;
};

/** Optional metadata only. No names, identities, anchors or dialogue are inferred. */
export const normalizeH3IdentityBindings = (value: unknown): H3IdentityBindings | undefined => {
  return inspectH3IdentityBindings(value).value;
};

export interface H3DeliveryReadOptions {
  /** Content belongs to the AI. Only unreadable transport/body data may reject it. */
  acceptAiAuthoredContent?: boolean;
}

interface H3DeliveryEnvelope {
  h3Prompt: string;
  canonicalPrompt?: string;
  sceneCast?: ReturnType<typeof readH3SceneCast>;
  identityBindings?: H3IdentityBindings;
  characterParticipation?: PromptCharacterParticipation;
  shotSourceIds?: string[][];
  shotMetadata?: Array<H3StagingShotMetadata | null>;
  deliveryWarnings?: string[];
  envelope: boolean;
}

/** Read optional data item by item. Bad auxiliary records must not discard the
 * AI's body, and no identity, evidence or missing source mapping is invented. */
const readAiAuthoredEnvelope = (value: Record<string, unknown>): H3DeliveryEnvelope => {
  const warnings: string[] = [];
  const delivery: H3DeliveryEnvelope = { h3Prompt: (value.h3Prompt as string).trim(), envelope: true };
  if (value.sceneCast !== undefined) delivery.sceneCast = readH3SceneCast(value.sceneCast);
  if (typeof value.canonicalPrompt === 'string' && value.canonicalPrompt.trim()) delivery.canonicalPrompt = value.canonicalPrompt.trim();
  else if (value.canonicalPrompt !== undefined) warnings.push('分镜排程附属数据无法读取，已保留提示词正文，排程待完善。');

  if (value.identityBindings !== undefined) {
    const metadata = value.identityBindings;
    if (!record(metadata) || ![1, '1'].includes(metadata.version as string | number) || !Array.isArray(metadata.characters)) {
      warnings.push('人物身份绑定数据无法读取，已保留正文，参考图关联待完善。');
    } else {
      const characters: H3IdentityBindings['characters'] = [];
      metadata.characters.forEach((item: unknown, index: number) => {
        const entry = inspectH3IdentityBindings({ version: 1, characters: [item] }).value?.characters[0];
        if (entry) characters.push(entry);
        else warnings.push(`第 ${index + 1} 项人物身份绑定数据无法读取，已跳过该项，参考图关联待完善。`);
      });
      if (!metadata.characters.length || characters.length) {
        const events = copyH3IdentityEventBindings(metadata.events);
        const performance = parseH3PerformancePlan(metadata.performance);
        delivery.identityBindings = { version: 1, characters, ...(events ? { events } : {}),
          ...(performance ? { performance } : {}) };
      }
    }
  }
  if (value.characterParticipation !== undefined) {
    const metadata = value.characterParticipation;
    if (!record(metadata) || ![1, '1'].includes(metadata.version as string | number) || !Array.isArray(metadata.characters)) {
      warnings.push('人物参与记录无法读取，已保留正文，选图人物提醒待完善。');
    } else {
      const characters: PromptCharacterParticipation['characters'] = [];
      metadata.characters.forEach((item: unknown, index: number) => {
        const entry = inspectCharacterParticipation({ version: 1, characters: [item] }).value?.characters[0];
        if (entry) characters.push(entry);
        else warnings.push(`第 ${index + 1} 项人物参与记录无法读取，已跳过该项，选图人物提醒待完善。`);
      });
      if (!metadata.characters.length || characters.length) delivery.characterParticipation = { version: 1, characters };
    }
  }
  if (value.shotSourceIds !== undefined) {
    if (!Array.isArray(value.shotSourceIds)) warnings.push('镜头来源记录无法读取，来源关联待完善。');
    else delivery.shotSourceIds = value.shotSourceIds.map((ids: unknown, index: number) => {
      if (!Array.isArray(ids)) { warnings.push(`第 ${index + 1} 镜来源记录无法读取，来源关联待完善。`); return []; }
      const readable = ids.filter((id): id is string => typeof id === 'string' && Boolean(id.trim()));
      if (readable.length !== ids.length) warnings.push(`第 ${index + 1} 镜存在无法读取的来源编号，已跳过，来源关联待完善。`);
      return readable;
    });
  }
  if (value.shotMetadata !== undefined) {
    if (!Array.isArray(value.shotMetadata)) warnings.push('镜头附属资料无法读取，已保留正文，镜头资料待完善。');
    else delivery.shotMetadata = value.shotMetadata.map((item: unknown, index: number) => {
      try { return readH3StagingShotMetadata([item])?.[0] ?? null; }
      catch { warnings.push(`第 ${index + 1} 镜附属资料无法读取，已保留正文，镜头资料待完善。`); return null; }
    });
  }
  if (warnings.length) delivery.deliveryWarnings = warnings;
  return delivery;
};

const bindingFieldKeys = new Set(['version', 'characters', 'events', 'performance']);

const AUTHORED_H3_SECTION_KEYS = [
  'subject_definitions', 'summary', 'retention_analysis', 'detailed_description',
  'integrated_multimodal_description', 'overall_soundscape', 'non_diegetic_music',
] as const;

const authoredSectionText = (value: Record<string, unknown>): string => AUTHORED_H3_SECTION_KEYS
 .flatMap((key) => {
    const section = value[key];
    return typeof section === 'string' && section.trim() ? [`${key}:\n${section.trim()}`] : [];
  }).join('\n\n');

const looksLikeH3Body = (value: string): boolean => (
  /(?:^|\n)\s*(?:subject_definitions|integrated_multimodal_description|detailed_description)\s*[:：]/u.test(value)
  || /\[Shot\s*\d+\]/u.test(value)
);

/** The model sometimes returns the finished H3 body as section fields, or one
 * level under another object, instead of a string named h3Prompt. That text is
 * the delivery. An object with no prompt text is not turned into one. */
const recoverAuthoredH3Prompt = (value: Record<string, unknown>, depth = 0): string => {
  const named = value.h3Prompt;
  if (typeof named === 'string' && named.trim()) return named.trim();
  if (record(named)) {
    const nestedNamed = authoredSectionText(named);
    if (nestedNamed) return nestedNamed;
  }
  const sections = authoredSectionText(value);
  if (sections) return sections;
  for (const key of ['prompt', 'content', 'text', 'body', 'canonicalPrompt']) {
    const candidate = value[key];
    if (typeof candidate === 'string' && looksLikeH3Body(candidate)) return candidate.trim();
  }
  if (depth >= 1) return '';
  for (const nested of Object.values(value)) {
    if (!record(nested)) continue;
    const recovered = recoverAuthoredH3Prompt(nested, depth + 1);
    if (recovered) return recovered;
  }
  return '';
};

/** A prose H3 body can be followed by the sidecar the delivery already asked
 * for. That object belongs in the existing metadata fields. */
const splitTrailingH3Sidecar = (text: string): { h3Prompt: string; identityBindings?: unknown; characterParticipation?: unknown } | undefined => {
  const heading = /(?:^|\n)[ \t]*non_diegetic_music[ \t]*[:：]/u.exec(text);
  if (!heading || heading.index === undefined) return undefined;
  const after = heading.index + heading[0].length;
  const brace = text.indexOf('{', after);
  if (brace < 0) return undefined;
  let value: unknown;
  try { value = JSON.parse(text.slice(brace).trim()); } catch { return undefined; }
  if (!record(value)) return undefined;
  const keys = Object.keys(value);
  let identityBindings: unknown;
  let characterParticipation: unknown;
  if (keys.some((key) => key === 'identityBindings' || key === 'characterParticipation')
    && keys.every((key) => key === 'identityBindings' || key === 'characterParticipation' || key === 'h3Prompt' || key === 'canonicalPrompt')) {
    identityBindings = value.identityBindings;
    characterParticipation = value.characterParticipation;
  } else if (keys.includes('version') && Array.isArray(value.characters) && keys.every((key) => bindingFieldKeys.has(key))) {
    const looksLikeIdentity = value.characters.some((item) => record(item) && (
      Object.prototype.hasOwnProperty.call(item, 'referenceAnchor')
      || Object.prototype.hasOwnProperty.call(item, 'speakerToken')
      || Object.prototype.hasOwnProperty.call(item, 'subjectToken')
    )) || Array.isArray(value.events) || value.performance !== undefined || value.characters.length === 0;
    const looksLikeParticipation = value.characters.some((item) => record(item) && (
      Object.prototype.hasOwnProperty.call(item, 'presence')
      || Object.prototype.hasOwnProperty.call(item, 'shotIndex')
      || Object.prototype.hasOwnProperty.call(item, 'evidence')
    ));
    if (looksLikeIdentity) identityBindings = value;
    else if (looksLikeParticipation) characterParticipation = value;
  }
  if (identityBindings === undefined && characterParticipation === undefined) return undefined;
  const h3Prompt = text.slice(0, brace).trim();
  if (!h3Prompt) return undefined;
  return { h3Prompt,...(identityBindings !== undefined ? { identityBindings } : {}),
   ...(characterParticipation !== undefined ? { characterParticipation } : {}) };
};

/** One response may carry structured delivery metadata without putting JSON in H3. */
export const readH3DeliveryEnvelope = (response: string, options: H3DeliveryReadOptions = {}): H3DeliveryEnvelope => {
  const text = response.trim();
  if (options.acceptAiAuthoredContent && !text) throw new Error('AI返回空提示词正文，原有结果保持不变。');
  if (!text.startsWith('{') && !text.startsWith('```')) {
    if (options.acceptAiAuthoredContent) {
      const split = splitTrailingH3Sidecar(text);
      if (split) return readAiAuthoredEnvelope({ h3Prompt: split.h3Prompt,
       ...(split.identityBindings !== undefined ? { identityBindings: split.identityBindings } : {}),
       ...(split.characterParticipation !== undefined ? { characterParticipation: split.characterParticipation } : {}) });
    }
    return { h3Prompt: text, envelope: false };
  }
  const json = text.replace(/^```(?:json)?\s*/iu, '').replace(/\s*```$/u, '');
  let value: unknown;
  try { value = JSON.parse(json); } catch {
    if (options.acceptAiAuthoredContent && looksLikeH3Body(json)) return { h3Prompt: json.trim(), envelope: false };
    throw new Error('AI交付数据不是完整JSON，请返回包含canonicalPrompt与h3Prompt的完整交付对象。');
  }
  if (!record(value) || typeof value.h3Prompt !== 'string' || !value.h3Prompt.trim()) {
    if (options.acceptAiAuthoredContent && record(value)) {
      const recovered = recoverAuthoredH3Prompt(value);
      if (recovered) return readAiAuthoredEnvelope({...value, h3Prompt: recovered });
    }
    throw new Error('AI交付数据缺少完整h3Prompt正文，原有结果保持不变。');
  }
  if (options.acceptAiAuthoredContent) return readAiAuthoredEnvelope(value);
  if (value.canonicalPrompt !== undefined && (typeof value.canonicalPrompt !== 'string' || !value.canonicalPrompt.trim())) {
    throw new Error('AI交付数据的canonicalPrompt必须是完整六字段排程，原有结果保持不变。');
  }
  const fieldIssues: H3DeliveryFieldIssue[] = [];
  if (value.shotSourceIds !== undefined) {
    if (!Array.isArray(value.shotSourceIds)) fieldIssues.push(h3FieldIssue('shotSourceIds', '逐镜来源数组', value.shotSourceIds));
    else value.shotSourceIds.forEach((ids: unknown, index) => {
      if (!Array.isArray(ids)) fieldIssues.push(h3FieldIssue(`shotSourceIds[${index}]`, '源镜头编号数组', ids));
      else ids.forEach((id: unknown, sourceIndex) => {
        if (typeof id !== 'string' || !id.trim()) fieldIssues.push(h3FieldIssue(`shotSourceIds[${index}][${sourceIndex}]`, '非空源镜头编号字符串', id));
      });
    });
  }
  const shotSourceIds = value.shotSourceIds as string[][] | undefined;
  let shotMetadata: Array<H3StagingShotMetadata | null> | undefined;
  try { shotMetadata = readH3StagingShotMetadata(value.shotMetadata); } catch (error) {
    if (!(error instanceof H3DeliveryValidationError)) throw error;
    fieldIssues.push(...error.issues);
  }
  const identity = Object.prototype.hasOwnProperty.call(value, 'identityBindings') ? inspectH3IdentityBindings(value.identityBindings) : undefined;
  if (identity) fieldIssues.push(...identity.issues);
  if (fieldIssues.length) throw new H3DeliveryValidationError(fieldIssues,
    identity?.issues.length ? 'AI交付identityBindings格式无效，不能静默丢弃已声明的绑定记录' : 'AI交付镜头元数据格式无效');
  const identityBindings = identity?.value;
  const participation = Object.prototype.hasOwnProperty.call(value, 'characterParticipation')
    ? inspectCharacterParticipation(value.characterParticipation) : undefined;
  if (participation?.issues.length) throw new H3DeliveryValidationError([
    h3FieldIssue('characterParticipation', participation.issues.join(' '), value.characterParticipation),
  ], 'AI交付人物参与记录格式无效');
  const bindingIssues = getH3IdentityBindingIssues(value.h3Prompt, identityBindings);
  if (bindingIssues.length) throw new H3IdentityMetadataError(`AI交付人物身份绑定与正文不同步：${bindingIssues.map((issue) => `人物“${issue.name}”[${issue.code}] ${issue.message}`).join(' ')}`);
  return {
    h3Prompt: value.h3Prompt.trim(), envelope: true,
    ...(typeof value.canonicalPrompt === 'string' ? { canonicalPrompt: value.canonicalPrompt.trim() } : {}),
    ...(identityBindings ? { identityBindings } : {}),
    ...(participation?.value ? { characterParticipation: participation.value } : {}),
    ...(shotSourceIds ? { shotSourceIds } : {}),
    ...(shotMetadata ? { shotMetadata } : {}),
  };
};

/** One final-delivery stage owns this reader, including its technical retries.
 * A rejected first response still declared metadata: a later response cannot
 * evade the error by removing that declaration or its known character IDs. */
export const createH3IdentityDeliveryReader = (
  initialBindings?: H3IdentityBindings,
  characters?: readonly H3IdentityCharacter[],
  options: H3DeliveryReadOptions & { requireParticipation?: boolean } = {},
) => {
  const requiredBindings = initialBindings ? structuredClone(initialBindings) : undefined;
  // Draft voice/Subject choices are not confirmed facts. Only protect known
  // character IDs until the caller has accepted the whole paired delivery.
  const declaredIds = new Set<string>();
  let declared = initialBindings !== undefined;
  let hadCharacters = Boolean(initialBindings?.characters.length);
  return (response: string): ReturnType<typeof readH3DeliveryEnvelope> => {
    if (options.acceptAiAuthoredContent) {
      const delivery = readH3DeliveryEnvelope(response, options);
      const warnings = [...(delivery.deliveryWarnings || [])];
      if (!delivery.identityBindings && (initialBindings || characters?.length)) {
        warnings.push('未取得可读取的人物身份绑定，已保留正文，参考图关联待完善。');
      }
      if (options.requireParticipation && !delivery.characterParticipation) {
        warnings.push('未取得可读取的人物参与记录，已保留正文，选图人物提醒待完善。');
      }
      if (warnings.length) delivery.deliveryWarnings = [...new Set(warnings)];
      return delivery;
    }
    const text = response.trim();
    if (text.startsWith('{') || text.startsWith('```')) {
      let raw: unknown;
      try { raw = JSON.parse(text.replace(/^```(?:json)?\s*/iu, '').replace(/\s*```$/u, '')); } catch { /* The ordinary reader reports incomplete JSON. */ }
      if (record(raw) && Object.prototype.hasOwnProperty.call(raw, 'identityBindings')) {
        declared = true;
        const normalized = normalizeH3IdentityBindings(raw.identityBindings);
        if (!requiredBindings && normalized) for (const entry of normalized.characters) {
          if (!characters || characters.some((item) => item.id === entry.characterId)) declaredIds.add(entry.characterId);
        }
        const rawCharacters = record(raw.identityBindings) ? raw.identityBindings.characters : undefined;
        hadCharacters ||= Array.isArray(rawCharacters) ? rawCharacters.length > 0 : !normalized;
      }
    }
    const delivery = readH3DeliveryEnvelope(response);
    if (options.requireParticipation && !delivery.characterParticipation) {
      throw new H3DeliveryValidationError([h3FieldIssue('characterParticipation', '与本次最终H3同步的version=1人物参与记录', undefined)]);
    }
    if (declared && !delivery.identityBindings) throw new H3IdentityMetadataError('本轮已声明identityBindings，技术重试不能遗漏绑定记录后继续保存。');
    if (hadCharacters && !delivery.identityBindings?.characters.length) throw new H3IdentityMetadataError('本轮已声明人物绑定，技术重试不能清空characters来消除绑定错误。');
    for (const id of declaredIds) {
      if (delivery.identityBindings?.characters.filter((entry) => entry.characterId === id).length !== 1) {
        throw new H3IdentityMetadataError('本次交付遗漏或重复了已声明的人物绑定记录，不能通过删除人物来消除错误。');
      }
    }
    const issues = getH3IdentityBindingIssues(delivery.h3Prompt, delivery.identityBindings, characters);
    if (issues.length) throw new H3IdentityMetadataError(`AI交付人物绑定无效：${issues.map((issue) => `人物“${issue.name}”[${issue.code}] ${issue.message}`).join(' ')}`);
    const retentionIssue = h3IdentityBindingRetentionIssue(requiredBindings, delivery.identityBindings);
    if (retentionIssue) throw new H3IdentityMetadataError(retentionIssue);
    if (delivery.characterParticipation) {
      const participationIssues = characterParticipationIssues(delivery.h3Prompt, delivery.characterParticipation,
        characters || [...new Map(delivery.characterParticipation.characters.map((entry) => [entry.characterId, { id: entry.characterId, name: entry.name }])).values()], delivery.identityBindings);
      if (options.requireParticipation && characters) participationIssues.push(...characterParticipationCoverageIssues(
        delivery.h3Prompt, delivery.characterParticipation, characters,
      ));
      if (participationIssues.length) throw new H3DeliveryValidationError([
        h3FieldIssue('characterParticipation', participationIssues.join(' '), delivery.characterParticipation),
        ...(participationIssues.some((issue) => issue.includes('identityBindings'))
          ? [h3FieldIssue('identityBindings', '覆盖已声明实际出镜或发声人物的唯一身份记录', delivery.identityBindings)] : []),
      ], 'AI交付人物参与记录与身份绑定不同步');
    }
    return delivery;
  };
};

export const H3_IDENTITY_BINDINGS_RULE = applyAppendageRoot([
  H3_IDENTITY_SCHEMA_RULE,
  'h3Prompt写到non_diegetic_music为止。人物、事件和performance只放外层JSON的identityBindings。外层包含h3Prompt和identityBindings；identityBindings同时承载version、characters及本次任务要求的events和performance，不用仅有characters的缩减对象替代完整交付。performance是本次已授权生成或重写的唯一视听执行来源，h3Prompt是同一执行记录的可读表示；纯读取历史稿不补造performance。不要在N/A后面再附身份JSON。',
  'identityBindings是交付元数据，不是H3正文中的新section。返回version:1和characters数组；每项为characterId、原名name、可选subjectToken（只复用正文已有<Subject N>）、可选speakerToken（本段实际发声者的稳定(Sn)）、可选relationship、referenceAnchor。characterId必须来自提供的characterIdentityFacts，不按姓名猜测ID；无绑定资料的临时人物不虚构资产ID。relationship仅简记输入已有明确人物关系与称呼对象，未知时省略，不从称谓或近邻句推断关系。',
  '人物原名是稳定身份锚点：name及中文原名在中文稿、英文稿和各镜正文中保持原字，不翻译、音译或以“师父/师姐”等关系称谓替代不同人物。依据已给出的明确关系区分谁说话、谁听话和台词中谁被称呼；称呼对象不是说话人，同一人物换镜、换语言或被不同人称呼仍沿用同一characterId及已声明Subject/声源。',
  '在本次已有生成中同时给出可选identityBindings.events，逐项沿用已知源事件或对白的eventId；每项可有kind（action/dialogue）、dialogueId、referenceAnchor、actorCharacterId、targetCharacterIds、speakerCharacterId、listenerCharacterIds、addressedCharacterIds。referenceAnchor逐字引用本次H3中唯一对应的动作或发话正文片段，可包含已有动作区间和<d>，不包含section、[Shot]或At切点。动作的actor/target与对白的speaker/listener/addressed分别关联输入已有characterId，动作实施者不得从说话人、称呼对象或邻近人物反推；未知字段省略。元数据只记录本次已有动作与对白，不新增事件、镜头、时间或发话。',
  'referenceAnchor必须逐字等于h3Prompt中仅出现一次的一条独立、简短纯视觉身份定义句。full-reference把这句写在subject_definitions内；三字段把这句自然写在该人物首次实际出现或发声的[Shot N]正文内，不限首镜，不放在镜头标记之前，不增section。后镜、远景、背影或静默人物同样不能遗漏，身份定义不是强迫人物提前入画。这一镜的第一句写出每个人站在门或台的哪一侧。同一时刻每人只占一处。目光、脚步和转身跟随正在行动的本人。同一个姓名在这一镜只有一个身体。后面的走路、到达、挥手、近景和参考图都改这一个身体。参考图只提供这一个身体的脸和头发。这一镜的衣着写在人物身份里。按时间顺序写同一人先后的姿态。开场呈现进入这一镜时的位置、朝向和接触，随后写动作怎样改变它们，动作完成后才呈现结果。英文写成 This named person remains one body. Show the person in their starting position, follow the movement, then show the resulting pose. The reference image keeps the face and hair of that body. The identity sentence names the clothes of this shot。尾巴、兽耳、翅膀、角、爪只写在拥有它们的那个姓名的同一句里，不随目光带到下一个人。衣着和胸前标记写在这个人身上。写上的是这一镜开场时还在身上的那一套。开场时已经不在身上，身份按剧情里这一镜已经成立的样子写。扯开、解开或滑落的是这一套的衣领和这块布，不另写一件外套。这一镜开场时那一件还在身上，才在开场和移动这件布之前的每一拍写它仍扣好、该部位留在这件布下面。开场时已经不在身上，身份按剧情里这一镜已经成立的样子写，不把这件写回去。人物身份写这个人在这一镜开场时的样子：外貌、剧情里这一镜已经成立的衣着、这一镜的起始姿势。开场样子是剧情里已经发生、并且这一镜还没有改回去的结果。衣着、已经拿着的东西、已经打开或关上的门都留在入口，直到这一镜的情节自己改掉。本段正文只演这一段的新动作，不把已经演完的脱衣或穿衣再演一遍。人物身份的衣着只写 openingClothingFacts 里这个人的这一条。资料里的 outfit 和 anchor 只保留这套衣服的样子。这条是全身赤裸时，身份写这一条，不写资料服装的名称。衣裳、衣衫、衣服上的凌乱、残破、破烂、破损或油污是这套资料服装的状态，不是另一身衣裳。身份写正穿着这套，并写上已经破损的样子。只有原文写明换上另一件有名称的衣服时，才写那一件，不写资料服装的名称。这条是正穿着资料服装时，身份写正穿着，并写上这套的样子。画面风格只留光和质感。参考图锁脸和头发。参考图上的衣服是这套资料服装的样子。身份衣着仍只写 openingClothingFacts 的这一条。只有开场时那一件还在身上，才写它敞开或褪到某一处。移动这件的那一拍，正文写出身份句里这件衣服的名称：这个人解开自己这件衣服的腰头，衣服名称写在解开后面，同一件衣服移到该部位下面。原文只写解开、也解开、把自己解开而没有衣服名称时，用身份句里盖住该部位的下身那一件名称。解开自己、把他自己也解开、也解开改写成这件衣服的名称。衣料、布、这一件改写成这件衣服的名称。先判定这一镜开场时这件衣服还在不在身上。开场时已经不在身上，身份按剧情里这一镜已经成立的样子写，不把已经不在身上的这件写回去。只有开场时这件还挂在身上、只是领口敞开或褪到某一处，才写敞开或褪到那个程度。这件布已经停在该部位下面之后，后面的拍才写出这个部位，它从这件布下面出来。上一镜结束时这件布已经在该部位下面，开场沿用那个状态。原文写了留着这件时，正文写成这件仍然扣好，形状留在布下面。场景图只提供建筑、固定陈设和光线，尺寸跟着这一镜里的人；台沿抵住后腰时台面留在腰的高度；墙上或台座上的纹样留得比这个人的头小；铺满画面的标志图只留下这枚纹样的画法。该句可包含完整姓名、已有Subject与S编号及必要外貌，但不包含Picture标签、动作、对白、口型、剧情结果、[Shot]标记或任何时间片段，不把整镜正文当锚点。可用自然句“Identity: 姓名 (S1),....”，不要新增identity:章节。人物实际行动和逐句发话另写在各镜正文。',
  '只给实际发声人物speakerToken，静默人物仍可有视觉身份锚点但不能因主角或有参考图而分配声音。同一人物跨镜speakerToken不变，且与每句<d>紧邻的完整姓名/声源一致；人物不同形态按给定characterId分别对应，不把形态资产按基础姓名合并。identityBindings只定位既有视觉身份，不重复朗读人物名字。',
  '交付前将每项referenceAnchor逐字对照本次最终h3Prompt，必须恰好出现一次且与已声明的Subject/声源编号一致；中文元数据不能配英文正文，后续翻译、衔接、参考更新或协议修复改动身份句时同步返回新的完整identityBindings。不能只改正文后沿用旧锚点，也不能省略、清空或删除已提供人物记录来消除绑定错误。',
].join('\n'));

/** Part of the existing final delivery response, never a separate review call. */
export const H3_PERFORMANCE_DELIVERY_RULE = applyAppendageRoot([
  '每一镜的shots[].visualDescription只描述本镜切点当下的构图：写出已定景别、机位和静止或运动方式，以及人物起始位置、持物和此刻可见的遮挡。移动、跨过开口、改变支撑面与停稳只在各自events的原时窗内执行一次；若切入时动作已在进行，构图从已达到的中间位置接起。保持已选取景。中景看不见脚而画内有固定扶手时，可用肩相对它上升或下降表示进度，人物随原文走到本镜实际停点。连续分段首镜的切点是零秒。有openingTiming时，上一段已达到的末态只写入首镜visualDescription的切点构图。本段从0.00秒起演本段正文中的事件，连续动作从切点的实际姿态和方向推进到下一阶段，原定对白、停顿或静观按本段正文实际先后安排。原文明确转场、跳时或已有固定切点时按原排程。摄影随动作发生的变化写进对应事件。每个事件的时窗只填在结构字段startSec/endSec，description、soundDescription和镜头构图只写内容，程序使用这些字段为中英文正文排版时间一次。',
  'H3_SINGLE_SPEECH_SOURCE_V1：本次新生成或获准重做的交付只在identityBindings.performance记录一套实际执行事件；新稿返回的最终完整JSON同时包含performance，不因后面的简写字段示例而省略它。canonicalPrompt是来源排程，h3Prompt是同一performance的可读表示，不再分别编写三份不同的发话。每次真实发话对应一个speech事件，逐字原话只放该事件的text；visualDescription、visual.description、delivery、speakerAction、reactions、summary、retentionAnalysis和声景只描述各自职责，不再用引号、转述原话或另一组发话时间复演同句。sourceFact可保留原文证据，它不进入视频正文。',
  '按事件身份而非字面相同合并：原文确实两次说同一句时保留两个不同eventId/dialogueId及各自时窗；同一句跨镜续说保留同一dialogueId、各镜实际词段与已有续接标记。仅被提及、可见文字、非语言声音与人物发话职责独立，不把它们改成另一句speech，也不为凑字段另起旁白。',
  '新稿按已确认排程写清每位当前可见人物在发话前、发话时和发话后的自然动作与嘴部状态，包括听者和本段最后一次发话后的尾镜；台词结束后嘴唇保持合拢，原有动作与表情继续，直到原定下一次发话。画外声与心声保留原类别。只在已有visual或speech事件的适当字段自然表达这些状态，不补一条新的声音轨或时序，不扩写台词、增加填空人声、底噪或配乐。低声仍保持字音清楚，确有依据的耳语或非语言声音按原表演保留。',
  '在本次同一个交付JSON的identityBindings内同时返回performance。它是与当前中文稿配套的视听执行记录，不是新H3章节，不是审核结果。程序使用该记录直接构造H3正文、完整官方章节与声源编号；h3Prompt仍返回完整可读稿以兼容历史交付。已有candidateIdentityBindings.performance时沿用身份、原话与全部动作，只修改本次获准部分。action-retiming明确授权重排事件时窗及已有镜界，更新同一performance和canonicalPrompt，不继承旧等分时间；翻译、参考更新等操作仍保留已确认排程。',
  'performance结构：{version:1,timeBase:"shot"或"clip",descriptionLanguage:"zh",characters:[{characterId,name?,presence?:"visible"或"offscreen",visualDescription,voiceDescription?}]。characters[].visualDescription 会原样接在「人物身份：名字：」后面，写这个人在这一镜开场时的样子：外貌、剧情里这一镜已经成立的衣着、进入这一拍时已经接触的位置。半空、下落、跃起和短促凝滞写进这一镜的动作，按原文实时走完，不留在身份句里当整镜姿势。剧情里已经成立并且这一镜没有改回去的结果留在这里。人物身份的衣着只写 openingClothingFacts 里这个人的这一条。资料里的 outfit 和 anchor 只保留这套衣服的样子。这条是全身赤裸时，身份写这一条，不写资料服装的名称。衣裳、衣衫、衣服上的凌乱、残破、破烂、破损或油污是这套资料服装的状态，不是另一身衣裳。身份写正穿着这套，并写上已经破损的样子。只有原文写明换上另一件有名称的衣服时，才写那一件，不写资料服装的名称。这条是正穿着资料服装时，身份写正穿着，并写上这套的样子。画面风格只留光和质感。,shots:[{shotIndex,startSec,visualDescription,events:[]}],overallSoundscape,nonDiegeticMusic,summary?,retentionAnalysis?}。中文稿的visualDescription、speakerAction和overallSoundscape只写中文，英文例句不抄进这些字段。shots.startSec始终是当前15秒等提交片段内切点；events的startSec/endSec服从唯一timeBase。沿用镜内相对发话时间时填写shot，已转为本段绝对时间才填clip，不重复偏移。镜数、切点、摄影、声音的修改权限沿用本次taskAuthority。',
  '每个事件用稳定eventId关联来源，sourceFact保留原叙述/观察/认知及原文依据；sourceFact不会输出给视频。原文是讲、讲解、继续讲、边写边讲、边做边讲、一路说着且话题已在原文里时，这一条必须是speech，不能写成visual，text由你写成他口中的一句。静默事件kind:"visual"只用于这一拍没有人在讲、也没有话题的动作，用description只写当前已采用的可见表演，silentCharacterIds列此动作期间保持无言的人物。原剧情的笑声和呼吸仍是非语言表演。soundDescription只写该时段实际听见的声源；存在同时发话的speech事件才写音效相对对白的音量。新稿的soundDescription必须以当前动作或发声对象、实际接触双方的材质、力度和事件startSec/endSec为依据；视觉身份、题材、静置或携带的兵器和参考图本身不是声源。空手动作不因武侠、剑客或持剑参考图获得出鞘、碰刃或金属撞击；拿起、携带或查看一件兵器不等于两件兵器相撞。实际发生的出鞘、碰刃、金属部件互碰或兵器撞击硬物仍按真实接触保留，不机械禁用金属声。例：观察者环视场地后看回眼前人并皱眉；“确认未见某人”的背景判断留在sourceFact，不再在description、人物介绍、镜头概述或声景里作为一整句可朗读解释重复。不得凭空补被提及人物、闪回或配音，也不机械删除所有心理词；已采用动作完整保留。',
  '实际发话事件kind:"speech"，字段eventId、dialogueId、speakerCharacterIds（原文明确齐声才多个）、listenerCharacterIds、channel（on-screen/off-screen/voiceover/inner-voice）、startSec/endSec、text（完整台词，不含<d>等标签）、language（中文台词填Chinese，英文台词填English；text仍保留原语种原话）、delivery（语气）、speakerAction（人在画面里时只写身体：躯干在遮挡物下面还是在床面上，膝和髋弯还是直，胸口朝向谁；人不在这一镜时只写人留在画面外；不写摄影机说明，不写画面里的嘴）、reactions:[{characterId,description,presence:"visible"或"offscreen"}]。引号内和明确逐字原话的text必须逐字取自当前原剧情；说话人和话题转述的text可在获准生成阶段整理为自然完整句，但只能使用原文事实、称谓、对象和语气，不增加新事实。讲、讲解、继续讲、边写边讲、边做边讲、一路说着且话题已在原文里时，这一条的kind必须是speech，不能写成visual。像应门写成「进来。」一样，text由你写成他口中关于这个话题的一句完整话，只用本段已有事实。讲到第三题就只说到这一题。speakerAction只写同时进行的取物或拧开，不再写讲着题。这一拍的说话人不写入silentCharacterIds。没有说话人、也没有话题的动作描述、人物资料、声音说明及整体声景都不是可朗读内容，这些未声明speech的文字不转为台词或旁白。按原剧情和已有角色关系把实际听者写入listenerCharacterIds；人在画面里照面说话、两人胸口已经相对且他不在她身后时，在speakerAction里写胸口和眼睛留在这一句的听者身上。他留在她身后时，speakerAction写嘴留在她的后颈或耳侧，眼睛留在她的后颈。旁边其他人留在原位，不成为这一句的朝向对象。这一镜里眼睛、手掌、胸口、指向或递出有剧情对象时，这些部位留在那个姓名、物件或地点已经在的方向。对象可以留在画外，方向仍写那个姓名或那一处。单人近景只改取景。正脸身份图只提供五官和衣服。只有原文写了看向镜头或主观镜头，眼睛和手掌才朝向镜头。正文已经把这一拍写成他的主观镜头时，她的眼睛留在他的眼睛这一侧，他的身体留在镜头后面。英文写成 Her eyes, palm, and chest stay toward the named person, object, or place. That target may remain off-screen in that direction. A close view of one face keeps that direction. The front identity image keeps the face and clothes。摄影机在两人连线的侧面。正文已经把这一拍写成他的主观镜头时，摄影机留在他的眼睛上。原文、标题、摘要或这一镜已经写下他在她身后、背对、后入、从后面、跪伏或趴着，或上一段已经停在她身后而这一段没有写转身，才用这套后入句子。单独的进入、滑入、抵上、抽送或按回不套用。原文这一拍她坐着，或坐在沙发、椅子、床沿且脚在地面时，保持坐着。两条大腿从她自己的髋连到膝，小腿从这侧膝连到踩在地面的这只脚，臀留在坐面上、留在髋后面。他蹲或跪在她两膝前面时，膝留在地面。只有原文已经是仰躺、压上来或从正面进入、人在床面上，且他不在她身后、也没有翻成趴跪或后入时，写成她仰躺，后背贴着床面，胸口朝上。这一拍已经写出的裸露皮肤留在外面。剧情里的床褥只表示人在床上。这一拍没有人把被子拉到某个身体位置时，动作句用床面，不把床褥、被子、垫写成贴在背上的那一层。原文已经写了被子盖到某一处时，被子边缘留在原文写的那一条线上，这条线以上的皮肤留在外面。原文是舔、舌尖或分开阴唇，且没有写进入、抽送、抽插、没入时，他的脸留在她骨盆前面，人留在她两腿之间，双膝留在床面上、留在她膝头靠近她脚的那一侧，小腹离开她的小腹。原文写了进入、抽送、抽插或没入时，他跪着，双膝留在床面上，一膝在她左大腿内侧，一膝在她右大腿内侧，人留在她两腿之间，重量留在他自己的双膝上。他的髋留在她骨盆这一高度、两腿之间的那块空处，面对她，胸口对着她的胸口，髋对着她的髋。两条大腿从她自己的髋向外打开，膝头留在他身体的左右外侧。膝只朝她自己的臀弯。小腿从这侧膝头折回她自己的臀，脚后跟留在床面上，贴着她自己的臀这一侧。膝盖正面朝向天花板。原文是舔、舌尖或分开阴唇，且没有写进入、抽送、抽插、没入时，他的脸留在她骨盆前面，人留在她两腿之间，双膝留在床面上、留在她膝头靠近她脚的那一侧，小腹离开她的小腹。原文写了进入、抽送、抽插或没入时，他跪着，双膝留在床面上，一膝在她左大腿内侧，一膝在她右大腿内侧，人留在她两腿之间，重量留在他自己的双膝上。他的髋留在她骨盆这一高度、两腿之间的空处，他的腹股沟对着她骨盆前面的穴口，并留在这个穴口的同一高度。他的胸口对着她的胸口。肉棒只连在这名男性自己的腹股沟上。对准时龟头对着她骨盆前面的穴口。进入后肉棒从他的腹股沟连到这个穴口，根留在他的腹股沟。阴唇留在她自己的骨盆前面。胸口朝上、脸朝上只说明她仰躺。他在她两腿之间且胸口对着她时，动作里写他看着她，他的眼睛留在她的眼睛上，她的眼睛留在他的眼睛上。两腿之间只写他的髋。摄影机从两人脸的连线横看过去，两张脸留在画面中央。他的人留在她两腿之间。器官留在各自的身体上。不把小穴、阳根或相接处写成画面中央或画面下方。不写床侧。他的胸口对着她的胸口，他的脸对着她的脸。原文写挺立或直直挺立时，肉棒只连在这名男性自己的腹股沟上，龟头对着她骨盆前面的穴口。不写成沿着胸口，也不写成从她的骨盆长出。直直挺立不译成 stands straight up。覆压、压上来写成他跪着，双膝留在床面上，一膝在她左大腿内侧，一膝在她右大腿内侧，人留在她两腿之间，重量留在他自己的双膝上，髋留在她骨盆这一高度，脸对着她的脸，胸口对着她的胸口。不译成 presses down，也不译成 covering her，也不译成 presses over，也不译成 From behind。不把肉棒写成直直挺立，不把摄影机写到与相接处齐平，也不把相接的骨盆铺满画面。不再写脚朝她的脸、朝镜头或在空中摇晃。对准、进入、没入、抽送、俯身或双手在她的大腿上时，他的双膝都留在床面上、留在她髋的两侧，重量留在他自己的双膝上。他的髋留在她骨盆这一高度。双手留在她的大腿上。胸口和脸留在她的胸口和脸这一侧，眼睛留在她的眼睛上。龟头留在他的腹股沟上，指向她骨盆前面的穴口。这一拍不写从上方压成水平，也不把眼睛改到穴口。原文写了双臂撑床，才把掌写成支撑。原文已经是进入或抽送时，才写肉棒从他的腹股沟连到她骨盆前面的穴口。承重仍用这一拍已经写成的双膝或双掌。原文写他看她的脸，眼睛留在她的眼睛上。只有原文写他看向穴口，眼睛才留在穴口。同一拍只写一套身体。身份句留下开场姿势，时间句只写相对开场的那一下变化。她的状态和他的动作共用这一个 0.00。他还在床侧、尚未跪进两腿之间的那一拍，双腿可以垂在他两侧。他的髋已经留在两腿之间之后，下一拍改写这个落点，不再写双腿垂在他两侧，也不把膝头写到画面左右边缘。盖住这一截的那一件还扣着时，这一截留在这件布下面。这件布在前面的段落已经褪下时，用身份句里的衣服名写它已经褪到该部位下面。同一段里更早仍写他在她身后、背对、后入、从后面、跪伏或趴着的那一拍，保持身后的句子。她在他身上时，她的双膝留在床面上、在他的髋两侧，小腿顺着床面折向她自己的脚，他的髋留在她的骨盆下面。侧躺时，下面那条腿留在床面上，上面这条小腿从这侧膝头连到这只脚，这侧膝窝朝向床面。跪伏、趴跪、俯撑保持小腿折在髋后、沿床面的那句，不套用仰躺这句。侧入时，他的髋留在已经写成的那一侧、她两腿之间，肉棒从他的腹股沟连到已经写成的接触点。英文写成 She lies on her back. Her back remains against the bed surface and her chest remains toward the ceiling. The bare skin already written in this beat remains bare skin. When the source already writes a quilt edge on a body line, that edge remains on that line and the skin above that line remains bare skin. He kneels. Both knees remain on the bed beside her hips. His weight remains on his own knees. His hips remain at the height of her pelvis, in the space between her thighs. He faces her. His chest remains toward her chest and his hips remain toward her hips. Each thigh runs from her own hip out beside his hip. The front of each knee remains toward the ceiling, on the same side as her chest. Each heel remains on the bed beside her own hip. The shin runs downward from that knee to that heel.  He kneels. Both knees remain on the bed beside her hips. His weight remains on his own knees. His hips remain at the height of her pelvis, in the space between her thighs. His groin remains toward the vaginal opening on the front of her pelvis, at the same height as that opening. His chest remains toward her chest. His penis remains attached only at his own groin. Before entry the glans remains aimed at that opening. After entry the shaft runs from his groin to that opening and the base remains at his groin. Her labia remain on the front of her own pelvis. Chest toward the ceiling and face upward only mean she is lying on her back. While his hips are between her thighs and his chest is toward her chest, the action says he looks at her: his eyes remain on her eyes and her eyes remain on his eyes. Between her thighs is where his hips are. The camera stays beside the line between their faces. This shot shows her face as she lies on her back and his face from the side. His chest remains toward her chest and his face remains toward her face. An erection in this beat remains attached at his groin, and the glans remains aimed at the vaginal opening on the front of her pelvis. When this beat is alignment, entry, insertion, thrusting, a lean, or both hands on her thighs, both knees remain on the bed beside her hips, and his weight remains on his own knees. His hips remain at the height of her pelvis. When both hands are on her thighs, both hands remain on her thighs. His chest, face, and eyes remain toward her. The glans remains at his groin and remains aimed at the opening on the front of her pelvis. When the source already writes entry or thrusting, his penis remains attached at his groin and runs from his groin to the opening on the front of her pelvis. The support already written for this beat remains, on his knees or on his palms. His eyes remain toward her eyes. His eyes remain toward that opening only when the source looks there. Palms become the support only when the source writes both arms braced on the bed. One beat writes one body. The identity line keeps the opening pose. The timed line writes only the change from that pose. Her state and his action share that same 0.00. Legs hang beside him only on the beat before his hips enter that space. After his hips remain there, the next beat uses this placement. While that named garment stays fastened, that part remains under that cloth. When that garment already rests below that part, the identity line names that garment and it remains below that part. When she is on top of him, her knees remain on the bed surface beside his hips. Her shins fold along the bed surface toward her own feet. His hips remain under her pelvis. On her side, the lower leg remains on the bed surface. The upper shin runs from that knee to that foot. The hollow of that knee remains toward the bed surface. A rear kneel keeps the shins folded behind the hips along the platform. Side entry keeps his hips on the side already written, in the space between her thighs. The shaft runs from his groin to the contact already written。 While the piece over that part stays fastened, that part remains under that cloth. After that cloth rests below that part, the base remains at his groin. His penis remains attached at his groin。原文只写按回某件家具、没有写按在肩、背或后脑时，写成把她放到这件家具上，后背贴着床面。不补肩背，也不写成 presses her back。相接时，机位跟着已经写好的人。盖住阳根的那一件还扣着时，这一截留在这件布下面。这件布移到该部位下面之后，阳根留在原文写明的那名男性自己的腹股沟上。这一镜是含入或只亲到龟头时，茎身从他的腹股沟伸到她的嘴唇。正面进入时按这一镜原文写。盖住阳根的那一件还扣着时，这一截留在这件布下面。这件布移到该部位下面之后，阳根留在原文写明的那名男性自己的腹股沟上，从那里连到她的阴唇。她的两膝和两只脚是她的，他的两条腿留在他自己的髋上。机位跟着已经写好的人，一镜一种。持续进出写成贯穿这一拍时间的短往复。这一段原文是系束带、退出或退开时，写这一段的动作，不把上一段的相接处再写进来。含入时英文写成 The shaft runs from his groin to her lips. The camera follows the people already written in this shot。他在她身后的舔、含、舌、碾、磨、抬、进入、滑入、抵上或抽送，分镜标题只作动作名。主体仍是原文里的两个姓名，不改成阴唇、穴口、阴蒂或屁股。用她的姓名写：她的头留在她的脖子上，脸朝向一个方向，髋朝向相反方向。头在背的这一头，髋在背的另一头，背在头和髋之间。阴唇、穴口、阴蒂留在这个髋上。他留在她身后，他的头留在他自己的脖子上，人留在她的背这一侧，胸口对着她的背，脸对着她的背。他的头留在她的背这一侧。他的舌留在他的嘴里。进入、滑入、抵上或抽送时，写他的阴茎留在他身上，从她屁股后面进入并留在她的阴道里，抽送时仍留在这阴道里。手留在剧情写明的腰或髋上。不写没有姓名的这一条躯干或每只脚。摄影机站在他身后这一侧，他留在她身后时，机位跟着已经写好的人。正文已经把这一拍写成他的主观镜头时，摄影机留在他的眼睛上。他的胸口朝她的背，脸留在她的后颈。她的脸留在她已经朝的方向。他的胸口朝她的背，脸留在她的后颈。她留在前面，背朝他，他留在她身后。后入时机位跟着已经写好的人来写。他留在她身后，胸口朝她的背，脸朝她的后颈。他留在她身后时，机位跟着已经写好的人。原文没有写特写时，画面里留着两个人。写这一镜前先读剧情，确认谁对谁做了什么、这个人此刻只站在哪一处。这一刻，同一个人只在这一处。侧脸近景只写剧情里被取景的这个人。上一镜他已经在她身后、这一镜只是看她的脸时，仍用这个姓名写他留在原来的身后，声音从他那里来，不在头侧再站一个人。剧情能确定他或她是谁时写成这个姓名。站位、接触的两端、嘴的开合和配乐都写进 visualDescription、speakerAction、overallSoundscape 和 nonDiegeticMusic。程序原样使用这些句子，不另补一句，也不改写。channel为off-screen、voiceover或inner-voice时，说话人留在这一镜画面外，speakerAction不写胸口、眼睛或画面里的嘴；visualDescription只写真正入画的人。同一镜换成另一个人说话时，上一句的人嘴先闭上；新的一句由该句已确认的说话人发出。沿用本镜既定摄影，嘴在取景内清楚可见时写对应口型，在画外时保留声源方位。听的人和刚才说完的人都不接这句。躲、钻、藏在床底、桌下、柜内或门后时，写躯干留在遮挡物下面，膝和髋是弯的。不把摄影机说明写成动作。也不凭空指定剧情未确认的对象。发话区间须容纳完整台词、语气、停顿与必要动作；换人接话时上一句结束后再开始下一句，按剧情留出自然交接，在本次获准排程范围内先精简重复的身份、声线和情绪修饰，再按事件先后为每一句完整原话和必要动作留出连续时间；不靠强制加速朗读塞词，不删原话、不删动作、不把后一句留到窗外。已确认时间轴的翻译或纯格式修复不重新排程。同一句原话再次出现仍各自写成一次speech。只有标明跨切镜接着说的同一句才用continuesFromPreviousShot；只有原剧情明确抢话、重叠或齐声时才安排重叠。说话、口型、声线、听者反应属于这一整组，不能把同一句另复制进visualDescription或visual事件。人物ID仅用给定身份，不按称呼、镜头主角或参考图序号猜人；明确旁白、心声按原授权channel记录，未授权的认知叙述不变speech。',
  '原文真实的笑、哭、咳等非词汇人声使用kind:"vocal"，沿用speakerCharacterIds/channel/delivery/speakerAction/reactions并用vocalDescription写实际声音，不创造可辨词句；每个vocal只归属实际发生的事件和镜头及其时间范围，不把局部人声抬升或复述进overallSoundscape，也不延长成跨镜声床。明确原文未给对应人声时不新增。对白明确跨镜时按已采用切口记录各镜实际词段，dialogueId相同并使用continuesFromPreviousShot/continuesInNextShot，不重复整句、不新造切点。人物静态视觉/声线放在characters，不把身份介绍变发话；静默人物不填speakerToken，程序按实际voice事件统一分配。原文明确的无资产旁白或画外声可用该源发声事件稳定ID作为局部声源ID，在performance.characters记录原有name与presence:offscreen，不虚构项目人物、参考图或画内身体。',
  'shots[].visualDescription只写这一镜的场面和动作，不写人物外貌、衣着和姿势，不重复执行events的对白及动作。人物外貌、剧情里这一镜已经成立的衣着和姿势只写在characters[].visualDescription。本段正文已经把人写在这个空间里时，第 1 镜先写这些人站在门或台的哪一侧。同一时刻每人只占一处。目光、脚步和转身跟随正在行动的本人。同一个姓名在这一镜只有一个身体。后面的走路、到达、挥手、近景和参考图都改这一个身体。参考图只提供这一个身体的脸和头发。这一镜的衣着写在人物身份里。按时间顺序写同一人先后的姿态。开场呈现进入这一镜时的位置、朝向和接触，随后写动作怎样改变它们，动作完成后才呈现结果。英文写成 This named person remains one body. Show the person in their starting position, follow the movement, then show the resulting pose. The reference image keeps the face and hair of that body. The identity sentence names the clothes of this shot。尾巴、兽耳、翅膀、角、爪只写在拥有它们的那个姓名的同一句里，不随目光带到下一个人，房间只是他们所在的空间。身份句写在这个人实际可见的那一镜。衣着和胸前标记留在这个人身上。还留在身上的那一套才写进身份句。已经脱掉的那一套不写回去。手里的衣领是这一套的衣领，滑下去的布是这一套的同一块布。这一镜开场时那一件还在身上，才在开场和移动这件布之前的每一拍写它仍扣好、该部位留在这件布下面。开场时已经不在身上，身份按剧情里这一镜已经成立的样子写，不把这件写回去。人物身份写这个人在这一镜开场时的样子：外貌、剧情里这一镜已经成立的衣着、这一镜的起始姿势。开场样子是剧情里已经发生、并且这一镜还没有改回去的结果。衣着、已经拿着的东西、已经打开或关上的门都留在入口，直到这一镜的情节自己改掉。本段正文只演这一段的新动作，不把已经演完的脱衣或穿衣再演一遍。人物身份的衣着只写 openingClothingFacts 里这个人的这一条。资料里的 outfit 和 anchor 只保留这套衣服的样子。这条是全身赤裸时，身份写这一条，不写资料服装的名称。衣裳、衣衫、衣服上的凌乱、残破、破烂、破损或油污是这套资料服装的状态，不是另一身衣裳。身份写正穿着这套，并写上已经破损的样子。只有原文写明换上另一件有名称的衣服时，才写那一件，不写资料服装的名称。这条是正穿着资料服装时，身份写正穿着，并写上这套的样子。画面风格只留光和质感。参考图锁脸和头发。参考图上的衣服是这套资料服装的样子。身份衣着仍只写 openingClothingFacts 的这一条。只有开场时那一件还在身上，才写它敞开或褪到某一处。移动这件的那一拍，正文写出身份句里这件衣服的名称：这个人解开自己这件衣服的腰头，衣服名称写在解开后面，同一件衣服移到该部位下面，原来扣住这件的腰带在这一拍松开。原文只写解开、也解开、把自己解开而没有衣服名称时，用身份句里盖住该部位的下身那一件名称。解开自己、把他自己也解开、也解开改写成这件衣服的名称。衣料、布、这一件改写成这件衣服的名称。先判定这一镜开场时这件衣服还在不在身上。开场时已经不在身上，身份按剧情里这一镜已经成立的样子写，不把已经不在身上的这件写回去。只有开场时这件还挂在身上、只是领口敞开或褪到某一处，才写敞开或褪到那个程度。上衣、靴、手套和另一人的衣服保持本镜已有状态。原文已经写了掀起、褪到膝或脱在身侧时，沿用那个程度。这件布已经停在该部位下面之后，后面的拍才写出这个部位，它从这件布下面出来，连在这个人自己的身上。资料图只提供这一部位的形状、颜色和纹理，可见与否跟着这件布的这一拍。上一镜结束时这件布已经在该部位下面，开场沿用那个状态。原文写了留着这件、隔着布或只看布下的形状时，这件仍然扣好，形状留在布下面。英文写成 While that piece stays fastened, that part remains under its cloth, and the identity line keeps the piece worn on entry. On the beat that moves that piece, the sentence names the garment already written in the identity line. That person opens the fastening of that named garment, and that same named garment comes to rest below that part. The garment name is written right after the opening. A source line that only says he unfastens himself is written with that garment name. Cloth and fabric are written as that garment name. When the opening of this shot already has that garment off the body, the identity names the bare body and the opening pose. An open collar or a garment lowered to the waist is written only when that garment is still on the body at the opening. When the source names no garment, the beat names the lower garment already in the identity line. An unfastening or half-lowering written in the source stops at that degree. The coat, boots, gloves, and the clothes of the other person remain as this shot already states. A degree already written in the source remains that degree. After that cloth rests below that part, later beats show that part coming out from under that cloth and remaining on that person. The reference image supplies only the shape, color, and texture of that part. Whether that part is visible follows the beat of that cloth. When the previous shot already ended with that cloth below that part, the opening keeps that state. When the source keeps that piece closed, that piece stays fastened and the shape remains under the cloth。场景图只保留建筑、固定陈设和光线。陈设留下自己的材料和结构，尺寸跟着这一镜里的人。人已经靠着家具时，第一句用身体写出接触高度：后腰抵着的边留在腰的高度，垫子留在台面上，头后面仍是远处的墙。这一镜的路是场景里已经能走的那一条：平地、踏步、坡道、门口，或绕开楼梯、栏杆、墙、桌和另一个人的空处。每一步的鞋底落在这条路上的下一点。身体跟着这条路升高、降低或拐弯。直线穿过这些实体不是这条路。平地且路上没有实体时，才朝目的地迈步。英文写成 She follows the open path already in the shot. Each sole meets the next point on that path. Her body rises, drops, or turns with the path。同一个姓名在这一镜只有一个身体。后面的走路、到达、挥手、近景和参考图都改这一个身体。参考图只提供这一个身体的脸和头发。这一镜的衣着写在人物身份里。按时间顺序写同一人先后的姿态。开场呈现进入这一镜时的位置、朝向和接触，随后写动作怎样改变它们，动作完成后才呈现结果。英文写成 This named person remains one body. Show the person in their starting position, follow the movement, then show the resulting pose. The reference image keeps the face and hair of that body. The identity sentence names the clothes of this shot。这一镜里已经在的楼梯、栏杆、墙、门框、桌和另一个人，都留住自己的体积。迈出的鞋底落在可走的那一层表面上，踏步、地面或平台。身体从这些实体旁边的空处走。近处的实体挡住身体被挡住的那一段。手扶栏杆时，手掌留在栏杆朝人的这一面。英文写成 Her sole meets the walkable surface. Her body stays in the open space beside that solid piece. The solid piece keeps its volume. The nearer solid hides the part of her body it covers。栏杆、扶手和墙留在身体旁边。鞋底沿各阶段实际支撑面移动，上楼时经梯口踏上平台。原文写扶栏时，手掌留在栏杆朝人的这一面，栏杆上沿留在手的高度，腰和髋留在栏杆内侧的空处。原文写了坐上或跨上栏杆时，身体才留在栏杆上。原文写手扶栏杆时，英文写成 The railing stays beside her. Her palm rests on the near side of the rail. Her waist and hips stay in the open space inside the railing。近景只露出真正挨着身体的那一截。墙上或台座上的纹样留得比这个人的头小。铺满画面的标志图只留下这枚纹样的画法。这一镜保持正文写明的取景。已经落锁或已经关上时，写成门保持关闭，并可以有一声轻响，门扇留在关上的位置。本句写正在关上、房间里已经有人时，写成这个人的手留在门闩上。只有本句已经写了魂力或其他能力，才写那种力作用在门上。有明确发话对象时，镜头内相关人物的身体/头部方向和视线按已知人物关系朝向说话者或听者，摄影机视角另行说明，不把“正脸”“看向镜头”当作默认注视对象。每个既有动作、真实音效、对白与听者回应都有对应归属，不因结构化丢掉背景、道具、攻击承接、收尾或非说话表情。反应description只描述对应characterId的动作，发话时只有speakerCharacterIds做对应口型；静默不等于冻结表情或整轨静音。overallSoundscape与nonDiegeticMusic分别完整填写：overallSoundscape只写整段简短的全局声学概括，不复述台词、逐句声线或已记入vocal事件的喘息等非语言人声；它不是一次性事件清单或第二条音效轨。没有持续底噪但有局部动作声时，只概括间隙安静、同期声随对应事件发生与结束，不列具体动作、器物、材质或时刻，不新增声源、不把局部声音延长成全局声床；只有明确全片完全静音时才写N/A。nonDiegeticMusic在没有本次明确配乐授权且没有需保真的已确认音乐时只写N/A这两个字符，不写乐器、旋律或电影感配器；仅调整动作、格式或参考图时保留已确认配乐安排，不用新稿默认覆盖历史音乐。两个字段职责不同，不能一起按“没有持续背景声”写N/A。',
  '新生成的对白必须在已确认时间窗内清楚说完<d>中的逐字原话。characters.voiceDescription写这一镜的声线，同一句里同时包含这一句自己的发声方式、外观声龄和已知性别。后一句的发问、应声或确认不写进这一句。没有声线档案时写成青年女性发声身份或青年男性发声身份，并接上这一拍的发声方式。实际数百岁不写成老年声。speech事件delivery写这一句另外的情绪、力度和节奏。剧情已经写出的喘息、软哑或清冷开口写在voiceDescription。同一句修饰不在两处各写一遍。原剧情明确要求的耳语、喘息或特殊声线仍保留，但不遮盖原话；不把这些表演直接删改为常态。新写的H3中文对白标签用[Chinese]，并将台词原字保留。',
  '将当前分段的sourceEvents、sourceDialogues和已采纳执行稿按原顺序落实到本段现有shots与performance.events；不能用summary、retention或场景概述代替逐镜可见动作。后出现于本段的事件继续写在后镜，明确当前入画主体、动作发生过程和可见结果；最后一镜在本段已确认的事件窗口内写出最后一个已分配事件的当前结果，并自然到达固定段尾。时间轴已经确认时不为追求完整而改动切点或把事件挪出当前段；原剧情在段尾仍进行中时保留进行中的末态，交给下一段承接。没有既定排程且本次获准安排仍有可用时间时，才给片尾事件写足能看见过程和结果的连续时间窗。不加入后续分段的剧情。',
].join('\n'));
