import { readH3PromptProtocol } from './h3PromptProtocol';
import { normalizeH3PerformancePlan } from './h3PerformancePlan';
import { h3ReferenceProseRanges } from './h3TraitPictures';
import { parseMasterTimelinePrompt } from './masterTimeline';
import { hasCurrentOfficialH3Prompt } from './officialPrompt';
import { sourceContentHash } from './sourceIntegrity';
import { hasCurrentSeedancePrompt } from './seedanceSource';
import { hasCurrentModelPrompt } from './modelPromptOutput';
import type { H3IdentityBindings, Project, PromptCharacterParticipation, SequencePromptHandoffStamp, Storyboard, VideoSegment, VideoSequencePlan } from './types';
import type { VideoPromptFormat } from './videoGenerationTypes';
import {
  normalizeSequencePromptHandoffStamp,
  SEQUENCE_PROMPT_HANDOFF_VERSION,
  SEQUENCE_PROMPT_HANDOFF_TIMING_VERSION,
  SEQUENCE_PROMPT_OPENING_OVERLAP_SEC,
  SEQUENCE_PROMPT_MAX_OPENING_OVERLAP_SEC,
} from './sequencePromptHandoffStamp';
export {
  normalizeSequencePromptHandoffStamp,
  SEQUENCE_PROMPT_HANDOFF_VERSION,
  SEQUENCE_PROMPT_HANDOFF_TIMING_VERSION,
  SEQUENCE_PROMPT_OPENING_OVERLAP_SEC,
  SEQUENCE_PROMPT_MAX_OPENING_OVERLAP_SEC,
} from './sequencePromptHandoffStamp';

/** Read-only evidence coordinates and output-action coordinates are separate.
 * The ranges describe the AI task; they never locally trim or rewrite prose. */
export interface SequencePromptOpeningTiming {
  readonly contractVersion: typeof SEQUENCE_PROMPT_HANDOFF_TIMING_VERSION;
  readonly previousPromptEvidence: {
    readonly source: 'previousFinalPrompt';
    readonly literalLastShot: 'previousLastShot';
    readonly access: 'read-only-text-provenance';
    readonly coordinate: 'previous-segment-seconds';
    readonly startSec: number;
    readonly endSec: number;
    readonly usage: 'infer-terminal-action-state-only-not-replay-duration';
  };
  readonly currentOpeningWindow: {
    readonly coordinate: 'current-segment-seconds';
    readonly startSec: 0;
    readonly endSec: typeof SEQUENCE_PROMPT_OPENING_OVERLAP_SEC;
    readonly maxEndSec: typeof SEQUENCE_PROMPT_MAX_OPENING_OVERLAP_SEC;
    readonly placement: 'inside-existing-first-shot';
  };
  readonly currentStoryStartsAtSec: typeof SEQUENCE_PROMPT_OPENING_OVERLAP_SEC;
  readonly currentStoryStartsNoLaterThanSec: typeof SEQUENCE_PROMPT_MAX_OPENING_OVERLAP_SEC;
  readonly currentStorySource: 'segmentContent';
  readonly remainderOfFirstShot: 'advance-current-story-without-extending-replay';
  readonly previousWholeShotReplay: 'not-allowed';
  readonly previousDialogueReplay: 'not-allowed';
  readonly additionalShotOrCut: 'not-allowed';
  readonly overlapIncludedInSegmentDuration: true;
  readonly firstShotTimingInstruction: string;
}

type SequencePromptFormat = Exclude<VideoPromptFormat, 'ordinary'>;
type ModelPromptFormat = Extract<SequencePromptFormat, 'wan3' | 'happywan'>;

/** All fields are text/plan evidence for the AI. A tail window is a range in
 * the preceding PROMPT, never a claim that a video or frame already exists. */
export interface SequencePromptHandoffContext {
  version: typeof SEQUENCE_PROMPT_HANDOFF_VERSION;
  /** Missing on historical H3 evidence; Seedance retains its own provenance. */
  promptFormat?: Exclude<SequencePromptFormat, 'h3'>;
  projectId: string;
  planId: string;
  segmentId: string;
  segmentIndex: number;
  durationSec: number;
  segmentContent: string;
  previousSegmentId: string;
  previousSegmentIndex: number;
  previousStoryboardId: string;
  previousDurationSec: number;
  previousSegmentContent: string;
  previousPromptKind: 'official-h3' | 'canonical' | 'seedance' | 'model-prompt';
  /** Literal read-only provenance, not a new-segment replay instruction. */
  readonly previousFinalPrompt: string;
  /** The complete last shot is context for its terminal state, not a replay. */
  readonly previousLastShot?: Readonly<{ marker: string; startSec: number; endSec: number; prompt: string }>;
  /** Previous-segment reading focus only; never the new segment's duration. */
  readonly previousTailWindow: Readonly<{ startSec: number; endSec: number }>;
  previousEntryState: string;
  previousExitState: string;
  previousContinuityPack: string;
  entryState: string;
  exitState: string;
  continuityPack: string;
  transitionHint: string;
  openingOverlapSec: typeof SEQUENCE_PROMPT_OPENING_OVERLAP_SEC;
  /** Explicit timing semantics, included in the source provenance fingerprint. */
  readonly openingTiming: SequencePromptOpeningTiming;
  previousPromptFingerprint: string;
  /** Binds Seedance source facts without treating its prose as canonical. */
  previousTargetSourceFingerprint?: string;
  /** Stable identity for async guards, independent of task/video timestamps. */
  sourceFingerprint: string;
}

