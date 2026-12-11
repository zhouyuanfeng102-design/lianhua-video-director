import type {
  ModelPromptFormat,
  ModelPromptOutput,
  Project,
  ReferenceAsset,
  Storyboard,
} from './types';
import type {
  PromptAdapterInput,
  PromptReferenceInput,
  ReferenceManifestEntry,
} from './promptAdapters';
import { sourceContentHash } from './sourceContentHash';
import { orderSemanticPromptContext, orderTextPromptData } from './textPromptLayout';
import { ADOPTED_VIDEO_EXPRESSION_RULE } from './videoCreativeDirection';
import { VIDEO_SCENE_CONTEXT_RULE, type VideoSceneContext } from './videoSceneContext';
import { STORY_CAUSALITY_RULE, STORY_CAUSALITY_TRANSLATION_RULE } from './storyCausalityRules';
import { MOSE_JIANGHU_NSFW_VIDEO_ACTION_RULE, MOSE_JIANGHU_NSFW_VIDEO_ACTION_TRANSLATION_RULE } from './nsfwPromptRules';
import { hasNsfwDetailSignal } from './promptConstraints';
import type { VideoPromptExecutionContext } from './videoPromptExecutionContext';

const MODEL_PROMPT_STRATEGY_VERSION = 'wan-natural-language-v1';
const clean = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

export interface ModelPromptPromptInput extends PromptAdapterInput {
  targetId: ModelPromptFormat;
  existingPrompt?: string;
  sourceEvidence?: Readonly<Record<string, unknown>>;
  executionContext?: VideoPromptExecutionContext;
  sequenceHandoff?: Readonly<Record<string, unknown>>;
  sceneContext?: VideoSceneContext;
  boardSourceFingerprint?: string;
  entityId?: string;
}

export type ModelPromptRequest = (
  systemPrompt: string,
  userPrompt: string,
  stage: 'review' | 'translate',
  transport?: { jsonObject?: true; textOnly?: true },
) => Promise<string>;

const stableValue = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stableValue);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== '')
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, item]) => [key, stableValue(item)]));
};

export const getModelPromptSourceFingerprint = (input: ModelPromptPromptInput): string => (
  sourceContentHash(JSON.stringify(stableValue({
    targetId: input.targetId,
    strategyVersion: MODEL_PROMPT_STRATEGY_VERSION,
    canonicalPrompt: input.canonicalPrompt,
    durationSec: input.durationSec,
    aspectRatio: input.aspectRatio,
    resolution: input.resolution,
    audioMode: input.audioMode,
    references: input.references || [],
    subjectDefinitions: input.subjectDefinitions || [],
    voiceIdentityFacts: input.voiceIdentityFacts || [],
    currentCharacterVoiceFacts: input.currentCharacterVoiceFacts,
    shotPrivateDetails: input.shotPrivateDetails || [],
    constraints: input.constraints || [],
    sourceEvidence: input.sourceEvidence,
    sceneContext: input.sceneContext,
  })))
);

const referencedAssetIds = (board: Storyboard): string[] => [
  ...board.shots.flatMap((shot) => shot.referenceAssetIds || []),
  ...(board.globalReferenceAssetIds || []),
  board.firstFrameAssetId || '',
  board.lastFrameAssetId || '',
  ...(board.audioLedger || []).map((cue) => cue.sourceAssetId || ''),
].filter(Boolean);

const sourceAssetFacts = (assets: readonly ReferenceAsset[], board: Storyboard) => {
  const selectedIds = new Set(referencedAssetIds(board));
  return assets.filter((asset) => selectedIds.has(asset.id)).map((asset) => ({
    id: asset.id,
    name: asset.name,
    type: asset.type,
    role: asset.role,
    source: asset.source,
    characterReferenceId: asset.characterReferenceId,
    sourceEntityKind: asset.sourceEntityKind,
    sourceEntityId: asset.sourceEntityId,
    visualAnchor: asset.visualAnchor,
    prompt: asset.prompt,
    sourceChecksum: asset.checksum,
    sourceStoryboardId: asset.sourceStoryboardId,
  }));
};

