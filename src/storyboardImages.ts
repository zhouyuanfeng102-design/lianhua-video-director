import type {
  AssetRole,
  AssetType,
  Character,
  ImageGenerationTask,
  ImageVariant,
  Location,
  Prop,
  ReferenceAsset,
  ReferenceRole,
  Scene,
  StoryAnalysisCharacter,
  Storyboard,
  StoryboardImageFrameMetadata,
  VideoShot,
} from './types';
import { enqueueImageTask } from './imageTaskQueue';
import { isGenerationTaskCancelledError } from './generationTaskCancellation';
import { assertValidFinalImagePrompt } from './imagePromptRules';
import type { ImagePromptFormat } from './imagePromptRules';
import { buildLandscapeImageSource, landscapePropStates } from './imageLocationScope';
import {
  appendLegacyMorphologyDescription,
  getImageMorphologyNegativePrompt,
  imageWorkbenchEntityToForm,
  normalizeCharacterMorphologyForPersistence,
  resolveExplicitImageCharacterMorphology,
} from './imageGeneration';
import { publicVideoContinuityLock } from './videoPrivateScope';
import { resolveCharacterAlias } from './characterParticipation';
import { readStoryboardImageH3Source } from './storyboardImageH3Source';
export { readStoryboardImageH3Source } from './storyboardImageH3Source';
import { storyboardImageReferenceRole, storyboardReferenceCharacters } from './storyboardImageReferences';
import { DEFAULT_FIRST_PERSON_SUBJECT } from './semanticEvents';
import { buildStoryboardImageBaseName, createStoryboardImageNameAllocator } from './storyboardImageNames';
import type { StoryboardImageFramePlan } from './storyboardImagePlan';
import type { ResolvedImageOutputSize } from './imageOutputSize';
import type { ImageResolutionPlan } from './imageResolution';
import type { VideoPromptFormat } from './videoGenerationTypes';
import {
  hasExplicitClothingStateChange,
  resolveNsfwShotContinuityBoundaries,
} from './continuity';
import {
  characterNsfwProfileText,
  filterNsfwPrivateProfileAssetsForShot,
  isNsfwPrivateProfileAsset,
  nsfwPrivatePartForAsset,
  nsfwPrivateProfilePartsForCharacter,
  nsfwPrivateReferenceResponsibility,
} from './nsfwPrivateAssets';
import {
  getMorphologyPromptLocks,
} from './characterMorphology';

export type StoryboardImageBatchMode = 'boundary-frames' | 'storyboard-shots';
export type StoryboardImagePurpose = 'first-frame' | 'last-frame' | 'storyboard-shot' | 'landscape-scene';

export interface StoryboardImageRequest extends StoryboardImageFrameMetadata {
  purpose: StoryboardImagePurpose;
  name: string;
  storyboardId: string;
  shotId: string;
  shotIndex: number;
  assetKind: ImageGenerationTask['assetKind'];
  assetType: AssetType;
  assetRole: AssetRole;
  referenceRole: ReferenceRole;
  imageVariant: ImageVariant;
  /** Ordered real image assets available to lock this shot's identity/space. */
  referenceAssetIds: string[];
  /** User-checked global or per-shot references that must take priority over inferred supplemental assets. */
  primaryReferenceAssetIds: string[];
  /** Selected-frame and project facts for the text converter; never send directly to an image model. */
  conversionSource: string;
  /** Authored spatial facts for this exact still only; never the full timed shot. */
  currentFrameSpatialSource?: string;
  width: number;
  height: number;
  /** Explicit per-batch pixel selection; absent on legacy requests. */
  sizeOverride?: boolean;
  resolutionPlan?: ImageResolutionPlan;
}

/** Apply only image-output parameters, never the video storyboard or its H3.
 * The last specification line is the builder's own metadata, after all source
 * story text. Replacing it keeps explicit pixel choices out of user prose. */
export const applyStoryboardImageOutputSize = <T extends StoryboardImageRequest>(
  request: T,
  size: ResolvedImageOutputSize,
): T => {
  if (size.issue) throw new Error(`分镜图片分辨率无效：${size.issue}`);
  let conversionSource = request.conversionSource;
  if (size.sizeOverride) {
    const landscapeScene = request.purpose === 'landscape-scene';
    const specification = `画面规格：${size.resolutionPlan ? `${size.resolutionPlan.tier}，` : ''}${size.width}×${size.height} 像素，构图宽高比 ${size.resolutionPlan?.logicalAspectRatio || `${size.width}:${size.height}`}，${landscapeScene
      ? '单幅无人风景场景，保留地点空间结构与静态视点'
      : '单幅镜头画面，保留镜头原有主体数量与取景；不得增添重复人物或拼接画面'}；分辨率只规定输出规格。本次图片分辨率独立于视频输出分辨率。`;
    const lines = conversionSource.split('\n');
    let specIndex = lines.length - 1;
    while (specIndex >= 0 && !lines[specIndex].startsWith('画面规格：')) specIndex -= 1;
    if (specIndex >= 0) lines[specIndex] = specification;
    else lines.push(specification);
    conversionSource = lines.join('\n');
  }
  return { ...request, width: size.width, height: size.height, sizeOverride: size.sizeOverride, resolutionPlan: size.resolutionPlan, conversionSource };
};

/** Immutable converter identity attached before a storyboard image enters the queue. */
export interface StoryboardImagePromptTrace {
  imagePromptRuleSetId: NonNullable<ImageGenerationTask['imagePromptRuleSetId']>;
  imagePromptRuleSetName?: ImageGenerationTask['imagePromptRuleSetName'];
  imagePromptRuleSetVersion: NonNullable<ImageGenerationTask['imagePromptRuleSetVersion']>;
  imagePromptPresetId: NonNullable<ImageGenerationTask['imagePromptPresetId']>;
  imagePromptPresetName?: ImageGenerationTask['imagePromptPresetName'];
  imagePromptPresetVersion: NonNullable<ImageGenerationTask['imagePromptPresetVersion']>;
  imagePromptFormat: NonNullable<ImageGenerationTask['imagePromptFormat']>;
}

/** A queueable image request must identify the exact converter rule and preset. */
export type StoryboardImageGenerationRequest = StoryboardImageRequest & StoryboardImagePromptTrace;

export interface StoryboardImageBuildContext {
  /** Project name used as the stable prefix for generated image task names. */
  projectName?: string;
  characters: readonly Character[];
  locations: readonly Location[];
  props: readonly Prop[];
  scenes: readonly Scene[];
  assets: readonly ReferenceAsset[];
  /** Reserve queued/running names too, before their result assets exist. */
  generationTaskNames?: readonly string[];
  /** Batch-level text-AI decision of who is physically visible in each shot.
   * An empty array is authoritative for a pure environment/object shot. */
  visibleCharacterNamesByShotId?: Readonly<Record<string, readonly string[]>>;
  /** Prevent H3-specific authored text from overriding another selected model's shot facts. */
  promptFormat?: VideoPromptFormat;
  /** Adopted story-conversion scenes. scene.location is the current place. */
  visualScenes?: readonly StoryboardImageVisualScene[];
}

export interface StoryboardImageVisualScene {
  id: string;
  chapterId?: string;
  title?: string;
  location?: string;
}

const storyboardImageH3Source = (
  storyboard: Storyboard,
  promptFormat?: VideoPromptFormat,
) => promptFormat && promptFormat !== 'h3'
  ? undefined
  : readStoryboardImageH3Source(storyboard);

export interface StoryboardImageBatchLease {
  key: string;
  bindingEpoch: number;
}

export interface StoryboardImageBatchLifecycle {
  begin: (key: string) => StoryboardImageBatchLease | null;
  finish: (lease: StoryboardImageBatchLease) => void;
  invalidateBindings: () => void;
  trackSubmission: (lease: StoryboardImageBatchLease, taskId: string) => void;
  trackBatchSubmissions: (lease: StoryboardImageBatchLease, taskIds: readonly string[]) => void;
  releaseCancelledQueuedBatches: (isTaskActive: (taskId: string) => boolean) => void;
  revokeMissingSubmissions: (isTaskActive: (taskId: string) => boolean) => void;
  isActive: (key: string) => boolean;
  canBind: (lease: StoryboardImageBatchLease) => boolean;
  canSubmit: (lease: StoryboardImageBatchLease) => boolean;
}

/** Own duplicate-start guards and binding invalidation above any one view mount. */
export const createStoryboardImageBatchLifecycle = (): StoryboardImageBatchLifecycle => {
  let bindingEpoch = 0;
  const activeBatches = new Map<string, StoryboardImageBatchLease>();
  const submissionTasks = new Map<StoryboardImageBatchLease, string>();
  const batchSubmissionTasks = new Map<StoryboardImageBatchLease, readonly string[]>();
  const revokedSubmissions = new WeakSet<StoryboardImageBatchLease>();
  return {
    begin: (key) => {
      if (activeBatches.has(key)) return null;
      const lease = { key, bindingEpoch };
      activeBatches.set(key, lease);
      return lease;
    },
    finish: (lease) => {
      if (activeBatches.get(lease.key) === lease) activeBatches.delete(lease.key);
      submissionTasks.delete(lease);
      batchSubmissionTasks.delete(lease);
    },
    invalidateBindings: () => {
      bindingEpoch += 1;
    },
    trackSubmission: (lease, taskId) => {
      if (activeBatches.get(lease.key) !== lease) return;
      submissionTasks.set(lease, taskId);
      batchSubmissionTasks.set(lease, [taskId]);
    },
    trackBatchSubmissions: (lease, taskIds) => {
      if (activeBatches.get(lease.key) === lease && taskIds.length) {
        batchSubmissionTasks.set(lease, [...new Set(taskIds)]);
      }
    },
    // Explicit queue cancellation can release a batch while its inert FIFO
    // callbacks still wait behind unrelated work. Do not release untracked
    // planning, any active worker, or a replacement lease for the same board.
    releaseCancelledQueuedBatches: (isTaskActive) => {
      batchSubmissionTasks.forEach((taskIds, lease) => {
        if (taskIds.some(isTaskActive)) return;
        if (activeBatches.get(lease.key) === lease) activeBatches.delete(lease.key);
        revokedSubmissions.add(lease);
        submissionTasks.delete(lease);
        batchSubmissionTasks.delete(lease);
      });
    },
    // A later redo cannot reauthorize the old worker. Unrelated history edits
    // leave still-present queued tasks authorized.
    revokeMissingSubmissions: (isTaskActive) => {
      submissionTasks.forEach((taskId, lease) => {
        if (!isTaskActive(taskId)) revokedSubmissions.add(lease);
      });
    },
    isActive: (key) => activeBatches.has(key),
    canBind: (lease) => (
      activeBatches.get(lease.key) === lease
      && lease.bindingEpoch === bindingEpoch
    ),
    canSubmit: (lease) => (
      activeBatches.get(lease.key) === lease
      && !revokedSubmissions.has(lease)
    ),
  };
};

export interface StoryboardImageBindingDecisionInput {
  lifecycleCurrent: boolean;
  taskTracked: boolean;
  storyboardPresent: boolean;
  sourceUnchanged: boolean;
}

export interface StoryboardImageBindingDecision {
  shouldBind: boolean;
  warning?: string;
}

/** Explain why a completed image may be saved but must not mutate a stale board. */
export const resolveStoryboardImageBinding = (
  input: StoryboardImageBindingDecisionInput,
): StoryboardImageBindingDecision => {
  if (!input.storyboardPresent) {
    return {
      shouldBind: false,
      warning: '原分镜已不存在，图片已保存到资产库但未自动绑定。',
    };
  }
  if (!input.lifecycleCurrent) {
    return {
      shouldBind: false,
      warning: '生成期间项目状态已撤销、重做或恢复，图片已保存到资产库但未自动绑定。',
    };
  }
  if (!input.taskTracked) {
    return {
      shouldBind: false,
      warning: '原图片任务已不存在或被移除，图片已保存到资产库但未自动绑定。',
    };
  }
  if (!input.sourceUnchanged) {
    return {
      shouldBind: false,
      warning: '生成期间分镜内容已变化，图片已保存到资产库但未自动绑定。',
    };
  }
  return { shouldBind: true };
};

/** A whole-storyboard image run has a durable binding batch id. Its first
 * successful image replaces the older automatic storyboard-frame selection;
 * later successes retain other slots in this same run. History pixels are
 * never deleted. Legacy/per-shot requests without that id keep slot semantics. */
export const samePurposeGeneratedStoryboardAssetIds = (
  assets: readonly ReferenceAsset[],
  storyboardId: string,
  request: Pick<StoryboardImageRequest, 'shotId' | 'imageVariant' | 'imageFrameIndex' | 'imageFrameCount' | 'imageFrameBatchId'>,
): string[] => assets
  .filter((asset) => {
    if (asset.source !== 'generated' || asset.sourceStoryboardId !== storyboardId
      || asset.imageVariant !== request.imageVariant) return false;
    if (request.imageFrameBatchId && request.imageVariant === 'storyboard-frame') {
      if (asset.imageFrameBatchId !== request.imageFrameBatchId) return true;
      // Custom slots are segment-wide, not keyed by sourceShotId or total.
      // A reselected moment may legitimately move to another original shot.
      return request.imageFrameIndex !== undefined
        ? asset.imageFrameIndex === request.imageFrameIndex
        : asset.imageFrameIndex === undefined && asset.sourceShotId === request.shotId;
    }
    return asset.sourceShotId === request.shotId
      && asset.imageFrameIndex === request.imageFrameIndex
      && asset.imageFrameCount === request.imageFrameCount;
  })
  .map((asset) => asset.id);