export interface SequencePromptHandoffBuildResult {
  context?: SequencePromptHandoffContext;
  /** Prepared only; seal against the AI-reviewed output before persisting. */
  stamp?: SequencePromptHandoffStamp;
  issue?: string;
}

type HandoffProject = Pick<Project, 'id' | 'sequencePlans' | 'storyboards'> & Partial<Project>;

const currentSeedance = (project: HandoffProject, board: Storyboard): boolean => (
  ['assets', 'characters', 'locations', 'props', 'scenes'].every((key) => Array.isArray(project[key as keyof Project]))
  && hasCurrentSeedancePrompt(project as Project, board)
);

const currentModelPrompt = (
  project: HandoffProject, board: Storyboard, format: ModelPromptFormat,
): boolean => ['assets', 'characters', 'locations', 'props', 'scenes'].every((key) => Array.isArray(project[key as keyof Project]))
  && hasCurrentModelPrompt(project as Project, board, format);

const handoffFor = (board: Storyboard, format: SequencePromptFormat): SequencePromptHandoffStamp | undefined => (
  format === 'seedance' ? board.seedance25Output?.sequencePromptHandoff
    : format === 'wan3' || format === 'happywan' ? board.modelPromptOutputs?.[format]?.sequencePromptHandoff
      : board.sequencePromptHandoff
);

const withHandoff = (
  board: Storyboard, format: SequencePromptFormat, handoff: SequencePromptHandoffStamp,
): Storyboard => format === 'seedance' && board.seedance25Output
  ? { ...board, seedance25Output: { ...board.seedance25Output, sequencePromptHandoff: handoff } }
  : (format === 'wan3' || format === 'happywan') && board.modelPromptOutputs?.[format]
    ? { ...board, modelPromptOutputs: { ...board.modelPromptOutputs,
      [format]: { ...board.modelPromptOutputs[format]!, sequencePromptHandoff: handoff } } }
    : { ...board, sequencePromptHandoff: handoff };

const text = (value: unknown): string => typeof value === 'string' ? value : '';
// Normalize line endings only. Never remove words, tags or dialogue to make a
// semantically altered prompt appear equivalent to the saved AI result.
const promptText = (value: unknown): string => text(value).replace(/\r\n?/gu, '\n').trim();
const promptHash = (value: string): string => sourceContentHash(promptText(value));

const continuityPromptParts = (prompt: string) => {
  const { shots, masked, sectionStart } = h3ReferenceProseRanges(prompt);
  const first = shots[0];
  const audio = /^overall_soundscape:[\s\S]*?^non_diegetic_music:/mu.exec(masked.slice(sectionStart));
  const audioStart = audio ? sectionStart + audio.index : prompt.length;
  // Some saved one-shot drafts use only the description and sound headings.
  if (first ? first.index !== 1 : !(sectionStart && audio)) return undefined;
  const boundary = prompt.slice(0, first?.end ?? audioStart).trimEnd().length;
  const musicHeading = 'non_diegetic_music:';
  const musicStart = audio ? audioStart + audio[0].length : undefined;
  return {
    opening: prompt.slice(0, boundary), tail: prompt.slice(boundary), shots,
    ...(audio && musicStart !== undefined ? {
      overallSoundscape: prompt.slice(audioStart + 'overall_soundscape:'.length, musicStart - musicHeading.length).trim(),
      nonDiegeticMusic: prompt.slice(musicStart).trim(),
    } : {}),
  };
};

/** The opening ends at the next real shot, or at the sound sections for a single shot. */
export const retainSavedH3ContinuityTail = (savedPrompt: string, deliveredPrompt: string): string => {
  const saved = continuityPromptParts(savedPrompt);
  const delivered = continuityPromptParts(deliveredPrompt);
  return saved && delivered ? delivered.opening + saved.tail : deliveredPrompt;
};

type H3ContinuityDelivery = {
  h3Prompt: string;
  identityBindings?: H3IdentityBindings;
  characterParticipation?: PromptCharacterParticipation;
};