export const modelPromptBoardSourceFingerprint = (
  project: Pick<Project, 'characters' | 'locations' | 'props' | 'assets' | 'scenes'>,
  board: Storyboard,
): string => sourceContentHash(JSON.stringify(stableValue({
  canonicalPrompt: board.promptPlan?.canonicalPrompt || board.finalPrompt,
  durationSec: board.durationSec,
  aspectRatio: board.aspectRatio,
  resolution: board.resolution,
  audioMode: board.audioMode,
  workflow: board.workflow,
  inputMode: board.inputMode,
  shotMode: board.shotMode,
  shotCount: board.shotCount,
  shots: board.shots,
  creativeDirection: board.creativeDirection,
  stylePresetId: board.stylePresetId,
  directorStyleId: board.directorStyleId,
  directorStyleName: board.directorStyleName,
  directorStyleSummary: board.directorStyleSummary,
  cameraTerms: board.cameraTerms,
  lightingTerms: board.lightingTerms,
  visualStyle: board.visualStyle,
  globalLock: board.globalLock,
  extraRequirement: board.extraRequirement,
  globalReferenceAssetIds: board.globalReferenceAssetIds,
  audioLedger: board.audioLedger,
  sourceAssets: sourceAssetFacts(project.assets, board),
  characters: project.characters,
  locations: project.locations,
  props: project.props,
  scenes: (board.sourceSceneIds || []).map((id) => project.scenes.find((scene) => scene.id === id)).filter(Boolean),
})));

const mediaTypeOf = (reference: PromptReferenceInput): 'image' | 'video' | 'audio' => {
  const media = clean(reference.mediaType || reference.type).toLowerCase();
  if (media.includes('video') || media === 'clip' || media === 'mp4' || media === 'mov') return 'video';
  if (media.includes('audio') || media === 'sound' || media === 'mp3' || media === 'wav') return 'audio';
  return 'image';
};

const buildModelReferenceManifest = (
  format: ModelPromptFormat,
  references: readonly PromptReferenceInput[] = [],
): ReferenceManifestEntry[] => {
  const counts: Record<string, number> = { image: 0, video: 0, audio: 0 };
  return references.map((reference) => {
    const mediaType = mediaTypeOf(reference);
    const index = counts[mediaType] + 1;
    counts[mediaType] = index;
    const name = clean(reference.name || reference.fileName || reference.id) || `${mediaType} ${index}`;
    const tokenName = mediaType === 'image' ? (format === 'wan3' ? `图${index}` : `@图${index}`)
      : mediaType === 'video' ? (format === 'wan3' ? `视频${index}` : `@视频${index}`)
        : (format === 'wan3' ? `音频${index}` : `@音频${index}`);
    return {
      index,
      id: clean(reference.id) || `${mediaType}-${index}`,
      name,
      mediaType,
      role: clean(reference.referenceRole || reference.role) as ReferenceManifestEntry['role'],
      token: tokenName,
      responsibility: clean(reference.responsibility || reference.visualAnchor || reference.description)
        || '保持该参考素材的指定人物、动作、场景或声音职责',
      ...(clean(reference.source || reference.sourceUrl) ? { source: clean(reference.source || reference.sourceUrl) } : {}),
      ...(typeof reference.durationSec === 'number' ? { durationSec: reference.durationSec } : {}),
      ...(typeof reference.width === 'number' ? { width: reference.width } : {}),
      ...(typeof reference.height === 'number' ? { height: reference.height } : {}),
      ...(clean(reference.aspectRatio) ? { aspectRatio: clean(reference.aspectRatio) } : {}),
      targetBindings: reference.targetBindings || [],
      label: `${name} · ${clean(reference.referenceRole || reference.role)}`,
    };
  });
};