const cleanText = (value: unknown): string => String(value || '').replace(/\s+/gu, ' ').trim();

/** Retain all authored identity facts. Add template locks only for an explicit
 * concrete morphology; prose and unknown/auto shapes are interpreted by AI. */
const characterMorphologyPromptLines = (character: Character): string[] => {
  const item = character as Character & {
    morphology?: string;
    bodyPlan?: string;
  };
  const resolved = resolveExplicitImageCharacterMorphology(item);
  const locks = resolved ? getMorphologyPromptLocks(resolved) : undefined;
  return [
    line('物种形态', resolved?.summary || item.morphology),
    line('身体结构', item.bodyPlan || resolved?.bodyPlan),
    line('物种结构正向锁', locks?.positiveText),
    line('物种结构防漂移', locks?.negativeText),
  ].filter(Boolean);
};

const clippedStory = (value: unknown, maxChars = 6000): string => {
  const story = cleanText(value);
  if (story.length <= maxChars) return story;
  return `${story.slice(0, maxChars - 1)}…`;
};

const canvasForAspectRatio = (aspectRatio: string): { width: number; height: number } => {
  const match = cleanText(aspectRatio).match(/(\d+(?:\.\d+)?)\s*[:x×]\s*(\d+(?:\.\d+)?)/u);
  const ratio = match ? Number(match[1]) / Number(match[2]) : 16 / 9;
  if (ratio < 0.9) return { width: 1024, height: 1536 };
  if (ratio <= 1.1) return { width: 1024, height: 1024 };
  return { width: 1536, height: 1024 };
};

const line = (label: string, value: unknown): string => {
  const text = cleanText(value);
  return text ? `${label}：${text}` : '';
};

interface FinalPromptShotSegment {
  startSec: number;
  endSec: number;
  text: string;
}

const finalPromptShotSegments = (value: unknown): FinalPromptShotSegment[] => {
  const prompt = String(value || '').trim();
  const matches = Array.from(
    prompt.matchAll(/【\s*(\d+(?:\.\d+)?)s\s*[-–—~～至]\s*(\d+(?:\.\d+)?)s\s*】/gu),
  );
  return matches.map((match, index) => ({
    startSec: Number(match[1]),
    endSec: Number(match[2]),
    text: cleanText(prompt.slice(match.index, matches[index + 1]?.index ?? prompt.length)),
  }));
};

const authoritativeShotDescription = (
  storyboard: Storyboard,
  shot: VideoShot,
  promptFormat?: VideoPromptFormat,
): string => {
  const shotOffset = storyboard.shots.findIndex((item) => item.id === shot.id);
  const officialShot = storyboardImageH3Source(storyboard, promptFormat)?.shots[shotOffset];
  if (officialShot) return officialShot;
  const segments = finalPromptShotSegments(storyboard.finalPrompt);
  const matchingTimes = segments.find((segment) => (
    Math.abs(segment.startSec - shot.startSec) <= 0.02
    && Math.abs(segment.endSec - shot.endSec) <= 0.02
  ));
  if (matchingTimes?.text) return matchingTimes.text;
  if (segments.length === storyboard.shots.length && shotOffset >= 0) {
    return segments[shotOffset]?.text || shot.prompt;
  }
  return shot.prompt;
};

export const buildStoryboardVisibleCharacterAnalysisShots = (
  storyboard: Storyboard,
  promptFormat?: VideoPromptFormat,
): Array<{
  id: string;
  index: number;
  subject: string;
  action: string;
  result: string;
  description: string;
}> => {
  const subjectDefinitions = storyboardImageH3Source(storyboard, promptFormat)?.subjectDefinitions;
  return storyboard.shots.map((shot) => ({
    id: shot.id,
    index: shot.index,
    subject: shot.subject,
    action: shot.action,
    result: shot.result,
    description: [
      authoritativeShotDescription(storyboard, shot, promptFormat),
      line('最终 H3 主体标签对应（仅供姓名解析，不表示这些人全部入画）', subjectDefinitions),
    ].filter(Boolean).join('\n'),
  }));
};

const storyboardHasDynamicClothing = (storyboard: Storyboard): boolean => hasExplicitClothingStateChange([
  storyboard.sourceStoryContent,
  ...(storyboard.sourceSceneSnapshots || []).map((scene) => scene.content),
  ...storyboard.shots.flatMap((shot) => [shot.purpose, shot.action, shot.result, shot.prompt]),
].filter(Boolean).join('\n'));

const imageSafeGlobalLock = (storyboard: Storyboard): string => {
  const lock = cleanText(publicVideoContinuityLock(storyboard.globalLock));
  if (!lock || !storyboardHasDynamicClothing(storyboard)) return lock;
  return lock
    .replace(/默认衣橱\/身份服装基底\s*[：:]/gu, '衣橱基底（不是本镜着装指令）：')
    .replace(/[，,；;]{2,}/gu, '，')
    .trim();
};

// The legacy camera field can describe both the initial view and its later
// travel. Keep the authored initial framing up to the first change of moment.
const beforeFrameChange = (value?: string): string => (value || '')
 .split(/随后|紧?接着|然后|(?:最终|最后)(?=落在|停在|移至|拉至|切至)|(?:至)?本段\s*\d+(?:\.\d+)?\s*(?:秒|[–—~-])|\b(?:then|afterwards|finally|from \d+(?:\.\d+)? to \d+(?:\.\d+)? seconds)\b|<d>|<sound>/iu)[0]
 .replace(/[\s，,；;]+$/u, '').trim();

const openingClause = (value: string): string => beforeFrameChange(value)
 .split(/(?:[。！？；;\n]|[.!?](?=\s|$))/u)[0].trim();

/** New H3 deliveries store the exact still. Older deliveries stored the
 * subject's opening pose separately from the source shot's camera and cast. */
export const storyboardOpeningFrameSource = (
  storyboard: Storyboard,
  shot: VideoShot,
  promptFormat?: VideoPromptFormat,
): string => {
  const offset = storyboard.shots.findIndex((entry) => entry.id === shot.id);
  const official = storyboardImageH3Source(storyboard, promptFormat)?.shots[offset];
  if (official) {
    const performance = storyboard.h3IdentityBindings?.performance?.shots.find((entry) => entry.shotIndex === shot.index);
    if (performance?.openingFrame?.trim()) return performance.openingFrame.trim();
    const description = performance?.visualDescription?.trim();
    const pairedDescription = description && official.includes(description) ? description : '';
    const body = (pairedDescription || official
     .replace(/^\[Shot\s*\d+\]\s*(?:At \d{2}:\d{2}\.\d{3}[,，\s]*)?/u, '')
     .replace(/^(?:人物身份|声音身份|Character identity|Voice identity)\s*[：:].*$/gimu, ''))
     .trim();
    const styleSentence = body.match(/^(?:画面风格\s*[：:][^。\n]*。|Picture style\s*:[^\n]*?\.)/iu)?.[0] || '';
    const actionBody = body.replace(/^(?:画面风格\s*[：:][^。\n]*。|Picture style\s*:[^\n]*?\.)(?:\s*)/iu, '');
    const opening = openingClause(actionBody);
    const proseCamera = beforeFrameChange(actionBody).match(/(?:^|[。！？；;\n]|[.!?]\s+)\s*((?:起始机位|镜头|摄影机|机位|(?:the )?camera\b)[^。！？；;\n]*)/iu)?.[1];
    const camera = openingClause((pairedDescription ? shot.camera : '') || proseCamera || shot.camera);
    const cast = (storyboard.h3CharacterParticipation?.characters || [])
     .filter((entry) => entry.shotIndex === shot.index && entry.evidence && official.includes(entry.evidence));
    // Being visible later in the shot says nothing about the cut-in. Only an
    // exclusively offscreen participant supplies a whole-shot visibility fact.
    const offscreen = cast.filter((entry) => entry.presence === 'offscreen'
      && !cast.some((other) => other.characterId === entry.characterId && other.presence === 'visible'));
    return [styleSentence, opening, line('切入机位与可见范围', camera !== opening ? camera : ''),
      line('本镜画外人物', [...new Set(offscreen.map((entry) => entry.name))].join('、'))]
     .filter(Boolean).join('\n');
  }
  const space = structuredVisibleSpace(storyboard, shot, promptFormat) || shot.space;
  const camera = authoritativeShotDescription(storyboard, shot, promptFormat).match(/(?:^|[；;\n])\s*镜头\s*[：:]\s*([^；;\n]*)/u)?.[1];
  return [line('切入空间', beforeFrameChange(space || shot.subject)), line('切入机位与可见范围', openingClause(camera || shot.camera)),
    line('起始光线', shot.lighting)].filter(Boolean).join('\n');
};

const sharedPromptLines = (
  storyboard: Storyboard,
  purpose?: StoryboardImagePurpose,
): string[] => [
  line('剧情标题', storyboard.sourceStoryTitle || '当前视频剧情'),
  // A first frame is an entry boundary. Supplying the whole removal/contact
  // chain here lets an image model jump straight to the shot's final state.
  line('剧情原文', purpose === 'first-frame'
    ? ''
    : clippedStory(storyboard.sourceStoryContent || storyboard.sourceSceneSnapshots?.map((scene) => scene.content).join('\n'))),
  line('全局人物、场景与道具连续性锁', purpose === 'first-frame' ? '' : imageSafeGlobalLock(storyboard)),
  line('承接上一段的可见状态', purpose === 'first-frame' ? '' : storyboard.continuityIn),
  line('交给下一段的可见状态', purpose === 'first-frame' ? '' : storyboard.continuityOut),
  line('视觉风格', storyboard.visualStyle),
  `画面规格：${cleanText(storyboard.aspectRatio) || '16:9'}，${cleanText(storyboard.resolution) || '高清'}，单幅画面。`,
].filter(Boolean);

const shotPromptLines = (shot: VideoShot, total: number): string[] => [
  `镜头位置：第 ${shot.index} 镜，共 ${total} 镜。`,
  line('本镜剧情目的', shot.purpose),
  line('画面主体与站位', shot.subject),
  line('结构化镜头空间关系', shot.space),
  line('结构化镜头人物朝向与运动方向', shot.direction),
  line('人物动作', shot.action),
  line('镜头景别、机位与运动', shot.camera),
  line('光线与环境气氛', shot.lighting),
].filter(Boolean);

const uniqueIds = (values: readonly (string | undefined)[]): string[] => Array.from(
  new Set(values.map((value) => cleanText(value)).filter(Boolean)),
);

export interface StoryboardReferenceImageLoader {
  readManagedImageDataUrl?: (payload: {
    relativePath: string;
    expectedChecksum?: string;
  }) => Promise<string | { dataUrl: string }>;
  downloadImage?: (
    remote: string | { url: string; headers?: Record<string, string> },
  ) => Promise<string>;
}

const supportedReferenceDataUrl = (value: unknown): string => {
  const dataUrl = String(value || '').trim();
  return /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/\s]+={0,2}$/iu.test(dataUrl)
    ? dataUrl
    : '';
};

/** Pixel/media validation shared by the ordinary picker and the explicitly
 * scoped private-shot route. It deliberately does not decide disclosure. */
export const hasUsableStoryboardReferencePixels = (
  asset: ReferenceAsset | undefined,
): asset is ReferenceAsset => Boolean(
  asset
  && !asset.missing
  && (asset.mediaType == null || asset.mediaType === 'image')
  && asset.type !== 'video'
  && asset.type !== 'audio'
  && asset.type !== 'clay-render'
  && (
    supportedReferenceDataUrl(asset.dataUrl)
    || asset.relativePath?.trim()
    || asset.url?.startsWith('lianhua-asset://')
    || /^https?:\/\//iu.test(asset.url || '')
  ),
);

/** Ordinary pickers and generic character locks must never expose a private
 * profile image. The per-shot path below opts in only after all NSFW gates. */
export const isUsableStoryboardReferenceAsset = (
  asset: ReferenceAsset | undefined,
): asset is ReferenceAsset => Boolean(
  hasUsableStoryboardReferencePixels(asset)
  && !isNsfwPrivateProfileAsset(asset)
);

/** Choose current entity references from an already-scoped pool, never the
 * whole asset library. Explicit selections survive unchanged. Automatic
 * history contributes one current image per entity (and per private part),
 * rather than every portrait/variant ever generated for that entity. */