/** English translation and reference execution read the saved performance.
 * Commit only the same shots, roles and audio that were adopted in Chinese. */
export const retainSavedH3ContinuityDelivery = (board: Storyboard, delivery: H3ContinuityDelivery): H3ContinuityDelivery => {
  const saved = continuityPromptParts(board.officialPromptZh || '');
  const delivered = continuityPromptParts(delivery.h3Prompt);
  if (!saved || !delivered) return delivery;
  const h3Prompt = delivered.opening + saved.tail;
  const prior = board.h3IdentityBindings;
  const current = delivery.identityBindings;
  const oldPlan = prior?.performance && normalizeH3PerformancePlan(prior.performance);
  const newPlan = current?.performance;
  const first = newPlan?.shots.find((shot) => shot.shotIndex === 1);
  const tailIndexes = saved.shots.slice(1).map((shot) => shot.index);
  const tailShots = (oldPlan?.shots || []).filter((shot) => tailIndexes.includes(shot.shotIndex));
  // A historic text-only tail is translated from that actual text. Substituting
  // candidate performance for those missing original records would replay it.
  const performance = newPlan && first && tailIndexes.every((index, i) => tailShots[i]?.shotIndex === index)
    ? { ...newPlan, shots: [first, ...tailShots],
      overallSoundscape: saved.overallSoundscape ?? oldPlan?.overallSoundscape ?? newPlan.overallSoundscape,
      nonDiegeticMusic: saved.nonDiegeticMusic ?? oldPlan?.nonDiegeticMusic ?? newPlan.nonDiegeticMusic }
    : undefined;
  const characters = new Map((prior?.characters || []).map((person) => [person.characterId, person]));
  for (const person of current?.characters || []) {
    if (person.referenceAnchor && (delivered.opening.includes(person.referenceAnchor)
      || !characters.has(person.characterId) && saved.tail.includes(person.referenceAnchor))) characters.set(person.characterId, person);
  }
  if (performance) {
    const descriptions = new Map((oldPlan?.characters || []).map((person) => [person.characterId, person]));
    for (const person of newPlan?.characters || []) {
      const adopted = characters.get(person.characterId);
      if (!descriptions.has(person.characterId) || adopted && current?.characters.includes(adopted)) descriptions.set(person.characterId, person);
    }
    performance.characters = [...descriptions.values()];
  }
  const tailEvents = new Set(tailShots.flatMap((shot) => shot.events.map((event) => event.eventId)));
  const firstEvents = new Set(first?.events.map((event) => event.eventId));
  const openingEvents = (current?.events || []).filter((event) => firstEvents.has(event.eventId)
    || event.referenceAnchor && delivered.opening.includes(event.referenceAnchor));
  const updatedEventIds = new Set(openingEvents.map((event) => event.eventId));
  const preservedEvents = (prior?.events || []).filter((event) => !updatedEventIds.has(event.eventId)
    && (tailEvents.has(event.eventId) || event.referenceAnchor && h3Prompt.includes(event.referenceAnchor)));
  const events = [...openingEvents, ...preservedEvents];
  const previousParticipation = board.h3CharacterParticipation?.characters || [];
  const openingParticipation = (delivery.characterParticipation?.characters || []).filter((entry) => entry.shotIndex === 1);
  const preservedParticipation = previousParticipation.filter((entry) => tailIndexes.includes(entry.shotIndex)
    || entry.shotIndex === 1 && delivered.opening.includes(entry.evidence)
      && !openingParticipation.some((person) => person.characterId === entry.characterId));
  return {
    h3Prompt,
    identityBindings: prior || current ? { version: 1, characters: [...characters.values()],
      ...(events.length ? { events } : {}), ...(performance ? { performance } : {}) } : undefined,
    characterParticipation: board.h3CharacterParticipation || delivery.characterParticipation ? { version: 1,
      characters: [...openingParticipation, ...preservedParticipation] } : undefined,
  };
};
const finitePositive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;

/** This selects literal shot blocks by protocol, not characters/actions. A
 * malformed/unsupported shape just omits the convenience excerpt; it never
 * substitutes stale board.shots or locally writes a narrative summary. */