const promptSystem = (
  format: ModelPromptFormat,
  nsfw: boolean,
  hasReferences: boolean,
): string => {
  const wan = format === 'wan3';
  const name = wan ? 'Wan 3.0' : 'HappyWan';
  const formatRules = wan
    ? [
      '请写符合阿里云万相 Wan 3.0 的自然语言视频提示词。先用简短总体描述交代场景，再按输入中已经确认的镜头次序写清每镜的起止秒、主体、位置、动作起点与结果、景别和摄影机运动。镜头时间必须沿用既有切点，不重新分镜。',
      '图片、视频、音频引用按本次实际上传顺序使用已给定的中文标记“图N”“视频N”“音频N”，各媒体类型分别编号。只有本次确实上传的素材才能被引用。',
      '具体写出演员说话人和原语言对白。环境声只对应已给定的画面动作或声音素材。只在来源资料明确要求时写配乐、画面文字或负向要求。',
      '运镜写成自然动作句，说明镜头如何移动并落在哪个主体或构图上。动作、人物位置、道具归属和镜头末状态以来源证据为准。',
    ]
    : [
      '请写符合阿里云百炼 HappyWan 的自然语言视频提示词。组织为总体概述、素材绑定、整体场景设定和逐镜描述。逐镜沿用输入中已确认的顺序、起止秒和场景切点。',
      '图片、视频、音频引用按本次实际上传顺序使用已给定的“@图N”“@视频N”“@音频N”标记，各媒体类型分别编号。每项写清绑定对象和用途。同一角色在合照、分格图中的对应关系按素材说明逐一保留。',
      '逐镜具体说明人物的画面位置、朝向、动作起点、触发过程和可见结果，说明摄影机机位、景别、运动和停留构图。延续上一镜已经成立的人物、手势、道具状态和运动方向。',
      '对白标出说话人并逐字保留原语言。音效、环境声、音乐只按已给定剧情和设置表达。没有依据的内容不自行补充。',
    ];
  return [
    `你是${name}视频提示词编写器。`,
    STORY_CAUSALITY_RULE,
    '正文只根据本次给出的已确认剧情、人物、镜头、对白、声音、参考素材与创作设定撰写。完整保留事件因果、行动者、对象、先后、并行动作、人物身份和原对白。不要借理解材料新增剧情、镜头、台词、动作或配乐。',
    ...formatRules,
    '画面描述、声音说明和镜头语言用中文。对白按原台词的语言和文字保留，不要翻译对白。最终只返回可直接提交给目标视频模型的提示词正文，不要解释、免责声明或代码围栏。',
    hasReferences ? '素材引用标记和素材绑定职责必须与 referenceManifest 完全相符。' : '本次未提供外部参考素材，不要凭空创建参考标记。',
    nsfw ? MOSE_JIANGHU_NSFW_VIDEO_ACTION_RULE : '',
  ].filter(Boolean).join('\n');
};

const translationSystem = (format: ModelPromptFormat, nsfw: boolean): string => [
  STORY_CAUSALITY_TRANSLATION_RULE,
  `你是 ${format === 'wan3' ? 'Wan 3.0' : 'HappyWan'} 视频提示词的中文译英文翻译器。把完整提示词中的场景、身份、动作、摄影、环境、风格和声音说明译成自然准确的英文，并保持原稿适用的${format === 'wan3' ? 'Wan 3.0' : 'HappyWan'}自然语言结构。`,
  'sourcePrompt 是唯一翻译依据。完整保留镜头顺序、时间范围、数值、人物原名、动作因果和参考素材标记。画面文字和对白保持原语言与原字，除非源稿对该句对白明确要求使用英语。不要增删、调换、重新导演或总结镜头，也不要把来源未写的声音或画面内容补进英文稿。',
  format === 'wan3'
    ? '把图N、视频N、音频N分别译写为 Image N、Video N、Audio N，逐个保持素材类型、序号和绑定对象。'
    : '把@图N、@视频N、@音频N分别译写为@ImageN、@VideoN、@AudioN，逐个保持素材类型、序号和绑定对象。',
  '动作主体、动作对象、运动方向、人物朝向、运镜主体、开始时的状态和动作完成后的状态逐项按原稿传递。镜头移动译成自然英文动作句，保留原稿给出的幅度、速度、方向与落点。',
  '只返回完整英文提示词正文，不要解释、翻译说明或代码围栏。',
  nsfw ? MOSE_JIANGHU_NSFW_VIDEO_ACTION_TRANSLATION_RULE : '',
].filter(Boolean).join('\n');