export const selectStoryboardImageReferences = (
  referenceAssetIds: readonly string[],
  primaryReferenceAssetIds: readonly string[],
  context: Pick<StoryboardImageBuildContext, 'assets' | 'characters' | 'locations' | 'props'>,
): string[] => {
  const primaryIds = uniqueIds(primaryReferenceAssetIds);
  const primaryIdSet = new Set(primaryIds);
  const candidateIds = uniqueIds([...primaryIds, ...referenceAssetIds]);
  const assetsById = new Map(context.assets.map((asset) => [asset.id, asset]));
  type Owner = { key: string; assetIds: readonly string[] };
  const ownersByKey = new Map<string, Owner>();
  const boundOwnersByAssetId = new Map<string, Owner[]>();
  const ownerKey = (kind: string, id: string): string => JSON.stringify([kind, id]);
  for (const [kind, entities] of [
    ['character', context.characters],
    ['location', context.locations],
    ['prop', context.props],
  ] as const) {
    for (const entity of entities) {
      const owner = { key: ownerKey(kind, entity.id), assetIds: uniqueIds(entity.assetIds || []) };
      ownersByKey.set(owner.key, owner);
      for (const id of owner.assetIds) {
        const owners = boundOwnersByAssetId.get(id) || [];
        owners.push(owner);
        boundOwnersByAssetId.set(id, owners);
      }
    }
  }
  const groupFor = (asset: ReferenceAsset | undefined): { key: string; owner: Owner } | undefined => {
    if (!asset) return undefined;
    const directKey = asset.sourceEntityKind && asset.sourceEntityId
      ? ownerKey(asset.sourceEntityKind, asset.sourceEntityId)
      : undefined;
    const binding = asset.referenceEntityBinding;
    const bindingKey = binding?.kind && binding.entityId ? ownerKey(binding.kind, binding.entityId) : undefined;
    const boundOwners = boundOwnersByAssetId.get(asset.id) || [];
    // Provenance is authoritative. An unowned/shared composition is not a
    // character just because its name happens to contain a character's name.
    // A current scene/prop/character binding still counts when the image was
    // never copied into that entity's assetIds.
    const owner = directKey
      ? ownersByKey.get(directKey) || { key: directKey, assetIds: [] }
      : (bindingKey ? ownersByKey.get(bindingKey) : undefined)
        || (boundOwners.length === 1 ? boundOwners[0] : undefined);
    if (!owner) return undefined;
    const privatePart = nsfwPrivatePartForAsset(asset);
    const category = !isNsfwPrivateProfileAsset(asset)
      ? 'ordinary'
      : asset.imageVariant === 'private-four-in-one'
        ? 'private-four-in-one'
        : privatePart ? `private-${privatePart}` : undefined;
    // Do not guess the part of a legacy private image, or merge a dedicated
    // part reference into the ordinary identity/full-body reference group.
    return category ? { key: JSON.stringify([owner.key, category]), owner } : undefined;
  };
  const coveredGroups = new Set(primaryIds.flatMap((id) => {
    const group = groupFor(assetsById.get(id));
    return group ? [group.key] : [];
  }));
  const groups = new Map<string, { owner: Owner; ids: string[] }>();
  const orderedAutomaticSlots: Array<{ id: string } | { groupKey: string }> = [];
  for (const id of candidateIds) {
    if (primaryIdSet.has(id)) continue;
    const group = groupFor(assetsById.get(id));
    if (!group) {
      orderedAutomaticSlots.push({ id });
      continue;
    }
    if (coveredGroups.has(group.key)) continue;
    const existing = groups.get(group.key);
    if (existing) existing.ids.push(id);
    else {
      groups.set(group.key, { owner: group.owner, ids: [id] });
      orderedAutomaticSlots.push({ groupKey: group.key });
    }
  }
  const selectedByGroup = new Map(Array.from(groups, ([key, group]) => {
    const usableIds = group.ids.filter((id) => hasUsableStoryboardReferencePixels(assetsById.get(id)));
    const usableIdSet = new Set(usableIds);
    // Entity bindings are newest-first in the workbench. Keep that preference
    // when it exists, but never pull a newer image outside this request's pool.
    const bound = group.owner.assetIds.find((id) => usableIdSet.has(id));
    const newest = usableIds.reduce<string | undefined>((current, id) => {
      const createdAt = assetsById.get(id)?.createdAt || 0;
      return !current || createdAt > (assetsById.get(current)?.createdAt || 0) ? id : current;
    }, undefined);
    // A wholly missing frozen group must still fail in the existing loader,
    // not silently turn an image-conditioned retry into text-to-image.
    return [key, bound || newest || group.ids[0]];
  }));
  return uniqueIds([
    ...primaryIds,
    ...orderedAutomaticSlots.map((slot) => 'id' in slot ? slot.id : selectedByGroup.get(slot.groupKey)),
  ]);
};

const managedRelativePathFromAsset = (asset: ReferenceAsset): string => {
  if (asset.relativePath?.trim()) return asset.relativePath.trim();
  if (!asset.url?.startsWith('lianhua-asset://')) return '';
  try {
    return new URL(asset.url).pathname
      .split('/')
      .filter(Boolean)
      .map(decodeURIComponent)
      .join('/');
  } catch {
    return '';
  }
};

/** Keep the upload images and their metadata in the same order, including when
 * identical pixel payloads are coalesced. Never write base64 into project state. */
export interface StoryboardReferenceInputs {
  referenceImages: string[];
  referenceAssets: ReferenceAsset[];
}

export const mergeStoryboardReferenceInputs = (
  primary: StoryboardReferenceInputs, resolved: StoryboardReferenceInputs,
): StoryboardReferenceInputs & { primaryReferenceImageCount: number } => {
  const referenceImages: string[] = [];
  const referenceAssets: ReferenceAsset[] = [];
  const seen = new Set<string>();
  let primaryReferenceImageCount = 0;
  for (const [groupIndex, group] of [primary, resolved].entries()) {
    if (group.referenceImages.length !== group.referenceAssets.length) throw new Error('参考图片与用途记录数量不同，请重新读取参考图。');
    group.referenceImages.forEach((pixels, index) => {
      if (seen.has(pixels)) return;
      seen.add(pixels);
      referenceImages.push(pixels);
      referenceAssets.push(group.referenceAssets[index]);
      if (groupIndex === 0) primaryReferenceImageCount += 1;
    });
  }
  return { referenceImages, referenceAssets, primaryReferenceImageCount };
};

export const resolveStoryboardReferenceInputs = async (
  referenceAssetIds: readonly string[],
  assets: readonly ReferenceAsset[],
  loader: StoryboardReferenceImageLoader,
  cache = new Map<string, Promise<string>>(),
): Promise<StoryboardReferenceInputs> => {
  const assetsById = new Map(assets.map((asset) => [asset.id, asset]));
  const orderedIds = uniqueIds(referenceAssetIds);
  const resolved = await Promise.all(orderedIds.map(async (id) => {
    const asset = assetsById.get(id);
    if (!asset || asset.missing) throw new Error(`参考图不存在或已丢失：${asset?.name || id}`);
    const cacheKey = cleanText(asset.checksum)
      || managedRelativePathFromAsset(asset)
      || cleanText(asset.url)
      || id;
    const existing = cache.get(cacheKey);
    if (existing) return existing;
    const pending = (async (): Promise<string> => {
      const inline = supportedReferenceDataUrl(asset.dataUrl);
      if (inline) return inline;
      const relativePath = managedRelativePathFromAsset(asset);
      if (relativePath) {
        if (!loader.readManagedImageDataUrl) {
          throw new Error(`当前环境无法读取托管参考图：${asset.name}`);
        }
        const loaded = await loader.readManagedImageDataUrl({
          relativePath,
          expectedChecksum: asset.checksum,
        });
        const dataUrl = supportedReferenceDataUrl(
          typeof loaded === 'string' ? loaded : loaded?.dataUrl,
        );
        if (!dataUrl) throw new Error(`托管参考图数据无效：${asset.name}`);
        return dataUrl;
      }
      if (asset.url && /^https?:\/\//iu.test(asset.url)) {
        if (!loader.downloadImage) throw new Error(`当前环境无法下载参考图：${asset.name}`);
        const dataUrl = supportedReferenceDataUrl(await loader.downloadImage(asset.url));
        if (!dataUrl) throw new Error(`远程参考图数据无效：${asset.name}`);
        return dataUrl;
      }
      throw new Error(`参考图没有可读取的图片内容：${asset.name}`);
    })();
    cache.set(cacheKey, pending);
    try {
      return await pending;
    } catch (error) {
      cache.delete(cacheKey);
      throw error;
    }
  }));
  const seen = new Set<string>();
  const referenceImages: string[] = [];
  const referenceAssets: ReferenceAsset[] = [];
  resolved.forEach((pixels, index) => {
    if (seen.has(pixels)) return;
    seen.add(pixels);
    referenceImages.push(pixels);
    referenceAssets.push(assetsById.get(orderedIds[index])!);
  });
  return { referenceImages, referenceAssets };
};

/** Compatibility API for existing retry paths that already own their prompt. */
export const resolveStoryboardReferenceImages = async (
  referenceAssetIds: readonly string[], assets: readonly ReferenceAsset[],
  loader: StoryboardReferenceImageLoader, cache = new Map<string, Promise<string>>(),
): Promise<string[]> => (await resolveStoryboardReferenceInputs(referenceAssetIds, assets, loader, cache)).referenceImages;

const entityNameAppears = (name: string, source: string): boolean => {
  const normalizedName = cleanText(name);
  return normalizedName.length > 0 && source.includes(normalizedName);
};

/** Keep the longer place when a short name is only part of it. */
const specificNamedLocations = (
  locations: readonly Location[],
  source: string,
): Location[] => {
  const text = cleanText(source);
  if (!text) return [];
  const matches = locations.filter((location) => {
    const name = cleanText(location.name);
    return name.length >= 2 && text.includes(name);
  });
  return matches.filter((location) => {
    const name = cleanText(location.name);
    return !matches.some((other) => {
      const otherName = cleanText(other.name);
      return otherName.length > name.length && otherName.includes(name);
    });
  });
};

/** "客厅沙发前" identifies 樱井智树家宅邸客厅 when that tail is unique. */
const uniquePlaceSuffixLocation = (
  locations: readonly Location[],
  source: string,
): Location | undefined => {
  const text = cleanText(source);
  if (!text) return undefined;
  const hits = locations.flatMap((location) => {
    const name = cleanText(location.name);
    if (name.length < 2 || text.includes(name)) return [];
    let score = 0;
    for (let length = name.length - 1; length >= 2; length -= 1) {
      if (text.includes(name.slice(name.length - length))) {
        score = length;
        break;
      }
    }
    return score ? [{ location, score }] : [];
  });
  if (!hits.length) return undefined;
  const best = Math.max(...hits.map((hit) => hit.score));
  const top = hits.filter((hit) => hit.score === best);
  return top.length === 1 ? top[0].location : undefined;
};

const stagingPlaceText = (staging: Storyboard['sceneStaging']): string => cleanText(
  (staging || []).flatMap((item) => [
    ...(item.worldRelations || []),
    ...(item.participants || []).flatMap((participant) => participant.position ? [participant.position] : []),
  ]).join('\n'),
);

/** The picture's place comes from the adopted scene and the shot's own space.
 * A location name spoken in dialogue, such as "不要像天空大殿那样", is not a scene change. */
const selectStoryboardImageLocations = (
  storyboard: Storyboard,
  shot: VideoShot,
  context: StoryboardImageBuildContext,
  sceneLocationIds: ReadonlySet<string>,
  evidenceSource: string,
): Location[] => {
  const spatial = cleanText([
    shot.space,
    structuredVisibleSpace(storyboard, shot, context.promptFormat) || '',
    stagingPlaceText(shot.sceneStaging),
    stagingPlaceText(storyboard.sceneStaging),
  ].filter(Boolean).join('\n'));
  const spatialNamed = specificNamedLocations(context.locations, spatial);
  if (spatialNamed.length) return spatialNamed;

  const stagingIds = new Set([
    ...(storyboard.sceneStaging || []).map((item) => item.sceneId),
    ...(shot.sceneStaging || []).map((item) => item.sceneId),
  ].map((id) => cleanText(id)).filter(Boolean));
  const authored = (context.visualScenes || []).filter((scene) => stagingIds.has(scene.id)
    && (!scene.chapterId || !storyboard.chapterId || scene.chapterId === storyboard.chapterId));
  const authoredPlace = cleanText(authored.map((scene) => scene.location || '').filter(Boolean).join('\n'));
  const authoredNamed = specificNamedLocations(context.locations, authoredPlace);
  if (authoredNamed.length) return authoredNamed;
  const authoredByTitle = specificNamedLocations(
    context.locations,
    authored.map((scene) => scene.title || '').join('\n'),
  );
  if (authoredByTitle.length) return authoredByTitle;
  const authoredSuffix = uniquePlaceSuffixLocation(context.locations, authoredPlace);
  if (authoredSuffix) return [authoredSuffix];

  const spatialSuffix = uniquePlaceSuffixLocation(context.locations, spatial);
  if (spatialSuffix) return [spatialSuffix];

  const linked = context.locations.filter((item) => sceneLocationIds.has(item.id));
  if (linked.length) return linked;
  // Spatial text or an adopted scene already says where this shot is. Do not
  // scan the dialogue for a different place name.
  if (spatial || authored.length) return [];
  return context.locations.filter((item) => entityNameAppears(item.name, evidenceSource));
};

export const visualScenesForStoryboardImages = (
  project: {
    storyVisualConversions?: readonly {
      chapterId?: string;
      actionPlan?: {
        scenes?: readonly { id?: string; title?: string; location?: string }[];
      };
    }[];
  },
): StoryboardImageVisualScene[] => {
  const scenes: StoryboardImageVisualScene[] = [];
  for (const conversion of project.storyVisualConversions || []) {
    for (const scene of conversion.actionPlan?.scenes || []) {
      const id = cleanText(scene.id);
      if (!id) continue;
      const chapterId = cleanText(conversion.chapterId);
      scenes.push({
        id,
        ...(chapterId ? { chapterId } : {}),
        title: cleanText(scene.title),
        location: cleanText(scene.location),
      });
    }
  }
  return scenes;
};

const STORYBOARD_IMAGE_REQUIRED_CHARACTER_FIELDS = [
  'gender',
  'race',
  'appearance',
  'outfit',
  'anchor',
] as const satisfies readonly (keyof Character)[];

const STORYBOARD_IMAGE_REQUIRED_NONHUMAN_FIELDS = [
  'morphology',
  'bodyPlan',
] as const satisfies readonly (keyof Character)[];