const lastPromptShot = (
  prompt: string,
  kind: SequencePromptHandoffContext['previousPromptKind'],
  durationSec: number,
): SequencePromptHandoffContext['previousLastShot'] => {
  // Seedance has no mandatory local shot syntax. Its full AI-authored prose
  // remains authoritative; do not manufacture a final shot from canonical.
  if (kind === 'seedance' || kind === 'model-prompt') return undefined;
  if (kind === 'canonical') {
    try {
      const shots = parseMasterTimelinePrompt(prompt, durationSec);
      const last = shots[shots.length - 1];
      return last ? { marker: `【${last.startSec}s-${last.endSec}s】`, ...last } : undefined;
    } catch {
      return undefined;
    }
  }
  const protocol = readH3PromptProtocol(prompt);
  if (!protocol) return undefined;
  const section = /^((?:integrated_multimodal_description|detailed_description)):([^]*?)(?=^overall_soundscape:)/mu.exec(prompt);
  if (!section) return undefined;
  const description = section[2];
  const matches = [...description.matchAll(/\[Shot (\d+)\]/gu)];
  const last = matches[matches.length - 1];
  const lastProtocol = protocol.shots[protocol.shots.length - 1];
  if (!last || last[0] !== lastProtocol?.marker) return undefined;
  const cut = lastProtocol.cut?.match(/^At (\d{2}):([0-5]\d)\.(\d{3})$/u);
  const startSec = cut ? Number(cut[1]) * 60 + Number(cut[2]) + Number(cut[3]) / 1000 : 0;
  if (startSec >= durationSec) return undefined;
  return { marker: last[0], startSec, endSec: durationSec, prompt: description.slice(last.index).trim() };
};

const locateSegment = (
  project: HandoffProject, planId: string, segmentId: string,
): { plan?: VideoSequencePlan; segment?: VideoSegment; previous?: VideoSegment; issue?: string } => {
  const plans = project.sequencePlans.filter((plan) => plan.id === planId);
  if (plans.length !== 1) return { issue: '分段计划不存在或身份不唯一，不能确定上段提示词。' };
  const plan = plans[0];
  const segments = plan.segments.filter((segment) => segment.id === segmentId);
  if (segments.length !== 1) return { issue: '当前分段不存在或身份不唯一，不能确定上段提示词。' };
  const segment = segments[0];
  const index = plan.segments.indexOf(segment);
  if (segment.index !== index + 1 || plan.segments.some((item, position) => item.index !== position + 1)
    || new Set(plan.segments.map((item) => item.id)).size !== plan.segments.length) {
    return { issue: '分段顺序或编号不一致，请先确认分段计划；不会跳过缺失段借用其他提示词。' };
  }
  if (!finitePositive(segment.durationSec)) return { issue: '当前分段缺少有效时长，不能建立文本衔接。' };
  return { plan, segment, ...(index > 0 ? { previous: plan.segments[index - 1] } : {}) };
};

const preparedStamp = (context: SequencePromptHandoffContext): SequencePromptHandoffStamp => ({
  version: SEQUENCE_PROMPT_HANDOFF_VERSION,
  ...(context.promptFormat ? { promptFormat: context.promptFormat } : {}),
  projectId: context.projectId,
  planId: context.planId,
  segmentId: context.segmentId,
  segmentIndex: context.segmentIndex,
  previousSegmentId: context.previousSegmentId,
  previousSegmentIndex: context.previousSegmentIndex,
  previousStoryboardId: context.previousStoryboardId,
  previousPromptFingerprint: context.previousPromptFingerprint,
  sourceFingerprint: context.sourceFingerprint,
  openingOverlapSec: SEQUENCE_PROMPT_OPENING_OVERLAP_SEC,
});