const buildWriterEvidence = (
  input: ModelPromptPromptInput,
  referenceManifest: readonly ReferenceManifestEntry[],
): Record<string, unknown> => {
  const { creativeDirection: _planningPreferences, ...sourceEvidence } = { ...(input.sourceEvidence || {}) };
  const sequenceContext = sourceEvidence.sequenceSegmentContext;
  if (sequenceContext && typeof sequenceContext === 'object' && !Array.isArray(sequenceContext)) {
    const { creativeDirection: _segmentPreferences, ...adoptedContext } = sequenceContext as Record<string, unknown>;
    sourceEvidence.sequenceSegmentContext = orderSemanticPromptContext(adoptedContext);
  }
  return orderTextPromptData({
    videoSpecification: {
      durationSec: input.durationSec,
      aspectRatio: input.aspectRatio,
      resolution: input.resolution,
      audioMode: input.audioMode,
    },
    canonicalTimeline: input.canonicalPrompt,
    ...(input.existingPrompt ? { existingModelPrompt: input.existingPrompt } : {}),
    references: input.references || [],
    referenceManifest,
    subjectDefinitions: input.subjectDefinitions || [],
    voiceIdentityFacts: input.voiceIdentityFacts || [],
    currentCharacterVoiceFacts: input.currentCharacterVoiceFacts,
    shotPrivateDetails: input.shotPrivateDetails || [],
    constraints: input.constraints || [],
    sourceEvidence: orderTextPromptData(sourceEvidence,
      ['sequenceSegmentContext', 'characterIdentityFacts', 'currentCharacterVoiceFacts', 'globalContinuityFacts', 'sourceStoryContent']),
    sequenceHandoff: input.sequenceHandoff,
    sceneContext: input.sceneContext ? structuredClone(input.sceneContext) : undefined,
    executionContext: input.executionContext,
  }, ['sourceEvidence', 'subjectDefinitions', 'constraints']);
};

export interface GenerateModelPromptOptions {
  input: ModelPromptPromptInput;
  request: ModelPromptRequest;
  isCurrent?: () => boolean;
}

const assertCurrent = (isCurrent?: () => boolean): void => {
  if (isCurrent && !isCurrent()) {
    const error = new Error('当前项目、章节或分镜已变化，新模型提示词未保存。');
    error.name = 'AbortError';
    throw error;
  }
};

export const generateModelPromptChinese = async ({
  input, request, isCurrent,
}: GenerateModelPromptOptions): Promise<ModelPromptOutput> => {
  assertCurrent(isCurrent);
  const referenceManifest = buildModelReferenceManifest(input.targetId, input.references);
  const sourceFingerprint = getModelPromptSourceFingerprint(input);
  const evidence = buildWriterEvidence(input, referenceManifest);
  const nsfw = hasNsfwDetailSignal(input.nsfwDetail ? 'NSFW' : '',
    input.canonicalPrompt, JSON.stringify(input.sourceEvidence || ''), ...(input.constraints || []));
  const response = await request([
    promptSystem(input.targetId, nsfw, referenceManifest.length > 0),
    ADOPTED_VIDEO_EXPRESSION_RULE,
    VIDEO_SCENE_CONTEXT_RULE,
    input.executionContext
      ? 'executionContext描述的是用户当前已选连接的事实。unknown表示未知。不要因模型名称推断工作流具有特定参考能力，也不要将内部连接信息写入提示词正文。'
      : '',
  ].filter(Boolean).join('\n\n'),
  `<model_prompt_source_data>\n${JSON.stringify(evidence, null, 2).replace(/</gu, '\\u003c').replace(/>/gu, '\\u003e')}\n</model_prompt_source_data>\n根据以上已确认资料撰写${input.targetId === 'wan3' ? 'Wan 3.0' : 'HappyWan'}中文提示词。`, 'review');
  assertCurrent(isCurrent);
  return {
    targetId: input.targetId,
    promptZh: response.replace(/^\uFEFF/u, '').replace(/^\s*```(?:text|markdown)?\s*\r?\n/u, '')
      .replace(/\r?\n\s*```\s*$/u, '').trim(),
    durationSec: input.durationSec,
    sourceFingerprint,
    ...(input.boardSourceFingerprint ? { boardSourceFingerprint: input.boardSourceFingerprint } : {}),
    referenceManifest: referenceManifest.map((item) => ({ ...item })),
    warnings: [],
    generatedAt: Date.now(),
    entityId: input.entityId || '',
  };
};