const STORYBOARD_IMAGE_CHARACTER_DETAIL_FIELDS = [
  'gender',
  'apparentAge',
  'actualAge',
  'height',
  'bodyPlan',
  // Apply bodyPlan before morphology so a legacy descriptive morphology can
  // be preserved alongside (rather than accidentally masking) an incoming
  // concrete body-plan detail.
  'morphology',
  'race',
  'appearance',
  'outfit',
  'signatureProps',
  'personality',
  'motionHabits',
  'anchor',
  'negativeContinuity',
] as const satisfies readonly (keyof Character & keyof StoryAnalysisCharacter)[];

const usableIdentityDetail = (value: unknown): string => (
  typeof value === 'string' ? value.trim() : ''
);

/** Only explicitly selected non-human identities need the
 * additional structure locks before storyboard image generation.  Ordinary
 * human characters keep the historical required-field contract so an absent
 * morphology field never blocks their batch. */
const characterNeedsNonHumanStructureFields = (character: Character): boolean => {
  const resolved = resolveExplicitImageCharacterMorphology(character);
  return resolved?.family === 'nonhuman' || resolved?.family === 'anthropomorphic';
};

const normalizedCharacterName = (value: unknown): string => {
  const name = cleanText(value).replace(/^@/u, '');
  return name === '我' ? DEFAULT_FIRST_PERSON_SUBJECT : name;
};

const currentShotCharacterEvidence = (
  storyboard: Storyboard,
  shot: VideoShot,
  promptFormat?: VideoPromptFormat,
): string => cleanText([
  shot.subject,
  shot.action,
  shot.result,
  authoritativeShotDescription(storyboard, shot, promptFormat),
].filter(Boolean).join('\n'));

const structuredVisibleSpace = (
  storyboard: Storyboard,
  shot: VideoShot,
  promptFormat?: VideoPromptFormat,
): string | null => {
  const description = authoritativeShotDescription(storyboard, shot, promptFormat);
  const match = description.match(
    /(?:^|[；;\n])\s*空间\s*[：:]\s*([\s\S]*?)(?=(?:[；;\n]\s*(?:光影|镜头|台词|音效|风格|画面|负面)\s*[：:])|$)/u,
  );
  return match ? cleanText(match[1]) : null;
};