export const buildSequencePromptHandoff = (
  project: HandoffProject, planId: string, segmentId: string,
  format: SequencePromptFormat = 'h3',
  previousPrompt: 'required' | 'when-available' = 'required',
): SequencePromptHandoffBuildResult => {
  const { plan, segment, previous, issue } = locateSegment(project, planId, segmentId);
  if (issue || !plan || !segment) return { issue };
  // The first segment has no preceding scene. No media dependency is created.
  if (!previous) return {};
  // A selected segment can be authored independently. Only real, current
  // predecessor text is consumed; absence never substitutes another segment.
  const unavailable = (issue: string): SequencePromptHandoffBuildResult =>
    previousPrompt === 'when-available' ? {} : { issue };
  const precedingBoards = project.storyboards.filter((board) => board.id === previous.storyboardId);
  const board = precedingBoards.length === 1 ? precedingBoards[0] : undefined;
  if (!board || board.id === plan.masterStoryboardId || board.sequencePlanId !== plan.id
    || board.segmentId !== previous.id || board.segmentIndex !== previous.index
    || !finitePositive(previous.durationSec) || board.durationSec !== previous.durationSec) {
    return unavailable(`第 ${previous.index} 段尚无正确关联的最终提示词，请先完成该段提示词；不会跳段或借用全片总稿。`);
  }
  if (previous.status === 'stale') {
    return unavailable(`第 ${previous.index} 段剧情已修改，旧提示词尚未更新，请先完成该段提示词。`);
  }
  if (board.promptPlan?.canonicalPrompt && board.promptPlan.canonicalPrompt !== board.finalPrompt) {
    return unavailable(`第 ${previous.index} 段的正文与生成快照不一致，请先更新该段最终提示词。`);
  }
  let previousPromptKind: SequencePromptHandoffContext['previousPromptKind'];
  let previousFinalPrompt: string;
  if (format === 'seedance') {
    if (!currentSeedance(project, board)) {
      return unavailable(`第 ${previous.index} 段的中文 Seedance 稿已失效或尚未完整保存，请先更新该段 Seedance 提示词。`);
    }
    previousPromptKind = 'seedance';
    previousFinalPrompt = board.seedance25Output!.promptZh;
  } else if (format === 'wan3' || format === 'happywan') {
    const output = board.modelPromptOutputs?.[format];
    if (!output?.promptZh?.trim() || !currentModelPrompt(project, board, format)) {
      return unavailable(`第 ${previous.index} 段的中文${format === 'wan3' ? 'Wan 3.0' : 'HappyWan'}稿已失效或尚未完整保存，请先更新该段提示词。`);
    }
    previousPromptKind = 'model-prompt';
    previousFinalPrompt = output.promptZh;
  } else if (text(board.officialPromptZh).trim()) {
    if (!hasCurrentOfficialH3Prompt(board)) {
      return unavailable(`第 ${previous.index} 段的中文H3稿已失效或尚未完整保存，请先更新该段提示词。`);
    }
    previousPromptKind = 'official-h3';
    previousFinalPrompt = board.officialPromptZh!;
  } else if (board.promptTrace?.mode === 'text-api' && text(board.finalPrompt).trim()
    && board.promptTrace.convertedPromptFingerprint === sourceContentHash(board.finalPrompt)
    && (!board.promptPlan?.canonicalPrompt || board.promptPlan.canonicalPrompt === board.finalPrompt)) {
    previousPromptKind = 'canonical';
    previousFinalPrompt = board.finalPrompt;
  } else {
    return unavailable(`第 ${previous.index} 段尚未保存AI生成的最终中文提示词，请先完成该段；分镜草稿不作为最终衔接依据。`);
  }
  const lastShot = lastPromptShot(previousFinalPrompt, previousPromptKind, previous.durationSec);
  const previousTailWindow = { startSec: Math.max(0, previous.durationSec - 2), endSec: previous.durationSec };
  const evidence: Omit<SequencePromptHandoffContext, 'sourceFingerprint'> = {
    version: SEQUENCE_PROMPT_HANDOFF_VERSION,
    ...(format !== 'h3' ? { promptFormat: format } : {}),
    projectId: project.id,
    planId: plan.id,
    segmentId: segment.id,
    segmentIndex: segment.index,
    durationSec: segment.durationSec,
    segmentContent: text(segment.content),
    previousSegmentId: previous.id,
    previousSegmentIndex: previous.index,
    previousStoryboardId: board.id,
    previousDurationSec: previous.durationSec,
    previousSegmentContent: text(previous.content),
    previousPromptKind,
    previousFinalPrompt,
    ...(lastShot ? { previousLastShot: lastShot } : {}),
    previousTailWindow,
    previousEntryState: text(previous.entryState),
    previousExitState: text(previous.exitState),
    previousContinuityPack: text(previous.continuityPack),
    entryState: text(segment.entryState),
    exitState: text(segment.exitState),
    continuityPack: text(segment.continuityPack),
    transitionHint: text(segment.transitionHint),
    openingOverlapSec: SEQUENCE_PROMPT_OPENING_OVERLAP_SEC,
    openingTiming: {
      contractVersion: SEQUENCE_PROMPT_HANDOFF_TIMING_VERSION,
      previousPromptEvidence: {
        source: 'previousFinalPrompt', literalLastShot: 'previousLastShot',
        access: 'read-only-text-provenance', coordinate: 'previous-segment-seconds',
        ...previousTailWindow,
        usage: 'infer-terminal-action-state-only-not-replay-duration',
      },
      currentOpeningWindow: {
        coordinate: 'current-segment-seconds', startSec: 0,
        endSec: SEQUENCE_PROMPT_OPENING_OVERLAP_SEC,
        maxEndSec: SEQUENCE_PROMPT_MAX_OPENING_OVERLAP_SEC,
        placement: 'inside-existing-first-shot',
      },
      currentStoryStartsAtSec: SEQUENCE_PROMPT_OPENING_OVERLAP_SEC,
      currentStoryStartsNoLaterThanSec: SEQUENCE_PROMPT_MAX_OPENING_OVERLAP_SEC,
      currentStorySource: 'segmentContent',
      remainderOfFirstShot: 'advance-current-story-without-extending-replay',
      previousWholeShotReplay: 'not-allowed', previousDialogueReplay: 'not-allowed',
      additionalShotOrCut: 'not-allowed', overlapIncludedInSegmentDuration: true,
      firstShotTimingInstruction: 'previousTailWindow的上段末1–2秒只供读取、理解末端动作，previousLastShot整镜也只作只读证据，不是下段复播时长。仅在既有首镜正文内标清“本段0.00–0.50秒：接续上段末端动作；从0.50秒起：立即推进本段新动作或对白”，首镜剩余时间不得继续重演上段。若动作确需微调，由AI明确实际短重合的结束时刻并同步新内容起点，最晚0.80秒即推进本段；0.80秒是上限，不是默认复播时长，更不是整个首镜。不能复制上段完整末镜、已说完对白或其他旧事件，不新增镜头或At切点，短重合计入既定段长，不把15秒变成15.5秒。原文明确换场或跳时则保留原转场，不虚构连续动作，也不借此回放上段。',
    },
    previousPromptFingerprint: promptHash(previousFinalPrompt),
    ...(format === 'seedance' ? { previousTargetSourceFingerprint: board.seedance25Output!.sourceFingerprint }
      : format === 'wan3' || format === 'happywan' ? { previousTargetSourceFingerprint: board.modelPromptOutputs?.[format]?.sourceFingerprint || '' } : {}),
  };
  const context = { ...evidence, sourceFingerprint: sourceContentHash(JSON.stringify(evidence)) };
  return { context, stamp: preparedStamp(context) };
};