export const translateModelPromptToEnglish = async ({
  format, sourcePrompt, request, isCurrent,
}: {
  format: ModelPromptFormat;
  sourcePrompt: string;
  request: ModelPromptRequest;
  isCurrent?: () => boolean;
}): Promise<string> => {
  assertCurrent(isCurrent);
  const nsfw = hasNsfwDetailSignal(sourcePrompt);
  const response = await request(translationSystem(format, nsfw),
    `<sourcePrompt>\n${sourcePrompt}\n</sourcePrompt>\nTranslate the authored prompt into English under the system rules.`, 'translate');
  assertCurrent(isCurrent);
  return response.replace(/^\uFEFF/u, '').replace(/^\s*```(?:text|markdown)?\s*\r?\n/u, '')
    .replace(/\r?\n\s*```\s*$/u, '').trim();
};

export const translateModelPromptEnglish = async ({
  format, sourcePrompt, request, isCurrent, sourceCharacters: _sourceCharacters,
}: {
  format: ModelPromptFormat;
  sourcePrompt: string;
  request: ModelPromptRequest;
  isCurrent?: () => boolean;
  sourceCharacters?: readonly { id: string; name: string }[];
}): Promise<string> => translateModelPromptToEnglish({ format, sourcePrompt, request, isCurrent });

export const generateModelBilingualOutput = async ({
  input, request, isCurrent, onChinese, onEnglish,
}: GenerateModelPromptOptions & {
  onChinese: (output: ModelPromptOutput) => boolean | Promise<boolean>;
  onEnglish: (output: ModelPromptOutput) => boolean | Promise<boolean>;
}): Promise<ModelPromptOutput> => {
  const chinese = await generateModelPromptChinese({ input, request, isCurrent });
  const checkpoint = { ...chinese, englishError: '' };
  if (!await onChinese(checkpoint)) assertCurrent(() => false);
  assertCurrent(isCurrent);
  let output: ModelPromptOutput;
  try {
    const promptEn = await translateModelPromptToEnglish({
      format: input.targetId,
      sourcePrompt: chinese.promptZh,
      request,
      isCurrent,
    });
    output = { ...checkpoint, promptEn, englishSourceFingerprint: chinese.sourceFingerprint };
  } catch (error) {
    assertCurrent(isCurrent);
    if (error instanceof Error && error.name === 'AbortError') throw error;
    output = { ...checkpoint, englishError: error instanceof Error ? error.message : '英文模型提示词翻译失败。' };
  }
  if (!await onEnglish(output)) assertCurrent(() => false);
  return output;
};

export const hasCurrentModelPrompt = (
  project: Pick<Project, 'characters' | 'locations' | 'props' | 'assets' | 'scenes'>,
  board: Storyboard,
  format: ModelPromptFormat,
  language: 'zh' | 'en' = 'zh',
): boolean => {
  const output = board.modelPromptOutputs?.[format];
  return Boolean(output?.promptZh.trim()
    && output.entityId === board.id
    && !board.sourceStale
    && output.boardSourceFingerprint === modelPromptBoardSourceFingerprint(project, board)
    && (language !== 'en' || output.promptEn?.trim()
      && output.englishSourceFingerprint === output.sourceFingerprint));
};