const taggedSubjectCharacterNames = (
  storyboard: Storyboard,
  shot: VideoShot,
  promptFormat?: VideoPromptFormat,
): string[] => {
  const authoritativeDescription = authoritativeShotDescription(storyboard, shot, promptFormat);
  const structuredSubject = authoritativeDescription.match(
    /(?:^|[；;\n】])\s*主体\s*[：:]\s*([\s\S]*?)(?=(?:[；;\n]\s*(?:空间|光影|镜头|台词|音效|风格|画面|负面)\s*[：:])|$)/u,
  )?.[1] || '';
  const exactTaggedName = (value: string): string => normalizedCharacterName(
    value.match(/^@([A-Za-z0-9_·\u3400-\u9FFF]{1,32})$/u)?.[1],
  );
  const names = [exactTaggedName(cleanText(shot.subject)), exactTaggedName(cleanText(structuredSubject))]
    .filter(Boolean);
  Array.from(structuredSubject.matchAll(
    /@([A-Za-z0-9_·\u3400-\u9FFF]{1,32}?)(?=\s*(?:正在|[（(\[【]))/gu,
  )).forEach((match) => names.push(normalizedCharacterName(match[1])));
  return Array.from(new Set(names));
};

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

/** A tagged name can occur in source prose only to explain that the person is
 * outside the frame. Keep that relationship fact out of the visible identity
 * block instead of accidentally drawing an extra person. */
const characterIsExplicitlyNotVisible = (source: string, name: string): boolean => {
  const escapedName = escapeRegExp(name);
  const taggedName = `@?${escapedName}`;
  return [
    new RegExp(`(?:画外|镜头外|镜外|场外|画面外|未入镜|未出镜|不在画面(?:中)?)(?:的)?\\s*${taggedName}`, 'u'),
    new RegExp(`${taggedName}.{0,16}(?:没有|并未|未|不曾|不)(?:实际)?(?:出镜|入镜|出现在画面(?:中)?)`, 'u'),
    new RegExp(`${taggedName}.{0,12}(?:只|仅).{0,12}(?:在画外|在镜外|被提及|被谈及|被讨论)`, 'u'),
  ].some((pattern) => pattern.test(source));
};

const characterAppearsInCurrentShot = (
  storyboard: Storyboard,
  shot: VideoShot,
  name: string,
  promptFormat?: VideoPromptFormat,
): boolean => {
  const normalizedName = normalizedCharacterName(name);
  if (!normalizedName) return false;
  const subject = cleanText(shot.subject);
  const evidence = currentShotCharacterEvidence(storyboard, shot, promptFormat);
  if (entityNameAppears(normalizedName, subject)) return true;
  const visibleSpace = structuredVisibleSpace(storyboard, shot, promptFormat);
  if (visibleSpace != null) {
    return visibleSpace.includes(`@${normalizedName}`);
  }
  return evidence.includes(`@${normalizedName}`)
    && !characterIsExplicitlyNotVisible(evidence, normalizedName);
};

const visibleCharactersForShot = (
  storyboard: Storyboard,
  shot: VideoShot,
  context: StoryboardImageBuildContext,
): Character[] => {
  const aiResolvedNames = context.visibleCharacterNamesByShotId?.[shot.id];
  if (aiResolvedNames) {
    const visibleNames = new Set(aiResolvedNames.map((value) => {
      const name = normalizedCharacterName(value);
      return normalizedCharacterName(resolveCharacterAlias(name, context.characters)?.name || name);
    }).filter(Boolean));
    return context.characters.filter((character) => visibleNames.has(normalizedCharacterName(character.name)));
  }
  return context.characters.filter((character) => (
    characterAppearsInCurrentShot(storyboard, shot, character.name, context.promptFormat)
  ));
};

/** Resolve structure negatives for exactly the characters visible in one
 * storyboard shot.  Keeping this at request level avoids applying a monster's
 * negative tags to unrelated human-only shots in the same project. */
export const getStoryboardMorphologyNegativePrompt = (
  storyboard: Storyboard,
  request: Pick<StoryboardImageRequest, 'shotId'>,
  context: StoryboardImageBuildContext,
  format: ImagePromptFormat = 'natural-language',
): string => {
  const shot = storyboard.shots.find((item) => item.id === request.shotId);
  if (!shot) return '';
  const visibleCharacters = visibleCharactersForShot(storyboard, shot, context);
  // A shot may legitimately contain both a human and a non-human character.
  // Human-face suppression is a whole-image negative prompt, so applying the
  // non-human clause in that case would also suppress the human cast.  The
  // per-character identity lines already carry the non-human structure locks;
  // leave the global negative empty whenever any visible character is
  // human-like or not explicitly classified. Unknown/auto character records
  // must not inherit another character's global face/anatomy suppression.
  // Homogeneous explicitly non-human shots retain the stronger guard.
  if (visibleCharacters.length === 0 || visibleCharacters.some((character) => {
    const resolved = resolveExplicitImageCharacterMorphology(character);
    return !resolved || resolved.family === 'human-like';
  })) {
    return '';
  }
  const negatives = visibleCharacters
    .map((character) => getImageMorphologyNegativePrompt(
      imageWorkbenchEntityToForm('character', character),
      format,
    ))
    .flatMap((value) => value.split(/[,，；;]+/u).map((item) => item.trim()))
    .filter(Boolean);
  return Array.from(new Set(negatives)).join(format === 'natural-language' ? '；' : ', ');
};

export interface StoryboardImageIdentityEnrichmentTarget {
  name: string;
  characterId?: string;
  shotIds: string[];
  reason: 'incomplete-character' | 'missing-character';
  missingFields: string[];
}

export interface StoryboardImageIdentityEnrichmentPlan {
  needsAiEnrichment: boolean;
  targets: StoryboardImageIdentityEnrichmentTarget[];
}

/** Identify only characters that really appear in a shot and lack reusable
 * identity facts. This is intentionally separate from prompt conversion so
 * one AI-authored identity is persisted and reused across the whole batch. */
export const planStoryboardImageIdentityEnrichment = (
  storyboard: Storyboard,
  context: StoryboardImageBuildContext,
): StoryboardImageIdentityEnrichmentPlan => {
  const charactersByName = new Map(
    context.characters.map((character) => [normalizedCharacterName(character.name), character]),
  );
  const orderedNames: string[] = [];
  const shotIdsByName = new Map<string, string[]>();
  const addVisible = (rawName: string, shotId: string) => {
    const normalizedName = normalizedCharacterName(rawName);
    const name = normalizedCharacterName(resolveCharacterAlias(normalizedName, context.characters)?.name || normalizedName);
    if (!name) return;
    if (!shotIdsByName.has(name)) {
      orderedNames.push(name);
      shotIdsByName.set(name, []);
    }
    const shotIds = shotIdsByName.get(name)!;
    if (!shotIds.includes(shotId)) shotIds.push(shotId);
  };

  storyboard.shots.forEach((shot) => {
    const aiResolvedNames = context.visibleCharacterNamesByShotId?.[shot.id];
    if (aiResolvedNames) {
      aiResolvedNames.forEach((name) => addVisible(name, shot.id));
      return;
    }
    taggedSubjectCharacterNames(storyboard, shot, context.promptFormat).forEach((name) => addVisible(name, shot.id));
    context.characters.forEach((character) => {
      if (characterAppearsInCurrentShot(storyboard, shot, character.name, context.promptFormat)) {
        addVisible(character.name, shot.id);
      }
    });
    if (characterAppearsInCurrentShot(storyboard, shot, DEFAULT_FIRST_PERSON_SUBJECT, context.promptFormat)) {
      addVisible(DEFAULT_FIRST_PERSON_SUBJECT, shot.id);
    }
  });

  const targets = orderedNames.flatMap((name): StoryboardImageIdentityEnrichmentTarget[] => {
    const character = charactersByName.get(name);
    const requiredFields: readonly (keyof Character)[] = character && characterNeedsNonHumanStructureFields(character)
      ? [...STORYBOARD_IMAGE_REQUIRED_CHARACTER_FIELDS, ...STORYBOARD_IMAGE_REQUIRED_NONHUMAN_FIELDS]
      : STORYBOARD_IMAGE_REQUIRED_CHARACTER_FIELDS;
    const missingFields = requiredFields.filter(
      (field) => !usableIdentityDetail(character?.[field]),
    );
    if (character && missingFields.length === 0) return [];
    return [{
      name,
      ...(character ? { characterId: character.id } : {}),
      shotIds: [...(shotIdsByName.get(name) || [])],
      reason: character ? 'incomplete-character' : 'missing-character',
      missingFields: [...missingFields],
    }];
  });
  return {
    needsAiEnrichment: targets.length > 0,
    targets,
  };
};

/** Merge one batch-level AI identity design without overwriting any usable
 * user fact or accepting extra characters the request did not name. */
export const mergeStoryboardImageIdentityEnrichment = (
  current: readonly Character[],
  details: readonly StoryAnalysisCharacter[],
  targets: readonly StoryboardImageIdentityEnrichmentTarget[],
  createCharacterId: (name: string) => string,
): Character[] => {
  const targetNames = new Set(targets.map((target) => normalizedCharacterName(target.name)));
  const detailsByName = new Map<string, StoryAnalysisCharacter>();
  details.forEach((detail) => {
    const name = normalizedCharacterName(detail.name);
    if (name && targetNames.has(name)) detailsByName.set(name, detail);
  });
  const merged: Character[] = current.map((character) => ({
    ...character,
    assetIds: [...character.assetIds],
    nsfwProfile: character.nsfwProfile ? { ...character.nsfwProfile } : undefined,
  }));
  const existingByName = new Map(
    merged.map((character) => [normalizedCharacterName(character.name), character]),
  );

  targets.forEach((target) => {
    const name = normalizedCharacterName(target.name);
    const detail = detailsByName.get(name);
    if (!name || !detail) return;
    let character = existingByName.get(name);
    if (!character) {
      character = {
        id: createCharacterId(name),
        name,
        gender: '',
        apparentAge: '',
        actualAge: '',
        height: '',
        morphology: undefined,
        bodyPlan: '',
        race: '',
        appearance: '',
        outfit: '',
        signatureProps: '',
        personality: '',
        motionHabits: '',
        anchor: '',
        negativeContinuity: '',
        assetIds: [],
      };
      merged.push(character);
      existingByName.set(name, character);
    }
    const targetCharacter = character;
    STORYBOARD_IMAGE_CHARACTER_DETAIL_FIELDS.forEach((field) => {
      const incoming = usableIdentityDetail(detail[field]);
      if (!incoming) return;
      if (field === 'morphology') {
        // Never replace a usable user-authored morphology.  For an empty
        // target, normalize both canonical and legacy/free-form labels; the
        // latter's exact wording is retained in bodyPlan for downstream
        // prompts and future saves.
        if (usableIdentityDetail(targetCharacter.morphology)) {
          // A legacy/non-human target may already have a manually selected
          // canonical kind but no body-plan text.  Preserve that selection,
          // yet retain a descriptive incoming label as the missing structure
          // fact so the conditional required-field check can still complete.
          if (!usableIdentityDetail(targetCharacter.bodyPlan)) {
            const targetMorphology = resolveExplicitImageCharacterMorphology(targetCharacter);
            if (targetMorphology && targetMorphology.family !== 'human-like') {
              const normalizedIncoming = normalizeCharacterMorphologyForPersistence(incoming, {
                bodyPlan: targetCharacter.bodyPlan,
                race: targetCharacter.race || detail.race,
                appearance: targetCharacter.appearance || detail.appearance,
                anchor: targetCharacter.anchor || detail.anchor,
                motion: targetCharacter.motionHabits || detail.motionHabits,
              });
              if (normalizedIncoming.legacyDescription) {
                targetCharacter.bodyPlan = normalizedIncoming.legacyDescription;
              }
            }
          }
          return;
        }
        const normalized = normalizeCharacterMorphologyForPersistence(incoming, {
          bodyPlan: targetCharacter.bodyPlan,
          race: usableIdentityDetail(targetCharacter.race) || usableIdentityDetail(detail.race),
          appearance: usableIdentityDetail(targetCharacter.appearance) || usableIdentityDetail(detail.appearance),
          anchor: usableIdentityDetail(targetCharacter.anchor) || usableIdentityDetail(detail.anchor),
          motion: usableIdentityDetail(targetCharacter.motionHabits) || usableIdentityDetail(detail.motionHabits),
        });
        if (!normalized.morphology) return;
        targetCharacter.morphology = normalized.morphology;
        if (normalized.legacyDescription) {
          targetCharacter.bodyPlan = appendLegacyMorphologyDescription(
            usableIdentityDetail(targetCharacter.bodyPlan),
            normalized.legacyDescription,
          );
        }
        return;
      }
      if (usableIdentityDetail(targetCharacter[field])) return;
      (targetCharacter as Character & Record<string, unknown>)[field] = incoming;
    });
    if (detail.nsfwProfile) {
      targetCharacter.nsfwProfile = {
        ...detail.nsfwProfile,
        ...(targetCharacter.nsfwProfile || {}),
        provenance: targetCharacter.nsfwProfile?.provenance || detail.nsfwProfile.provenance,
        sourceHash: targetCharacter.nsfwProfile?.sourceHash || detail.nsfwProfile.sourceHash,
      };
    }
  });
  return merged;
};

export interface PrepareStoryboardImageIdentityContextInput {
  storyboard: Storyboard;
  context: StoryboardImageBuildContext;
  requestVisibleCharacters?: () => Promise<{
    visibleCharacterNamesByShotId: Readonly<Record<string, readonly string[]>>;
  }>;
  requestIdentityDetails: (
    names: readonly string[],
  ) => Promise<readonly StoryAnalysisCharacter[]>;
  createCharacterId: (name: string) => string;
}

export interface PreparedStoryboardImageIdentityContext {
  context: StoryboardImageBuildContext;
  plan: StoryboardImageIdentityEnrichmentPlan;
  enriched: boolean;
}

/** Ask the text AI once for missing identities before any per-shot conversion.
 * This prevents each shot from independently inventing a different face. */
export const prepareStoryboardImageIdentityContext = async (
  input: PrepareStoryboardImageIdentityContextInput,
): Promise<PreparedStoryboardImageIdentityContext> => {
  const visibility = input.requestVisibleCharacters
    ? await input.requestVisibleCharacters()
    : undefined;
  const initialContext = visibility
    ? {
        ...input.context,
        visibleCharacterNamesByShotId: visibility.visibleCharacterNamesByShotId,
      }
    : input.context;
  const plan = planStoryboardImageIdentityEnrichment(input.storyboard, initialContext);
  if (!plan.needsAiEnrichment) {
    return { context: initialContext, plan, enriched: false };
  }
  const details = await input.requestIdentityDetails(plan.targets.map((target) => target.name));
  const characters = mergeStoryboardImageIdentityEnrichment(
    initialContext.characters,
    details,
    plan.targets,
    input.createCharacterId,
  );
  const context = { ...initialContext, characters };
  const remaining = planStoryboardImageIdentityEnrichment(input.storyboard, context).targets;
  if (remaining.length > 0) {
    const summary = remaining
      .map((target) => `${target.name}（${target.missingFields.join('、')}）`)
      .join('；');
    throw new Error(`AI 自动补齐人物身份与外貌后仍缺少连续性资料：${summary}`);
  }
  return { context, plan, enriched: true };
};

const storyboardContextScenes = (
  storyboard: Storyboard,
  context: StoryboardImageBuildContext,
): Scene[] => {
  const sceneIds = new Set(uniqueIds([
    storyboard.sceneId,
    ...(storyboard.sourceSceneIds || []),
    ...(storyboard.sourceSceneSnapshots || []).map((scene) => scene.id),
  ]));
  const byId = new Map(context.scenes.map((scene) => [scene.id, scene]));
  const resolved = Array.from(sceneIds).map((id) => byId.get(id)).filter((scene): scene is Scene => Boolean(scene));
  const snapshots = storyboard.sourceSceneSnapshots || [];
  return [...resolved, ...snapshots.filter((scene) => !resolved.some((item) => item.id === scene.id))];
};

interface StoryboardLandscapeEnvironment {
  fields: Record<string, string>;
  locations: Location[];
  scenes: Scene[];
  referenceAssetIds: string[];
  staticView: string;
}

const storyboardLandscapeEnvironment = (
  storyboard: Storyboard,
  shot: VideoShot,
  context?: StoryboardImageBuildContext,
): StoryboardLandscapeEnvironment => {
  const stagedShotSceneIds = uniqueIds((shot.sceneStaging || []).map((item) => item.sceneId));
  const stagedBoardSceneIds = uniqueIds((storyboard.sceneStaging || []).map((item) => item.sceneId));
  const sceneIds = stagedShotSceneIds.length
    ? stagedShotSceneIds
    : stagedBoardSceneIds.length
      ? stagedBoardSceneIds
      : uniqueIds([storyboard.sceneId,...(storyboard.sourceSceneIds || [])]);
  const sceneById = new Map([
   ...(storyboard.sourceSceneSnapshots || []),
   ...(context?.scenes || []),
  ].map((scene) => [scene.id, scene] as const));
  const scenes = sceneIds.map((id) => sceneById.get(id)).filter((scene): scene is Scene => Boolean(scene));
  const locationIds = new Set(uniqueIds(scenes.flatMap((scene) => [
    scene.locationId,
    ...(scene.locationIds || []),
  ])));
  const locations = (context?.locations || []).filter((location) => locationIds.has(location.id));
  const locationAssetIds = new Set(uniqueIds([
   ...locations.flatMap((location) => location.assetIds),
   ...(context?.assets || [])
     .filter((asset) => {
        const binding = asset.referenceEntityBinding;
        return (asset.sourceEntityKind === 'location' && locationIds.has(asset.sourceEntityId || ''))
          || (binding?.kind === 'location' && locationIds.has(binding.entityId));
      })
      .map((asset) => asset.id),
  ]));
  const explicitlySelectedSceneAssetIds = new Set(uniqueIds([
   ...scenes.flatMap((scene) => scene.storyReferenceAssetIds || []),
   ...shot.referenceAssetIds,
   ...(storyboard.globalReferenceAssetIds || []),
  ]));
  const assetsById = new Map((context?.assets || []).map((asset) => [asset.id, asset] as const));
  const referenceAssetIds = uniqueIds([...locationAssetIds,...explicitlySelectedSceneAssetIds])
   .filter((id) => {
      const asset = assetsById.get(id);
      if (!asset || !hasUsableStoryboardReferencePixels(asset) || isNsfwPrivateProfileAsset(asset)
        || asset.referenceScope === 'nsfw-private-profile') return false;
      const binding = asset.referenceEntityBinding;
      if (asset.sourceEntityKind === 'character' || binding?.kind === 'character'
        || typeof asset.characterReferenceId === 'string'
        || asset.storyReferenceSubjects?.some((subject) => subject.kind === 'character')
        || asset.type === 'character' || asset.role === 'character' || asset.referenceRole === 'character') return false;
      if (asset.source === 'generated' && asset.sourceStoryboardId === storyboard.id && asset.sourceShotId === shot.id) {
        return false;
      }
      const linkedToCurrentLocation = locationAssetIds.has(id)
        || asset.sourceEntityKind === 'location' && locationIds.has(asset.sourceEntityId || '')
        || binding?.kind === 'location' && locationIds.has(binding.entityId);
      const sceneRole = asset.role === 'scene' || asset.referenceRole === 'scene' || asset.type === 'location';
      return linkedToCurrentLocation || explicitlySelectedSceneAssetIds.has(id) && (sceneRole || linkedToCurrentLocation);
    });
  const locationNames = locations.map((location) => location.name).filter(Boolean);
  const locationDescriptions = locations
   .map((location) => line(location.name, location.description))
    .filter(Boolean);
  // A legacy sequence shot can have a synthetic scene ID and no linked prop IDs.
  // Use its adopted action to locate recorded prop states, without adding that action to the empty image.
  const propSource = [shot.subject, shot.action, shot.result, shot.space].filter(Boolean).join('\n');
  const staticView = [
    line('本镜空间结构与环境地标', shot.space),
    line('摄影机静态视点（仅保留位置、方向、角度和景别，不执行运镜）', shot.camera),
    line('本镜环境光线', shot.lighting),
  ].filter(Boolean).join('\n');
  const fields = {
    name: locationNames.join('、') || scenes.map((scene) => scene.title).filter(Boolean).join('、')
      || `第${shot.index}镜场景`,
    description: locationDescriptions.join('\n'),
    weather: locations.map((location) => line(location.name, location.timeWeather)).filter(Boolean).join('\n'),
    lighting: [
      line('本镜环境光线', shot.lighting),
     ...locations.map((location) => line(location.name, location.lighting)),
    ].filter(Boolean).join('\n'),
    palette: locations.map((location) => line(location.name, location.palette)).filter(Boolean).join('\n'),
    fixedProps: locations.map((location) => line(location.name, location.fixedProps)).filter(Boolean).join('\n'),
    scenePropStates: landscapePropStates(scenes, context?.props || [], (prop) => entityNameAppears(prop.name, propSource)),
    anchor: locations.map((location) => line(location.name, location.anchor)).filter(Boolean).join('\n'),
    style: locations.map((location) => location.visualStyle || '').filter(Boolean).join('\n')
      || storyboard.visualStyle || '',
  };
  return {
    fields,
    locations,
    scenes,
    referenceAssetIds,
    staticView,
  };
};

const buildStoryboardLandscapeImageRequest = (
  storyboard: Storyboard,
  shot: VideoShot,
  context?: StoryboardImageBuildContext,
): StoryboardImageRequest => {
  const environment = storyboardLandscapeEnvironment(storyboard, shot, context);
  const spatialSource = [
    '当前分镜镜头只提供空置环境的空间与静态取景依据；人物、动作和剧情表演不作为画面主体。',
    environment.staticView,
  ].filter(Boolean).join('\n');
  return {
    purpose: 'landscape-scene',
    name: buildStoryboardImageBaseName(storyboard, shot.index, 'landscape-scene', context?.projectName),
    storyboardId: storyboard.id,
    shotId: shot.id,
    shotIndex: shot.index,
    assetKind: 'storyboard',
    assetType: 'reference',
    assetRole: 'scene',
    referenceRole: 'scene',
    imageVariant: 'landscape',
    referenceAssetIds: environment.referenceAssetIds,
    primaryReferenceAssetIds: [...environment.referenceAssetIds],
    conversionSource: [
      buildLandscapeImageSource(environment.fields),
      spatialSource,
      `画面规格：${cleanText(storyboard.aspectRatio) || '16:9'}，单幅无人风景场景。`,
    ].filter(Boolean).join('\n'),
    currentFrameSpatialSource: spatialSource,
   ...canvasForAspectRatio(storyboard.aspectRatio),
  };
};

const imageVariantForStoryboardPurpose = (
  purpose: StoryboardImagePurpose,
): ImageVariant => purpose === 'first-frame'
  ? 'first-frame'
  : purpose === 'last-frame'
    ? 'last-frame'
    : purpose === 'landscape-scene'
      ? 'landscape'
      : 'storyboard-frame';

const storyboardImageContinuityContext = (
  storyboard: Storyboard,
  shot: VideoShot,
  purpose: StoryboardImagePurpose,
  context?: StoryboardImageBuildContext,
  customFrame?: StoryboardImageFrameMetadata,
): {
  lines: string[];
  referenceAssetIds: string[];
  primaryReferenceAssetIds: string[];
} => {
  if (!context) return { lines: [], referenceAssetIds: [], primaryReferenceAssetIds: [] };
  const scenes = storyboardContextScenes(storyboard, context);
  const sceneLocationIds = new Set(scenes.flatMap((scene) => uniqueIds([
    scene.locationId,
    ...(scene.locationIds || []),
  ])));
  const scenePropIds = new Set(scenes.flatMap((scene) => scene.propIds || []));
  const evidenceSource = cleanText([
    storyboard.sourceStoryTitle,
    storyboard.sourceStoryContent,
    publicVideoContinuityLock(storyboard.globalLock),
    shot.purpose,
    shot.subject,
    shot.action,
    shot.result,
    shot.prompt,
  ].filter(Boolean).join('\n'));
  const locatedSourceExcerpt = Number.isInteger(shot.sourceStart)
    && Number.isInteger(shot.sourceEnd)
    && (shot.sourceStart as number) >= 0
    && (shot.sourceEnd as number) > (shot.sourceStart as number)
      ? (storyboard.sourceStoryContent || '').slice(shot.sourceStart, shot.sourceEnd)
      : '';
  const shotNsfwEvidence = cleanText([
    locatedSourceExcerpt,
    shot.purpose,
    shot.subject,
    shot.action,
    shot.result,
    shot.prompt,
    authoritativeShotDescription(storyboard, shot, context.promptFormat),
  ].filter(Boolean).join('\n'));
  const characters = visibleCharactersForShot(storyboard, shot, context)
    .sort((left, right) => right.name.length - left.name.length);
  const locations = selectStoryboardImageLocations(
    storyboard,
    shot,
    context,
    sceneLocationIds,
    evidenceSource,
  ).sort((left, right) => right.name.length - left.name.length);
  const props = context.props
    .filter((item) => (
      scenePropIds.has(item.id)
      || entityNameAppears(item.name, evidenceSource)
      || characters.some((character) => entityNameAppears(item.name, character.signatureProps))
    ))
    .sort((left, right) => right.name.length - left.name.length);
  // Scene membership is a catalogue, not a request to attach every prop image.
  // Name matching only routes supplementary references for the current frame
  // or stable equipment. It does not decide visibility, ownership or whether a
  // prop has been put down/consumed; the converter receives those state facts.
  const currentPropEvidence = cleanText(customFrame?.imageFrameIndex
    ? customFrame.imageFrameDescription
    : purpose === 'first-frame'
      ? [shot.subject, storyboard.continuityIn].filter(Boolean).join('\n')
      : [shot.purpose, shot.subject, shot.action, shot.result, authoritativeShotDescription(storyboard, shot, context.promptFormat)].filter(Boolean).join('\n'));
  const referencedProps = props.filter((item) => (
    entityNameAppears(item.name, currentPropEvidence)
    || characters.some((character) => entityNameAppears(item.name, character.signatureProps))
  ));
  const shotOffset = storyboard.shots.findIndex((item) => item.id === shot.id);
  const currentBoundary = shotOffset >= 0
    ? resolveNsfwShotContinuityBoundaries(storyboard.shots)[shotOffset]
    : undefined;
  // An AI-selected intermediate still may precede the source shot's end state.
  // Keep the identity facts, but let its saved AI description define the moment.
  const currentNsfwState = customFrame?.imageFrameIndex
    ? undefined
    : purpose === 'first-frame'
    ? currentBoundary?.entry
    : currentBoundary?.end;
  const hasDynamicClothing = Boolean(
    currentNsfwState?.nudity
    || currentNsfwState?.clothingState
    || hasExplicitClothingStateChange(shotNsfwEvidence)
  );
  const privateShotEvidence = purpose === 'first-frame'
    ? cleanText([
        shot.subject,
        currentNsfwState?.nudity,
        currentNsfwState?.clothingState,
        currentNsfwState?.contact,
        currentNsfwState?.actionStage,
        currentNsfwState?.residue,
      ].filter(Boolean).join('\n'))
    : shotNsfwEvidence;
  const privateProfileContext = {
    evidence: privateShotEvidence,
    state: currentNsfwState,
    characterIds: characters.map((character) => character.id),
    characterNamesById: Object.fromEntries(
      characters.map((character) => [character.id, character.name]),
    ),
    // A whole-shot selection does not establish the visibility of a different
    // intermediate still or the moment before the shot's action begins.
    visiblePrivatePartsByCharacter: customFrame?.imageFrameIndex || purpose === 'first-frame'
      ? undefined : shot.visiblePrivatePartsByCharacter,
  };

  const characterLines = characters.map((item) => {
    const privateProfileParts = nsfwPrivateProfilePartsForCharacter(
      privateProfileContext,
      item.id,
    );
    return line(
      `人物“${item.name}”连续性事实`,
      [
        line('性别', item.gender),
        line('外观年龄', hasDynamicClothing ? '' : item.apparentAge),
        line('种族/身份外形', item.race),
        ...characterMorphologyPromptLines(item),
        line('外观', item.appearance),
        line('默认衣橱/身份服装基底', hasDynamicClothing ? '' : item.outfit),
        line('衣橱基底（不是本镜着装指令，入口衣着与本镜可见变化优先，未涉及衣物保持原状）', hasDynamicClothing ? item.outfit : ''),
        line('稳定长期装备/辨识物', item.signatureProps),
        line('动作习惯', item.motionHabits),
        line('正向锚点', hasDynamicClothing ? '' : item.anchor),
        line('稳定私密外貌', characterNsfwProfileText(
          item.nsfwProfile,
          privateProfileParts,
        )),
        line('禁止漂移', hasDynamicClothing ? '' : item.negativeContinuity),
      ].filter(Boolean).join('；'),
    );
  }).filter(Boolean);
  const locationLines = locations.map((item) => line(
    `地点“${item.name}”连续性事实`,
    [
      line('空间结构与材质', item.description),
      line('时间天气', item.timeWeather),
      line('固定光线', item.lighting),
      line('固定色彩', item.palette),
      line('固定陈设', item.fixedProps),
      line('空间锚点', item.anchor),
    ].filter(Boolean).join('；'),
  )).filter(Boolean);
  const propLines = props.map((item) => line(
    `场景道具“${item.name}”候选资料（只在本张可见时采用）`,
    [
      line('类别', item.category),
      line('材质', item.material),
      line('可见外形', item.appearance),
      line('可见作用', item.effect),
      line('状态规则', item.stateRules),
    ].filter(Boolean).join('；'),
  )).filter(Boolean);

  const assetsById = new Map(context.assets.map((asset) => [asset.id, asset]));
  const validImageAsset = hasUsableStoryboardReferencePixels;
  const allowedReferenceAssetIds = new Set(filterNsfwPrivateProfileAssetsForShot(
    context.assets,
    privateProfileContext,
  ).map((asset) => asset.id));
  const linkedAssetIds = (
    kind: NonNullable<ReferenceAsset['sourceEntityKind']>,
    entities: readonly { id: string; assetIds: string[] }[],
  ): string[] => [
    ...entities.flatMap((item) => item.assetIds || []),
    ...context.assets
     .filter((asset) => {
        const entityIds = new Set(entities.map((item) => item.id));
        const binding = asset.referenceEntityBinding;
        return (asset.sourceEntityKind === kind && entityIds.has(asset.sourceEntityId || ''))
          || (binding?.kind === kind && entityIds.has(binding.entityId));
      })
      .map((asset) => asset.id),
  ];
  const entityAssetIds = [
    ...linkedAssetIds('character', characters),
    ...linkedAssetIds('location', locations),
    ...linkedAssetIds('prop', referencedProps),
  ];
  const globalPrimaryReferenceAssetIds = uniqueIds(
    storyboard.globalReferenceAssetIds || [],
  ).filter((id) => allowedReferenceAssetIds.has(id) && validImageAsset(assetsById.get(id)));
  const automaticallyBoundShotAssetIds = new Set(
    context.assets
      .filter((asset) => (
        asset.source === 'generated'
        && asset.sourceStoryboardId === storyboard.id
        && asset.sourceShotId === shot.id
      ))
      .map((asset) => asset.id),
  );
  const primaryReferenceAssetIds = uniqueIds([
    ...globalPrimaryReferenceAssetIds,
    ...shot.referenceAssetIds.filter((id) => !automaticallyBoundShotAssetIds.has(id)),
  ]).filter((id) => allowedReferenceAssetIds.has(id) && validImageAsset(assetsById.get(id)));
  const primaryReferenceAssetIdSet = new Set(primaryReferenceAssetIds);
  // Every automatically attached result from this shot is an output,
  // irrespective of purpose. A shot image must not silently become the next
  // tail frame's composition reference. Explicit global choices still win.
  const referenceAssetIds = selectStoryboardImageReferences(uniqueIds([
    ...primaryReferenceAssetIds,
    ...entityAssetIds.filter((id) => primaryReferenceAssetIdSet.has(id) || !automaticallyBoundShotAssetIds.has(id)),
  ]).filter((id) => allowedReferenceAssetIds.has(id) && validImageAsset(assetsById.get(id))), primaryReferenceAssetIds, {
    assets: context.assets,
    characters,
    locations,
    props,
  });
  const referenceLines = referenceAssetIds
    .map((id) => assetsById.get(id))
    .filter(validImageAsset)
    .map((asset) => line(
      `参考图“${asset.name}”用途与稳定身份资料`,
      isNsfwPrivateProfileAsset(asset)
        ? nsfwPrivateReferenceResponsibility(asset)
        : [
            storyboardImageReferenceRole(asset, context),
            ...storyboardReferenceCharacters(asset, context).map((character) => [
              line('人物', character.name), line('种族', character.race),
              line('外观', character.appearance),
              line('默认服装设计（本镜衣着状态优先）', character.outfit),
            ].filter(Boolean).join('；')),
          ].filter(Boolean).join('；'),
    ))
    .filter(Boolean);
  return {
    lines: [
      ...(characterLines.length
        ? [customFrame?.imageFrameIndex || purpose === 'first-frame'
            ? '来源视频镜头人物身份资料：以下资料仅供 AI 已选定静帧中的实际可见人物保持身份；未在本张静帧中出现的人物不必入画，不得为了列全身份资料而添加人物。可见人物的姓名或称谓不能替代其可见外貌。'
            : '本镜实际出镜人物身份锁：按本镜可见范围保留对应人物必要身份与外貌，姓名或称谓不能替代外貌；资料本身不代表本镜动作或衣着变化。']
        : []),
      ...characterLines,
      ...locationLines,
      ...(propLines.length ? ['场景道具资料及自动关联的道具参考图都是候选依据，不表示每个物件都在当前静帧入画；AI 按当前镜头或选帧的时刻判断实际可见道具。手持、交接、放下、吃完等动作状态不得从别的时刻或参考图姿态继承。'] : []),
      ...propLines,
      ...(referenceLines.length ? ['参考图资料说明：下列锚点来自已保存的文字资料，不代表本次已查看图像像素。人物参考仅锁定身份外貌，道具参考仅锁定当前确实可见物件的外形，不沿用旧图的手持动作；非当前时刻的构图参考不能覆盖最终 H3 的具名人物站位、机位和身体侧别。资料排列与图片上传顺序均不代表画面左右顺序。'] : []),
      ...referenceLines,
      line(purpose === 'first-frame' ? '首帧入镜裸露状态' : '目标画面裸露状态', currentNsfwState?.nudity),
      line(purpose === 'first-frame' ? '首帧入镜衣物状态' : '目标画面衣物状态', currentNsfwState?.clothingState),
      line(purpose === 'first-frame' ? '首帧入镜关键接触' : '目标画面关键接触', currentNsfwState?.contact),
      line(purpose === 'first-frame' ? '首帧入镜动作阶段' : '目标画面动作阶段', currentNsfwState?.actionStage),
      line(purpose === 'first-frame' ? '首帧入镜残留状态' : '目标画面残留状态', currentNsfwState?.residue),
      ...(currentNsfwState?.nudity || currentNsfwState?.clothingState
        ? ['衣物状态优先级：本镜当前衣物与裸露状态高于人物默认衣橱；不得把默认衣橱中的衣物重新穿回。已脱衣物只作为离身道具保留，直到剧情明确重新穿上。']
        : []),
    ],
    referenceAssetIds,
    primaryReferenceAssetIds,
  };
};

/** Persist stable character design together with the shot state. Future image
 * batches can then recover appearance continuity from an older generated
 * asset even when no dedicated character reference was created. */
export const buildStoryboardImageAssetVisualAnchor = (
  storyboard: Storyboard,
  request: Pick<StoryboardImageRequest, 'shotId'> & Partial<Pick<StoryboardImageRequest, 'purpose'>> & StoryboardImageFrameMetadata,
  context: StoryboardImageBuildContext,
): string => {
  const shot = storyboard.shots.find((item) => item.id === request.shotId);
  if (!shot) return '';
  const purpose = request.purpose || 'storyboard-shot';
  if (purpose === 'landscape-scene') {
    const environment = storyboardLandscapeEnvironment(storyboard, shot, context);
    return [
      line('关联地点', environment.fields.name),
      line('场景结构与材质', environment.fields.description),
      line('天气与时间', environment.fields.weather),
      line('环境光线', environment.fields.lighting),
      line('固定陈设', environment.fields.fixedProps),
      line('环境锚点', environment.fields.anchor),
      line('静态视点', environment.staticView),
      line('视觉风格', environment.fields.style),
    ].filter(Boolean).join('\n');
  }
  const shotOffset = storyboard.shots.findIndex((item) => item.id === shot.id);
  const officialSource = storyboardImageH3Source(storyboard, context.promptFormat);
  const officialShot = officialSource?.shots[shotOffset];
  const currentBoundary = resolveNsfwShotContinuityBoundaries(storyboard.shots)[shotOffset];
  const currentNsfwState = request.imageFrameIndex
    ? undefined
    : purpose === 'first-frame'
    ? currentBoundary?.entry
    : currentBoundary?.end;
  const anchorEvidence = purpose === 'first-frame'
    ? cleanText([
        shot.subject,
        currentNsfwState?.nudity,
        currentNsfwState?.clothingState,
        currentNsfwState?.contact,
        currentNsfwState?.actionStage,
        currentNsfwState?.residue,
      ].filter(Boolean).join('\n'))
    : cleanText([
        Number.isInteger(shot.sourceStart)
          && Number.isInteger(shot.sourceEnd)
          && (shot.sourceStart as number) >= 0
          && (shot.sourceEnd as number) > (shot.sourceStart as number)
            ? (storyboard.sourceStoryContent || '').slice(shot.sourceStart, shot.sourceEnd)
            : '',
        shot.purpose,
        shot.subject,
        shot.action,
        shot.result,
        shot.prompt,
      ].filter(Boolean).join('\n'));
  const hasDynamicClothing = Boolean(
    currentNsfwState?.nudity
    || currentNsfwState?.clothingState
    || hasExplicitClothingStateChange(anchorEvidence)
  );
  const visibleCharacters = visibleCharactersForShot(storyboard, shot, context)
    .sort((left, right) => right.name.length - left.name.length);
  const privateProfileContext = {
    evidence: anchorEvidence,
    state: currentNsfwState,
    characterIds: visibleCharacters.map((character) => character.id),
    characterNamesById: Object.fromEntries(
      visibleCharacters.map((character) => [character.id, character.name]),
    ),
    visiblePrivatePartsByCharacter: request.imageFrameIndex || purpose === 'first-frame'
      ? undefined : shot.visiblePrivatePartsByCharacter,
  };
  const characterLines = visibleCharacters
    .map((character) => {
      const privateProfileParts = nsfwPrivateProfilePartsForCharacter(
        privateProfileContext,
        character.id,
      );
      return line(
        `人物“${character.name}”固定身份与外貌`,
        [
          line('性别', character.gender),
          line('种族/物种', character.race),
          ...characterMorphologyPromptLines(character),
          line('外观', character.appearance),
          line('默认衣橱/身份服装基底', hasDynamicClothing ? '' : character.outfit),
          line('衣橱基底（不是本镜着装指令，入口衣着与本镜可见变化优先，未涉及衣物保持原状）', hasDynamicClothing ? character.outfit : ''),
          line('稳定长期装备/辨识物', character.signatureProps),
          line('连续性锚点', hasDynamicClothing ? '' : character.anchor),
          line('稳定私密外貌', characterNsfwProfileText(
            character.nsfwProfile,
            privateProfileParts,
          )),
        ].filter(Boolean).join('；'),
      );
    })
    .filter(Boolean);
  return [
   ...(officialShot && purpose !== 'first-frame' ? [
      '本图生成依据是以下最终 H3 镜头文字，不是对已生成像素的重新观测；旧结构化资料与参考图构图不能反向覆盖其中的空间事实。',
      'H3 主体定义供标签与姓名对应，下面本次提供的人物固定身份与外貌是当前项目资料；后续编辑过的外貌以当前资料为准，不按旧 H3 外貌回滚，也不因此更换本镜空间站位。',
      line('最终 H3 对应镜头原文（按本张选定时刻取景）', officialShot),
      line('最终 H3 主体标签对应', officialSource?.subjectDefinitions),
    ] : []),
    line('AI 选定的本张静帧', request.imageFrameDescription),
   ...(purpose === 'first-frame' ? [line('切入画面', storyboardOpeningFrameSource(storyboard, shot, context.promptFormat)),
      '下列身份资料仅供切入画面中已可见的人物使用。'] : []),
    ...characterLines,
   ...(purpose === 'first-frame' || (purpose === 'last-frame' && officialShot) ? [] : [
      line('本镜画面主体与站位', shot.subject),
      line('结构化镜头空间关系', shot.space),
      line('结构化镜头人物朝向与运动方向', shot.direction),
      line('结构化镜头机位', shot.camera),
      line('本镜可见动作', request.imageFrameIndex ? '' : shot.action),
      line('本镜可见结果', request.imageFrameIndex ? '' : shot.result),
    ]),
    line(purpose === 'first-frame' ? '首帧入镜裸露状态' : '目标画面裸露状态', currentNsfwState?.nudity),
    line(purpose === 'first-frame' ? '首帧入镜衣物状态' : '目标画面衣物状态', currentNsfwState?.clothingState),
    line(purpose === 'first-frame' ? '首帧入镜关键接触' : '目标画面关键接触', currentNsfwState?.contact),
    line(purpose === 'first-frame' ? '首帧入镜动作阶段' : '目标画面动作阶段', currentNsfwState?.actionStage),
    line(purpose === 'first-frame' ? '首帧入镜残留状态' : '目标画面残留状态', currentNsfwState?.residue),
  ].filter(Boolean).join('\n');
};

const buildRequest = (
  storyboard: Storyboard,
  shot: VideoShot,
  purpose: StoryboardImagePurpose,
  context?: StoryboardImageBuildContext,
  customFrame?: StoryboardImageFrameMetadata,
): StoryboardImageRequest => {
  if (purpose === 'landscape-scene') {
    return buildStoryboardLandscapeImageRequest(storyboard, shot, context);
  }
  const total = storyboard.shots.length;
  const shotOffset = storyboard.shots.findIndex((item) => item.id === shot.id);
  const previousShot = shotOffset > 0 ? storyboard.shots[shotOffset - 1] : undefined;
  const officialSource = storyboardImageH3Source(storyboard, context?.promptFormat);
  const officialShot = officialSource?.shots[shotOffset];
  const authoritativeDescription = authoritativeShotDescription(storyboard, shot, context?.promptFormat);
  const continuityContext = storyboardImageContinuityContext(storyboard, shot, purpose, context, customFrame);
  const imageVariant = imageVariantForStoryboardPurpose(purpose);
  const openingFrame = purpose === 'first-frame'
    ? storyboardOpeningFrameSource(storyboard, shot, context?.promptFormat)
    : '';
  const purposeLines = purpose === 'first-frame'
    ? [
        '帧位要求：这是视频首帧，定格在第一镜开始边界的入口状态；首镜后续动作尚未发生。',
        `镜头位置：第 ${shot.index} 镜，共 ${total} 镜。`,
        line('切入画面', openingFrame),
      ]
    : purpose === 'last-frame'
      ? [
          '帧位要求：这是视频尾帧，取最后一镜动作完成后的最终状态。',
          ...(officialShot ? ['尾帧的最终站位、人物朝向、视线与机位以最终 H3 末镜为唯一画面依据；旧结构化镜头字段只作连续性资料，不覆盖该镜头。'] : []),
          line('最后一镜权威画面描述', authoritativeDescription),
          ...(officialShot ? [] : shotPromptLines(shot, total)),
          line(officialShot ? '上一镜的可见结果（连续性背景）' : '承接上一镜的可见结果', previousShot?.result),
          ...(officialShot ? [] : [line('动作完成后的可见结果', shot.result)]),
        ]
      : customFrame?.imageFrameIndex
        ? [
            `帧位要求：这是用户指定的本段 ${customFrame.imageFrameCount} 张分镜图片中的第 ${customFrame.imageFrameIndex} 张，采用下面 AI 已选定的单个瞬间。`,
            line('AI 选定的本张静帧', customFrame.imageFrameDescription),
            typeof customFrame.imageFrameTimeSec === 'number'
              ? `AI 选定的本段时刻：${customFrame.imageFrameTimeSec} 秒（仅供定位单个瞬间，不渲染为文字）。`
              : '',
            line('来源镜头权威画面描述（空间与机位依据，动作过程是连续性背景）', authoritativeDescription),
            ...shotPromptLines(shot, total),
            line('来源镜头入口状态（连续性背景）', previousShot?.result),
            line('来源镜头结束结果（连续性背景）', shot.result),
          ]
        : [
          '帧位要求：这是当前镜头的一张分镜静帧，取本镜中的一个实际时刻。',
          line('本镜权威画面描述', authoritativeDescription),
          ...shotPromptLines(shot, total),
          line('本镜入口状态（上一镜可见结果）', previousShot?.result),
          line('本镜结束时的可见结果', shot.result),
        ];
  const canvas = canvasForAspectRatio(storyboard.aspectRatio);
  return {
    purpose,
    name: buildStoryboardImageBaseName(storyboard, shot.index, purpose, context?.projectName, customFrame),
    storyboardId: storyboard.id,
    shotId: shot.id,
    shotIndex: shot.index,
    assetKind: 'storyboard',
    assetType: purpose === 'first-frame' ? 'first-frame' : purpose === 'last-frame' ? 'last-frame' : 'reference',
    assetRole: purpose === 'first-frame' ? 'first-frame' : purpose === 'last-frame' ? 'last-frame' : 'composition',
    referenceRole: purpose === 'first-frame' ? 'first-frame' : purpose === 'last-frame' ? 'last-frame' : 'composition',
    imageVariant,
    // A complete timed shot is not a still-frame spatial instruction. When
    // planning supplied an explicit still, that exact authored text is safe.
    currentFrameSpatialSource: openingFrame || customFrame?.imageFrameDescription || '',
    ...(customFrame?.imageFrameBatchId ? { imageFrameBatchId: customFrame.imageFrameBatchId } : {}),
    ...(customFrame?.imageFrameIndex ? {
      imageFrameIndex: customFrame.imageFrameIndex,
      imageFrameCount: customFrame.imageFrameCount,
      imageFrameDescription: customFrame.imageFrameDescription,
      ...(typeof customFrame.imageFrameTimeSec === 'number' ? { imageFrameTimeSec: customFrame.imageFrameTimeSec } : {}),
    } : {}),
    referenceAssetIds: continuityContext.referenceAssetIds,
    primaryReferenceAssetIds: continuityContext.primaryReferenceAssetIds,
    conversionSource: [
      // The converter's shared rules interpret these facts. Do not copy its
      // spatial/pose contracts into every selected frame's source payload.
      ...purposeLines,
     ...(officialShot && purpose !== 'first-frame' ? [
        line('最终 H3 主体标签对应', officialSource?.subjectDefinitions),
        line('最终 H3 整体视觉前言', officialSource?.visualPreamble),
      ] : []),
      ...(previousShot ? [
        line('上一镜权威画面原文（只承接末状态与空间，不重复上一镜动作）', authoritativeShotDescription(storyboard, previousShot, context?.promptFormat)),
        ...(purpose === 'last-frame' && officialShot ? [] : [
          line('上一镜结构化空间', previousShot.space),
          line('上一镜结构化朝向', previousShot.direction),
          line('上一镜结构化机位', previousShot.camera),
        ]),
      ] : []),
      ...continuityContext.lines,
      ...sharedPromptLines(storyboard, purpose),
    ].filter(Boolean).join('\n'),
    ...canvas,
  };
};

/** Reconstruct one frozen AI-selected still without selecting a different moment.
 * The name is a base name; a caller starting a batch reserves it before enqueue. */
export const buildStoryboardImageRequestFromFrame = (
  storyboard: Storyboard,
  sourceShotId: string,
  frame: StoryboardImageFrameMetadata,
  context?: StoryboardImageBuildContext,
): StoryboardImageRequest => {
  const shot = storyboard.shots.find((item) => item.id === sourceShotId);
  if (!shot) throw new Error('AI 图片规划对应的来源镜头已不存在，请重新生成分镜图片。');
  if (!Number.isInteger(frame.imageFrameIndex) || (frame.imageFrameIndex || 0) < 1
    || !Number.isInteger(frame.imageFrameCount) || (frame.imageFrameCount || 0) < (frame.imageFrameIndex || 0)
    || typeof frame.imageFrameDescription !== 'string' || !frame.imageFrameDescription.trim()) {
    throw new Error('自定义分镜图片缺少可恢复的图片序号、总数或 AI 静帧描述。');
  }
  return buildRequest(storyboard, shot, 'storyboard-shot', context, frame);
};

/** Each entry is authored by the text AI. Never duplicate shots or synthesize
 * timestamps locally to meet the requested image total. */
export const buildCustomStoryboardImageRequests = (
  storyboard: Storyboard,
  frames: readonly StoryboardImageFramePlan[],
  context?: StoryboardImageBuildContext,
): StoryboardImageRequest[] => {
  const allocateName = createStoryboardImageNameAllocator([
    ...(context?.assets || []).flatMap((asset) => [asset.name, (asset.fileName || '').replace(/\.[^.]+$/u, '')]),
    ...(context?.generationTaskNames || []),
  ]);
  return frames.map((frame, index) => {
    const request = buildStoryboardImageRequestFromFrame(storyboard, frame.sourceShotId, {
      imageFrameIndex: index + 1,
      imageFrameCount: frames.length,
      imageFrameDescription: frame.description,
      ...(typeof frame.timeSec === 'number' ? { imageFrameTimeSec: frame.timeSec } : {}),
    }, context);
    return { ...request, name: allocateName(request.name) };
  });
};

export const buildStoryboardImageRequests = (
  storyboard: Storyboard,
  mode: StoryboardImageBatchMode,
  context?: StoryboardImageBuildContext,
): StoryboardImageRequest[] => {
  if (!storyboard.shots.length) return [];
  const allocateName = createStoryboardImageNameAllocator([
    ...(context?.assets || []).flatMap((asset) => [
      asset.name,
      (asset.fileName || '').replace(/\.[^.]+$/u, ''),
    ]),
    ...(context?.generationTaskNames || []),
  ]);
  const namedRequest = (shot: VideoShot, purpose: StoryboardImagePurpose) => {
    const request = buildRequest(storyboard, shot, purpose, context);
    return { ...request, name: allocateName(request.name) };
  };
  if (mode === 'storyboard-shots') {
    return storyboard.shots.map((shot) => namedRequest(shot, 'storyboard-shot'));
  }
  const first = storyboard.shots[0];
  const last = storyboard.shots[storyboard.shots.length - 1];
  return [
    namedRequest(first, 'first-frame'),
    namedRequest(last, 'last-frame'),
  ];
};

/** Build only the storyboard-image requests selected by the user while
 * preserving the authoritative shot order from the storyboard. */
export const buildSelectedStoryboardImageRequests = (
  storyboard: Storyboard,
  selectedShotIds: readonly string[],
  context?: StoryboardImageBuildContext,
): StoryboardImageRequest[] => {
  const selected = new Set(selectedShotIds.map((id) => id.trim()).filter(Boolean));
  if (!selected.size) return [];
  return buildStoryboardImageRequests(storyboard, 'storyboard-shots', context)
    .filter((request) => selected.has(request.shotId));
};

/** Build one empty environment image for each selected shot, without
 * importing character identities, action fields, or narrative references. */
export const buildSelectedStoryboardLandscapeImageRequests = (
  storyboard: Storyboard,
  selectedShotIds: readonly string[],
  context?: StoryboardImageBuildContext,
): StoryboardImageRequest[] => {
  const selected = new Set(selectedShotIds.map((id) => id.trim()).filter(Boolean));
  if (!selected.size) return [];
  const allocateName = createStoryboardImageNameAllocator([
    ...(context?.assets || []).flatMap((asset) => [
      asset.name,
      (asset.fileName || '').replace(/\.[^.]+$/u, ''),
    ]),
    ...(context?.generationTaskNames || []),
  ]);
  return storyboard.shots
   .filter((shot) => selected.has(shot.id))
   .map((shot) => {
      const request = buildRequest(storyboard, shot, 'landscape-scene', context);
      return {...request, name: allocateName(request.name) };
    });
};

const addReference = (ids: readonly string[], assetId: string): string[] => (
  ids.includes(assetId) ? [...ids] : [...ids, assetId]
);

export const bindStoryboardImageAsset = (
  storyboard: Storyboard,
  request: StoryboardImageRequest,
  assetId: string,
  samePurposeAssetIds: readonly string[] = [],
): Storyboard => {
  const replacedAssetIds = new Set(samePurposeAssetIds);
  if (request.purpose === 'first-frame' && storyboard.firstFrameAssetId) {
    replacedAssetIds.add(storyboard.firstFrameAssetId);
  }
  if (request.purpose === 'last-frame' && storyboard.lastFrameAssetId) {
    replacedAssetIds.add(storyboard.lastFrameAssetId);
  }
  // A checked global image is an explicit user input, even if it originally
  // came from an older generated batch. Never remove that user's selection.
  for (const id of storyboard.globalReferenceAssetIds || []) replacedAssetIds.delete(id);
  const replacesWholeBatch = Boolean(request.imageFrameBatchId && request.imageVariant === 'storyboard-frame');
  const shots = storyboard.shots.map((shot) => {
    const retained = shot.id === request.shotId || replacesWholeBatch
      ? shot.referenceAssetIds.filter((id) => !replacedAssetIds.has(id))
      : [...shot.referenceAssetIds];
    return { ...shot, referenceAssetIds: shot.id === request.shotId ? addReference(retained, assetId) : retained };
  });
  return {
    ...storyboard,
    shots,
    ...(request.purpose === 'first-frame' ? { firstFrameAssetId: assetId } : {}),
    ...(request.purpose === 'last-frame' ? { lastFrameAssetId: assetId } : {}),
  };
};

const fnv1a = (value: string): string => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

export const storyboardImageSourceFingerprint = (
  storyboard: Storyboard,
  request: Pick<
    StoryboardImageGenerationRequest,
    | 'purpose'
    | 'shotId'
    | 'imagePromptRuleSetId'
    | 'imagePromptRuleSetVersion'
    | 'imagePromptPresetId'
    | 'imagePromptPresetVersion'
    | 'imagePromptFormat'
    | 'imageFrameIndex'
    | 'imageFrameCount'
    | 'imageFrameDescription'
    | 'imageFrameTimeSec'
  >,
  context?: StoryboardImageBuildContext,
): string => {
  // Generated images from this storyboard are outputs, not source facts. Exclude
  // them so an earlier FIFO item cannot make the remaining batch look stale.
  const generatedStoryboardAssetIds = new Set(
    (context?.assets || [])
      .filter((asset) => (
        asset.source === 'generated'
        && asset.sourceStoryboardId === storyboard.id
        && !(storyboard.globalReferenceAssetIds || []).includes(asset.id)
      ))
      .map((asset) => asset.id),
  );
  const fingerprintStoryboard = generatedStoryboardAssetIds.size
    ? {
        ...storyboard,
        firstFrameAssetId: storyboard.firstFrameAssetId
          && !generatedStoryboardAssetIds.has(storyboard.firstFrameAssetId)
          ? storyboard.firstFrameAssetId
          : undefined,
        lastFrameAssetId: storyboard.lastFrameAssetId
          && !generatedStoryboardAssetIds.has(storyboard.lastFrameAssetId)
          ? storyboard.lastFrameAssetId
          : undefined,
        shots: storyboard.shots.map((item) => ({
          ...item,
          referenceAssetIds: item.referenceAssetIds.filter((id) => !generatedStoryboardAssetIds.has(id)),
        })),
      }
    : storyboard;
  const fingerprintContext = context
    ? {
        ...context,
        assets: context.assets.filter((asset) => !generatedStoryboardAssetIds.has(asset.id)),
      }
    : undefined;
  const shotOffset = fingerprintStoryboard.shots.findIndex((shot) => shot.id === request.shotId);
  const shot = shotOffset >= 0 ? fingerprintStoryboard.shots[shotOffset] : undefined;
  const previousShot = shotOffset > 0 ? fingerprintStoryboard.shots[shotOffset - 1] : undefined;
  const builtRequest = shot
    ? buildRequest(fingerprintStoryboard, shot, request.purpose, fingerprintContext, request)
    : undefined;
  const referenceAssetsById = new Map(
    (fingerprintContext?.assets || []).map((asset) => [asset.id, asset] as const),
  );
  return `storyboard-image-${fnv1a(JSON.stringify({
    storyboardId: fingerprintStoryboard.id,
    purpose: request.purpose,
    imagePromptRuleSetId: request.imagePromptRuleSetId,
    imagePromptRuleSetVersion: request.imagePromptRuleSetVersion,
    imagePromptPresetId: request.imagePromptPresetId,
    imagePromptPresetVersion: request.imagePromptPresetVersion,
    imagePromptFormat: request.imagePromptFormat,
    imageFrameIndex: request.imageFrameIndex,
    imageFrameCount: request.imageFrameCount,
    imageFrameDescription: request.imageFrameDescription,
    imageFrameTimeSec: request.imageFrameTimeSec,
    sourceStoryTitle: fingerprintStoryboard.sourceStoryTitle || '',
    sourceStoryContent: fingerprintStoryboard.sourceStoryContent || '',
    globalLock: fingerprintStoryboard.globalLock,
    visualStyle: fingerprintStoryboard.visualStyle || '',
    continuityIn: fingerprintStoryboard.continuityIn || '',
    continuityOut: fingerprintStoryboard.continuityOut || '',
    aspectRatio: fingerprintStoryboard.aspectRatio,
    resolution: fingerprintStoryboard.resolution,
    orderedShotIds: fingerprintStoryboard.shots.map((item) => item.id),
    conversionSource: builtRequest?.conversionSource || '',
    referenceAssets: (builtRequest?.referenceAssetIds || []).map((id) => {
      const asset = referenceAssetsById.get(id);
      return asset ? {
        id: asset.id,
        checksum: asset.checksum || '',
        relativePath: asset.relativePath || '',
        url: asset.url || '',
        visualAnchor: asset.visualAnchor || '',
        prompt: asset.prompt || '',
        updatedAt: asset.updatedAt,
      } : { id };
    }),
    primaryReferenceAssetIds: builtRequest?.primaryReferenceAssetIds || [],
    previousResult: previousShot?.result || '',
    shot: shot ? {
      id: shot.id,
      index: shot.index,
      startSec: shot.startSec,
      endSec: shot.endSec,
      purpose: shot.purpose,
      subject: shot.subject,
      action: shot.action,
      camera: shot.camera,
      lighting: shot.lighting,
      result: shot.result,
      prompt: shot.prompt,
    } : null,
  }))}`;
};

export interface StoryboardImageBatchResult<
  T,
  TRequest extends StoryboardImageRequest = StoryboardImageRequest,
> {
  request: TRequest;
  status: 'succeeded' | 'failed' | 'cancelled';
  value?: T;
  error?: string;
  blockedBy?: number;
}

export interface ExecuteStoryboardImageGenerationInput<T> {
  request: StoryboardImageGenerationRequest;
  negativePrompt?: string;
  referenceImage?: string;
  referenceImages?: string[];
  primaryReferenceImageCount?: number;
  convertPrompt: (source: string) => Promise<string>;
  persistConvertedPrompt: (prompt: string) => void | Promise<void>;
  generateImage: (input: {
    prompt: string;
    negativePrompt?: string;
    referenceImage?: string;
    referenceImages?: string[];
    primaryReferenceImageCount?: number;
    width: number;
    height: number;
    sizeOverride?: boolean;
    resolutionPlan?: ImageResolutionPlan;
  }) => Promise<T>;
}

export interface ExecutedStoryboardImageGeneration<T> {
  finalPrompt: string;
  generated: T;
}

export const assertUsableConvertedStoryboardImagePrompt = (
  value: unknown,
  conversionSource: string,
  format: StoryboardImageGenerationRequest['imagePromptFormat'],
): string => {
  const prompt = typeof value === 'string' ? value.trim() : '';
  if (!prompt) throw new Error('分镜图片提示词转换失败：文本模型返回了空内容');
  try {
    return assertValidFinalImagePrompt(prompt, format, conversionSource);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error || '最终格式不合格');
    throw new Error(`分镜图片提示词转换失败：${detail}`);
  }
};

/** Enforce the non-bypassable conversion boundary before any image request. */
export const executeStoryboardImageGeneration = async <T>(
  input: ExecuteStoryboardImageGenerationInput<T>,
): Promise<ExecutedStoryboardImageGeneration<T>> => {
  const finalPrompt = assertUsableConvertedStoryboardImagePrompt(
    await input.convertPrompt(input.request.conversionSource),
    input.request.conversionSource,
    input.request.imagePromptFormat,
  );
  await input.persistConvertedPrompt(finalPrompt);
  const generated = await input.generateImage({
    prompt: finalPrompt,
    negativePrompt: input.negativePrompt,
    referenceImage: input.referenceImage,
    referenceImages: input.referenceImages,
    primaryReferenceImageCount: input.primaryReferenceImageCount,
    width: input.request.width,
    height: input.request.height,
    ...(typeof input.request.sizeOverride === 'boolean' ? { sizeOverride: input.request.sizeOverride } : {}),
    ...(input.request.resolutionPlan ? { resolutionPlan: input.request.resolutionPlan } : {}),
  });
  return { finalPrompt, generated };
};

export const runStoryboardImageBatch = async <
  T,
  TRequest extends StoryboardImageRequest = StoryboardImageRequest,
>(
  requests: readonly TRequest[],
  worker: (request: TRequest, index: number, firstResult?: T) => Promise<T>,
  canStart: (request: TRequest, index: number) => boolean = () => true,
): Promise<Array<StoryboardImageBatchResult<T, TRequest>>> => {
  if (!requests.length) return [];
  const pending = new Map<number, Promise<StoryboardImageBatchResult<T, TRequest>>>();
  const run = (index: number): Promise<StoryboardImageBatchResult<T, TRequest>> => {
    const existing = pending.get(index);
    if (existing) return existing;
    const request = requests[index];
    const siblings = requests.map((item, itemIndex) => ({ item, itemIndex }))
      .filter(({ item }) => item.storyboardId === request.storyboardId);
    const firsts = siblings.filter(({ item }) => item.purpose === 'first-frame');
    const tails = siblings.filter(({ item }) => item.purpose === 'last-frame');
    const dependencyIndex = request.purpose === 'last-frame' && firsts.length === 1 && tails.length === 1
      ? firsts[0].itemIndex : undefined;
    // Wait before taking a global queue slot, including tail-first input order.
    // A successful first frame supplements continuity. A failed first frame
    // does not invalidate the tail's own authored source and reference images.
    const operation = (async (): Promise<StoryboardImageBatchResult<T, TRequest>> => {
      const dependency = dependencyIndex === undefined ? undefined : await run(dependencyIndex);
      if (dependency?.status === 'cancelled') return {
        request, status: 'cancelled', blockedBy: dependencyIndex,
        error: '本批首帧已取消或停止，尾帧未继续提交。',
      };
      return enqueueImageTask(async () => {
        try {
          if (!canStart(request, index)) return { request, status: 'cancelled' } as const;
          return { request, status: 'succeeded', value: await worker(request, index, dependency?.value) } as const;
        } catch (error) {
          if (isGenerationTaskCancelledError(error)) return { request, status: 'cancelled' } as const;
          return {
            request,
            status: 'failed',
            error: error instanceof Error ? error.message : String(error || '图像生成失败'),
          } as const;
        }
      });
    })();
    pending.set(index, operation);
    return operation;
  };
  return Promise.all(requests.map((_request, index) => run(index)));
};

/** A fresh first result is supplemental continuity, never an identity or pose authority.
 * Callers add this returned asset to their captured assets without reading React state. */
export const withStoryboardFirstFrameContinuity = <T extends StoryboardImageRequest>(
  request: T,
  firstAsset: ReferenceAsset | undefined,
): T => {
  if (request.purpose !== 'last-frame' || !firstAsset
    || firstAsset.sourceStoryboardId !== request.storyboardId
    || firstAsset.imageVariant !== 'first-frame'
    || !hasUsableStoryboardReferencePixels(firstAsset)) return request;
  return {
    ...request,
    referenceAssetIds: uniqueIds([...request.referenceAssetIds, firstAsset.id]),
    continuityAssetId: firstAsset.id,
    conversionSource: [request.conversionSource,
      '本批首图仅补充本段外观材质、光照及环境连续性。人物身份、脸型、发型、发饰和服装设计仍分别以原角色参考图为准；不从首图继承姓名、画面左右、人物位置、机位、景别、朝向、动作或持物。当前尾帧的上述事实完全按本帧原稿，允许原稿有意改变视点。',
    ].join('\n'),
  };
};