export const SEQUENCE_PROMPT_HANDOFF_ZERO_TIMING_VERSION = 'sequence-prompt-opening-zero-v3' as const;

/** The original context and its serialized timing belong to saved provenance.
 * Construct H3 authoring evidence separately so old stamps keep their meaning. */
export function sequencePromptHandoffEvidence(context: SequencePromptHandoffContext) {
  const { firstShotTimingInstruction: _legacyProse, ...openingTiming } = context.openingTiming;
  if (context.promptFormat) return { ...context, openingTiming };
  const { previousLastShot, previousFinalPrompt } = context;
  // A token in a full-reference last shot may belong to a different person in
  // the current segment. Only the explicit identities accompany that excerpt.
  const previousSubjectDefinitions = previousLastShot && context.previousPromptKind === 'official-h3'
    ? /^subject_definitions:\s*([\s\S]*?)(?=^summary:)/mu.exec(previousFinalPrompt)?.[1].trim() : undefined;
  return {
    segmentContent: context.segmentContent,
    durationSec: context.durationSec,
    previousExitState: context.previousExitState,
    entryState: context.entryState,
    exitState: context.exitState,
    continuityPack: context.continuityPack,
    transitionHint: context.transitionHint,
    ...(previousSubjectDefinitions ? { previousSubjectDefinitions } : {}),
    ...(previousLastShot ? { previousLastShot } : { previousFinalPrompt }),
    openingTiming: {
      contractVersion: SEQUENCE_PROMPT_HANDOFF_ZERO_TIMING_VERSION,
      previousPromptEvidence: {
        source: previousLastShot ? 'previousLastShot' : 'previousFinalPrompt',
        access: 'read-only-text-provenance',
        usage: 'infer-terminal-state-only',
      },
      currentStoryStartsAtSec: 0,
      currentStorySource: 'segmentContent',
    },
    firstShotPerformance: {
      visualDescription: '连续场景在切点已经成立的人物姿态、接触点、持物与机位关系。原文换场或跳时按新时空开场。',
      events: [{ startSec: 0, source: 'segmentContent', action: '从本段第一项尚未发生的内容起演；跨段动作从已到达的位置继续，停顿或对白按本段实际顺序安排。' }],
    },
  };
}

const resultFingerprint = (board: Storyboard, format: SequencePromptFormat = 'h3'): string => sourceContentHash(JSON.stringify({
  id: board.id,
  planId: board.sequencePlanId,
  segmentId: board.segmentId,
  segmentIndex: board.segmentIndex,
  durationSec: board.durationSec,
  finalPrompt: promptText(board.finalPrompt),
  canonicalPrompt: promptText(board.promptPlan?.canonicalPrompt || board.finalPrompt),
  ...(format === 'seedance' ? {
    seedancePromptZh: promptText(board.seedance25Output?.promptZh),
    seedanceSourceFingerprint: board.seedance25Output?.sourceFingerprint || '',
  } : format === 'wan3' || format === 'happywan' ? {
    modelPromptZh: promptText(board.modelPromptOutputs?.[format]?.promptZh),
    modelSourceFingerprint: board.modelPromptOutputs?.[format]?.sourceFingerprint || '',
  } : { officialPromptZh: promptText(board.officialPromptZh) }),
}));

/** Keep an existing prompt, its pictures and its handoff when only the segment number moved. */
export const retargetSequenceStoryboards = (
  project: HandoffProject, plan: VideoSequencePlan,
): Storyboard[] => {
  const byId = new Map(plan.segments.map((segment) => [segment.id, segment]));
  let moved = false;
  const indexed = project.storyboards.map((board) => {
    if (board.sequencePlanId !== plan.id || !board.segmentId) return board;
    const segment = byId.get(board.segmentId);
    if (!segment || segment.storyboardId !== board.id) return board;
    if (board.segmentIndex === segment.index && board.segmentCount === plan.segments.length
      && board.globalStartSec === segment.globalStartSec && board.globalEndSec === segment.globalEndSec) return board;
    moved = true;
    return {
      ...board, segmentIndex: segment.index, segmentCount: plan.segments.length,
      globalStartSec: segment.globalStartSec, globalEndSec: segment.globalEndSec,
    };
  });
  if (!moved) return project.storyboards;
  const located: HandoffProject = {
    ...project,
    sequencePlans: project.sequencePlans.map((item) => item.id === plan.id ? plan : item),
    storyboards: indexed,
  };
  return indexed.map((board) => {
    if (board.sequencePlanId !== plan.id || !board.segmentId || byId.get(board.segmentId)?.storyboardId !== board.id) return board;
    let next = board;
    for (const format of ['h3', 'seedance', 'wan3', 'happywan'] as const) {
      const saved = handoffFor(next, format);
      if (!saved?.resultFingerprint || !saved.sourceFingerprint) continue;
      const build = buildSequencePromptHandoff(located, next.sequencePlanId!, next.segmentId!, format);
      if (!build.context || !build.stamp
        || build.stamp.previousSegmentId !== saved.previousSegmentId
        || build.stamp.previousStoryboardId !== saved.previousStoryboardId
        || build.stamp.previousPromptFingerprint !== saved.previousPromptFingerprint) continue;
      if (saved.segmentIndex === build.stamp.segmentIndex
        && saved.previousSegmentIndex === build.stamp.previousSegmentIndex
        && saved.sourceFingerprint === build.stamp.sourceFingerprint
        && saved.resultFingerprint === resultFingerprint(next, format)) continue;
      const { sourceFingerprint: _ignored, ...evidence } = build.context;
      const restoredHash = sourceContentHash(JSON.stringify({
        ...evidence, segmentIndex: saved.segmentIndex, previousSegmentIndex: saved.previousSegmentIndex,
      }));
      if (restoredHash !== saved.sourceFingerprint) continue;
      if (saved.resultFingerprint !== resultFingerprint({ ...next, segmentIndex: saved.segmentIndex }, format)) continue;
      const sealed = { ...build.stamp, storyboardId: next.id, resultFingerprint: resultFingerprint(next, format) };
      next = withHandoff(next, format, sealed);
    }
    return next;
  });
};

export const sealSequencePromptHandoff = (
  board: Storyboard, stamp: SequencePromptHandoffStamp,
): SequencePromptHandoffStamp => {
  const sealed = normalizeSequencePromptHandoffStamp({
    ...stamp, storyboardId: board.id, resultFingerprint: resultFingerprint(board, stamp.promptFormat || 'h3'),
  });
  if (!sealed || sealed.planId !== board.sequencePlanId || sealed.segmentId !== board.segmentId
    || sealed.segmentIndex !== board.segmentIndex || !text(board.finalPrompt).trim()
    || (stamp.promptFormat === 'seedance' && !text(board.seedance25Output?.promptZh).trim())
    || (stamp.promptFormat === 'wan3' && !text(board.modelPromptOutputs?.wan3?.promptZh).trim())
    || (stamp.promptFormat === 'happywan' && !text(board.modelPromptOutputs?.happywan?.promptZh).trim())) {
    throw new Error('文本衔接来源与当前分段不一致，不能保存为已对齐。');
  }
  return sealed;
};

export const stampSequencePromptHandoff = (
  board: Storyboard, context: SequencePromptHandoffContext,
): Storyboard => {
  const { sourceFingerprint, ...evidence } = context;
  if (sourceFingerprint !== sourceContentHash(JSON.stringify(evidence))) {
    throw new Error('上段文本衔接资料已变化，本次结果不能标记为已对齐。');
  }
  const stamp = sealSequencePromptHandoff(board, preparedStamp(context));
  return withHandoff(board, context.promptFormat || 'h3', stamp);
};

export interface SequencePromptHandoffStatus {
  kind: 'not-sequence' | 'first' | 'legacy' | 'current' | 'stale' | 'unavailable';
  label: string;
  issue?: string;
  previousSegmentIndex?: number;
}

export const getSequencePromptHandoffStatus = (
  board: Storyboard, project: HandoffProject,
  format: SequencePromptFormat = 'h3',
): SequencePromptHandoffStatus => {
  if (!board.sequencePlanId && !board.segmentId) return { kind: 'not-sequence', label: '独立提示词' };
  if (!board.sequencePlanId || !board.segmentId) return { kind: 'unavailable', label: '分段关联不完整', issue: '当前提示词缺少完整的分段关联。' };
  const location = locateSegment(project, board.sequencePlanId, board.segmentId);
  if (location.issue || !location.segment || location.segment.storyboardId !== board.id
    || location.segment.index !== board.segmentIndex || location.plan?.masterStoryboardId === board.id) {
    return { kind: 'unavailable', label: '分段关联已变化', issue: location.issue || '当前提示词不再对应此分段。' };
  }
  if (!location.previous) return { kind: 'first', label: '首段，无需上段衔接' };
  const previousSegmentIndex = location.previous.index;
  const rawStamp = handoffFor(board, format);
  if (!rawStamp) return { kind: 'legacy', label: '尚未按上段末镜对齐', previousSegmentIndex };
  const stamp = normalizeSequencePromptHandoffStamp(rawStamp);
  const build = buildSequencePromptHandoff(project, board.sequencePlanId, board.segmentId, format);
  if (!stamp || (stamp.promptFormat || 'h3') !== format || (format === 'seedance' && !currentSeedance(project, board))
    || ((format === 'wan3' || format === 'happywan') && !currentModelPrompt(project, board, format))
    || !build.stamp || stamp.projectId !== project.id || stamp.planId !== board.sequencePlanId || stamp.segmentId !== board.segmentId
    || stamp.segmentIndex !== board.segmentIndex || stamp.storyboardId !== board.id
    || stamp.previousSegmentId !== build.stamp.previousSegmentId
    || stamp.previousSegmentIndex !== build.stamp.previousSegmentIndex
    || stamp.previousStoryboardId !== build.stamp.previousStoryboardId
    || stamp.previousPromptFingerprint !== build.stamp.previousPromptFingerprint
    || stamp.sourceFingerprint !== build.stamp.sourceFingerprint
    || stamp.resultFingerprint !== resultFingerprint(board, format)) {
    return { kind: 'stale', label: '衔接依据或本稿已变化，需重新对齐', previousSegmentIndex,
      issue: build.issue || '保存时的上段末镜、本段剧情、最终提示词或衔接时间合同与当前内容不一致，旧稿不会自动视为已按新规则修复。' };
  }
  return { kind: 'current', label: `已按第 ${previousSegmentIndex} 段末镜完成文本衔接`, previousSegmentIndex };
};

export const isSequencePromptHandoffCurrent = (board: Storyboard, project: HandoffProject, format: SequencePromptFormat = 'h3'): boolean => (
  ['not-sequence', 'first', 'current'].includes(getSequencePromptHandoffStatus(board, project, format).kind)
);

const lastShotKey = (shot: NonNullable<SequencePromptHandoffContext['previousLastShot']>): string => (
  JSON.stringify([shot.marker, shot.startSec, shot.endSec, promptText(shot.prompt)])
);

/** Opening-only edits change the full previous prompt hash. A follower that
 * was already aligned stays aligned when that previous last shot is unchanged. */
export const resealFollowingHandoffIfPreviousTailUnchanged = <T extends HandoffProject>(
  before: T, after: T, repairedBoardId: string, format: SequencePromptFormat = 'h3',
): T => {
  let storyboards = after.storyboards;
  let changed = false;
  for (const board of after.storyboards) {
    if (board.id === repairedBoardId || !board.sequencePlanId || !board.segmentId
      || handoffFor(board, format)?.previousStoryboardId !== repairedBoardId) continue;
    const beforeBoard = before.storyboards.find((item) => item.id === board.id);
    if (!beforeBoard || getSequencePromptHandoffStatus(beforeBoard, before, format).kind !== 'current') continue;
    const previousBuild = buildSequencePromptHandoff(before, board.sequencePlanId, board.segmentId, format);
    const nextBuild = buildSequencePromptHandoff(after, board.sequencePlanId, board.segmentId, format);
    const previousShot = previousBuild.context?.previousLastShot;
    const nextShot = nextBuild.context?.previousLastShot;
    if (!previousShot || !nextShot || nextBuild.issue || !nextBuild.context
      || previousBuild.context?.previousPromptKind !== nextBuild.context.previousPromptKind
      || lastShotKey(previousShot) !== lastShotKey(nextShot)) continue;
    try {
      const resealed = stampSequencePromptHandoff(board, nextBuild.context);
      storyboards = storyboards.map((item) => item.id === board.id ? resealed : item);
      changed = true;
    } catch {
      // A changed timing contract stays stale until an explicit repair.
    }
  }
  return changed ? { ...after, storyboards } : after;
};
