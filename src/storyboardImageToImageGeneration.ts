import type { AppState, ImageGenerationTask, ImageReferenceAssetSnapshot, ReferenceAsset, Storyboard, StoryboardImageToImageSettings } from './types';
import type { ManagedMediaResult } from './storage';
import { createId, safeFileName } from './storage';
import { applyOwnedProjectUpdate } from './appEffects';
import { cloneImageBatchConfig, imageBatchTaskIsActive } from './imageBatch';
import { captureImageApiSnapshot, resolveWorkbenchImageApi } from './imageApiSelection';
import { createImageReferenceAssetSnapshot, imageReferenceSnapshotAssets } from './imageGeneration';
import { createImageGenerationTask, GenerationTaskCancelledError, isGenerationTaskCancelledError, isGenerationTaskRevoked, patchImageGenerationTask, settleImageGenerationTask, runImageTask } from './generationTasks';
import { requestImageModel, requestImagePromptConverter, requestTextModel } from './services/llm';
import { readGeneratedImageDimensions } from './imageDimensions';
import { imageReturnedSizeWarning } from './imageOutputSize';
import { assertValidFinalImagePrompt, buildImagePromptConverterSystemPrompt, gptImage25MicroNsfwConverterExtraRule, resolveImagePromptSelection, sanitizeFinalImagePrompt, type ImagePromptBackend } from './imagePromptRules';
import { buildImagePromptIdentityContext } from './imagePromptIdentityContext';
import { getSafeErrorDiagnostics } from './errorDiagnostics';
import { defaultStoryboardImageOutputSize, resolveStoryboardImageOutputSize } from './storyboardImageOutputSize';
import { runStoryboardImageBatch, withStoryboardFirstFrameContinuity, type StoryboardImageBatchLifecycle, type StoryboardReferenceImageLoader } from './storyboardImages';
import { assertDirectStoryboardImageApiSupport, buildDirectStoryboardImageBatchRequests, directStoryboardImageSourceFingerprint, normalizeStoryboardImageToImageSettings, resolveDirectStoryboardReferenceImages, type DirectStoryboardImagePromptConversion } from './storyboardImageToImage';
import { buildStoryboardImagePromptWithReferences } from './storyboardImageReferences';
import { SEEDREAM_STORYBOARD_CONVERTER_EXTRA, seedreamPrivateSkinReference } from './seedreamImagePromptRules';
import { currentStoryboardFrameSpatialSource } from './storyboardImageReferenceIdentity';
import { supplementStoryboardImageCharacterReferences } from './storyboardImageCharacterReferences';
import { requestStoryboardImageFramePlan, validateStoryboardImagePlanCount, type StoryboardImageFramePlan } from './storyboardImagePlan';
import { withDirectImageRegenerationSnapshot } from './imageAssetRegenerationSnapshot';
import { imagePromptOutputSpecificationRule } from './imageGeneration';
import { authoredStoryboardImageSourceFingerprint, failImagePreparationTasks, updateImagePreparationTasks } from './imageTaskPreparation';
import { sourceContentHash } from './sourceContentHash';
import { selectedRunningHubImageWorkflow, validateRunningHubImageConfig } from './runningHubImage';
import { withTextApiUsageContext } from './textApiUsage';

type Update = (updater: (state: AppState) => AppState) => void;

export interface DirectStoryboardImageErrorDetail {
  stage: 'image-preparation' | 'image-reference-load' | 'image-frame-plan' | 'image-prompt-convert' | 'image-generation' | 'image-result-save';
  /** Request-owned scalar metadata only; never credentials or live settings. */
  context: { projectId: string; projectName: string; provider: string; model: string; endpoint: string };
}

export interface DirectStoryboardImageGenerationContext {
  getState: () => AppState;
  update: Update;
  updateBackground: Update;
  lifecycle: StoryboardImageBatchLifecycle;
  loader: StoryboardReferenceImageLoader;
  storeImage?: (payload: { dataUrl: string; fileName?: string }) => Promise<ManagedMediaResult>;
  generateImage?: typeof requestImageModel;
  /** Static-frame planning and prompt conversion use authored text only;
   * selected image pixels are frozen separately for the image API. */
  planFrames?: typeof requestStoryboardImageFramePlan;
  requestText?: typeof requestTextModel;
  convertPrompt?: typeof requestImagePromptConverter;
  notify: (message: string, tone?: 'normal' | 'error') => void;
  reportError?: (error: unknown, detail?: DirectStoryboardImageErrorDetail) => void;
}

export interface DirectStoryboardImageGenerationOptions {
  mode: 'storyboard-shots' | 'boundary-frames' | 'selected-shots';
  shotIds?: readonly string[];
  count?: number;
}

/** Track authored source facts only. Picker settings, resolution controls,
 * output links and unrelated task writes cannot invalidate a captured batch. */
const planningSourceIdentity = (project: AppState['project'], board: Storyboard): string => {
  const sourceSceneIds = new Set([board.sceneId, ...(board.sourceSceneIds || [])]);
  return JSON.stringify({
    projectId: project.id,
    sourceDocuments: project.sourceDocuments.filter((document) => board.chapterId
      ? document.id === board.chapterId
      : Boolean(board.sourceStoryContent && document.content === board.sourceStoryContent
        || board.sourceContentHash && sourceContentHash(document.content) === board.sourceContentHash))
      .map(({ id, name, content }) => ({ id, name, content })),
    scenes: project.scenes.filter((scene) => sourceSceneIds.has(scene.id)).map(({ id, title, content, summary }) => ({ id, title, content, summary })),
    board: authoredStoryboardImageSourceFingerprint(board),
  });
};

const imagePromptBackendForApi = (
  backend: AppState['settings']['imageApi']['backend'],
): Exclude<ImagePromptBackend, 'all'> => (
  backend === 'sd_webui' ? 'sd-webui' : backend === 'runninghub' ? 'openai' : backend
);

const directReferenceConversionRule = [
  '本次转换结果将用于分镜图生图：参考图会随同一请求上传并负责身份、外貌或场景外观；最终提示词只描述当前目标静帧，不写上传图片编号、规则名称、字段名或制作说明。',
  '保留所选时刻的具名世界位置、人物间及人物到固定地标的距离端点、阻隔与通路，再按该时刻机位确定实际可见的主体数量、动作、遮挡层、衣着状态和参考图身份；参考图的临时持物、姿态和背景不得覆盖当前镜头，不能用前后景、景深或隔门对望替代既有真实距离。',
  '分镜图片只能表现一个明确可见的静止瞬间，使用一个景别、一个机位和一套光线；首尾帧按对应时刻的实际裁切取景，不为展示身份补出画外人物、脸或全身。',
  '首帧只冻结开始边界的入口状态与起始可见集合；整镜动作及运镜是时序资料，随后后拉才揭示的侧肩、走近才成立的接触和后续入画者不默认属于首帧。未来剧情只解释起始空间余量，不提前演出、不改变距离或把画外的人移到门边来凑同框。',
  '只描述画面里真实可见的主体、动作或状态、地点、空间层次、固定道具、构图、光线、风格和连续性锚点。',
  '被分析、被寻找、被定位、被谈论或可能存在的对象不等于实际出镜主体；原文未明确可见时不得让其出镜。',
  '不得输出剧情原文、字段标题、时间戳、音效、台词、镜头切换、运镜过程、模板占位词、Markdown、解释或制作过程；当前生效的具名世界位置、距离端点、数值、尺度和通路关系是画面事实，必须写入最终生图正文，不随制作过程说明一起删除。',
].join('\n');

/** Only image-only preferences change: no H3, shot fields or video bindings. */
export const updateStoryboardImageToImageSettings = (
  state: AppState, projectId: string, storyboardId: string, settings: StoryboardImageToImageSettings,
): AppState => applyOwnedProjectUpdate(state, projectId, (project) => ({
  ...project,
  storyboards: project.storyboards.map((board) => board.id === storyboardId ? {
    ...board, imageToImage: normalizeStoryboardImageToImageSettings(settings, board.shots.map((shot) => shot.id)),
  } : board),
}));

/** All image buttons freeze the selected originals and convert authored shot
 * text with the selected image rules before submitting those original pixels. */
export const generateDirectStoryboardImages = async (
  ctx: DirectStoryboardImageGenerationContext, projectId: string, storyboardId: string,
  options: DirectStoryboardImageGenerationOptions = { mode: 'storyboard-shots' },
): Promise<void> => {
  const initial = ctx.getState();
  if (initial.project.id !== projectId) return;
  const liveBoard = initial.project.storyboards.find((item) => item.id === storyboardId);
  if (!liveBoard) { ctx.notify('所选分镜已不存在，请重新选择。', 'error'); return; }
  const board = cloneImageBatchConfig(liveBoard);
  const requested = cloneImageBatchConfig(options);
  const projectContextSnapshot = { projectId, projectName: initial.project.name };
  const textApi = withTextApiUsageContext(cloneImageBatchConfig(initial.settings.textApi), {
    ...projectContextSnapshot, chapterId: board.chapterId,
    chapterName: initial.project.sourceDocuments.find((chapter) => chapter.id === board.chapterId)?.name,
    segmentIndex: board.segmentIndex, connectionName: '文本 API',
  }, 'image-prompt-convert');
  const textErrorContext: DirectStoryboardImageErrorDetail['context'] = {
    ...projectContextSnapshot, provider: textApi.provider, model: textApi.model, endpoint: textApi.baseUrl,
  };
  let imageErrorContext: DirectStoryboardImageErrorDetail['context'] = {
    ...projectContextSnapshot, provider: initial.settings.imageApi.backend,
    model: initial.settings.imageApi.model, endpoint: initial.settings.imageApi.baseUrl,
  };
  let failureDetail: DirectStoryboardImageErrorDetail = { stage: 'image-preparation', context: imageErrorContext };
  let tasks: ImageGenerationTask[] = [];
  // The original button paths and every direct mode own the same board lease.
  const lease = ctx.lifecycle.begin(`${projectId}:${storyboardId}`);
  if (!lease) { ctx.notify('当前分镜已有图片批次正在生成，请等待任务完成。', 'normal'); return; }
  const sourceIdentity = planningSourceIdentity(initial.project, board);
  const ownerProject = (state: AppState) => state.project.id === projectId
    ? state.project : state.projects.find((project) => project.id === projectId);
  const sourceIsCurrent = () => {
    const current = ctx.getState();
    const project = ownerProject(current);
    const currentBoard = project?.storyboards.find((item) => item.id === storyboardId);
    return ctx.lifecycle.canSubmit(lease) && Boolean(project && currentBoard)
      && planningSourceIdentity(project!, currentBoard!) === sourceIdentity
      && (!tasks.length || tasks.some((task) => imageBatchTaskIsActive(current, projectId, task)));
  };
  const assertSourceCurrent = () => {
    if (!sourceIsCurrent()) throw new GenerationTaskCancelledError('任务已取消，或原剧情、H3 分镜已变化，本次未提交生图请求。');
  };
  const announce = (message: string, tone?: 'normal' | 'error') => {
    if (ctx.getState().project.id === projectId) ctx.notify(message, tone);
  };
  try {
    const settings = normalizeStoryboardImageToImageSettings(board.imageToImage, board.shots.map((shot) => shot.id));
    if (requested.count !== undefined) {
      if (requested.mode !== 'storyboard-shots') throw new Error('自定义图片数量仅用于分镜图片生成。');
      validateStoryboardImagePlanCount(requested.count);
    }
    const selection = resolveWorkbenchImageApi(initial.settings, 'ordinary');
    if (selection.issue) throw new Error(selection.issue);
    const api = cloneImageBatchConfig(selection.config);
    imageErrorContext = { ...projectContextSnapshot, provider: api.backend, model: api.model, endpoint: api.baseUrl };
    failureDetail = { stage: 'image-preparation', context: imageErrorContext };
    if (api.backend === 'runninghub') {
      const issue = validateRunningHubImageConfig(api, settings.referenceAssetIds.length);
      if (issue) throw new Error(issue);
    }
    if (!api.enabled || !api.baseUrl.trim() || (api.backend === 'openai' && !api.model.trim())) {
      throw new Error('请先配置并启用可用的生图 API。');
    }
    assertDirectStoryboardImageApiSupport(api, settings.referenceAssetIds.length);
    let directPromptConversion: DirectStoryboardImagePromptConversion | undefined;
    let imagePromptTrace: Pick<ImageGenerationTask,
      | 'imagePromptRuleSetId'
      | 'imagePromptRuleSetName'
      | 'imagePromptRuleSetVersion'
      | 'imagePromptPresetId'
      | 'imagePromptPresetName'
      | 'imagePromptPresetVersion'
      | 'imagePromptFormat'
    > | undefined;
    let imagePromptConverterRules = '';
    let conversionIdentityContext = '';
    let firstFrameIdentityContext = '';
    let selectedPromptFormat: NonNullable<ImageGenerationTask['imagePromptFormat']> = 'natural-language';
    let negativePrompt = '';
    try {
      const imagePromptSelection = resolveImagePromptSelection({
        backend: imagePromptBackendForApi(api.backend),
        model: api.backend === 'runninghub' ? selectedRunningHubImageWorkflow(api)?.name || '' : api.model,
        assetKind: 'storyboard',
        manualRuleSetId: initial.settings.imagePromptRuleSetIdByBackend?.[api.backend],
        manualPresetId: initial.settings.imagePromptPresetIdByAssetKind?.storyboard,
        state: initial.imagePromptRules,
      });
      selectedPromptFormat = imagePromptSelection.ruleSet.format;
      {
        const sourceSceneIds = new Set([board.sceneId, ...(board.sourceSceneIds || [])]);
        const sourceScenes = [
          ...(board.sourceSceneSnapshots || []),
          ...initial.project.scenes.filter((scene) => sourceSceneIds.has(scene.id)),
        ];
        const sourceCharacterIds = new Set(sourceScenes.flatMap((scene) => scene.characterIds));
        const characterNames = initial.project.characters
          .filter((character) => !character.dossier?.archivedIntoCharacterId && sourceCharacterIds.has(character.id))
          .map((character) => character.name);
        // Give the existing converter immutable authored identity evidence,
        // with this board's own story before any broader project context.
        // This text never changes H3, direct visual sources or image prompts.
        conversionIdentityContext = buildImagePromptIdentityContext(initial.project, characterNames, board);
        if (requested.mode === 'boundary-frames') {
          firstFrameIdentityContext = buildImagePromptIdentityContext(initial.project, characterNames, board, { imageVariant: 'first-frame' });
        }
        imagePromptTrace = {
          imagePromptRuleSetId: imagePromptSelection.ruleSet.id,
          imagePromptRuleSetName: imagePromptSelection.ruleSet.name,
          imagePromptRuleSetVersion: imagePromptSelection.ruleSet.version,
          imagePromptPresetId: imagePromptSelection.preset.id,
          imagePromptPresetName: imagePromptSelection.preset.name,
          imagePromptPresetVersion: imagePromptSelection.preset.version,
          imagePromptFormat: imagePromptSelection.ruleSet.format,
        };
        directPromptConversion = {
          ruleSetId: imagePromptSelection.ruleSet.id,
          ruleSetVersion: imagePromptSelection.ruleSet.version,
          presetId: imagePromptSelection.preset.id,
          presetVersion: imagePromptSelection.preset.version,
          format: imagePromptSelection.ruleSet.format,
          mode: 'selected-image-rules',
          version: 4,
        };
        imagePromptConverterRules = buildImagePromptConverterSystemPrompt(
          imagePromptSelection,
          [
            imagePromptSelection.ruleSet.id === 'image-rule-seedream'
              ? `${SEEDREAM_STORYBOARD_CONVERTER_EXTRA}有参考图时按上传顺序写图1、图2，人物图只取脸和头发。私密部位图${seedreamPrivateSkinReference('这个人')}`
              : directReferenceConversionRule,
            gptImage25MicroNsfwConverterExtraRule(imagePromptSelection, 'storyboard', 'storyboard-frame'),
            requested.count !== undefined
              ? imagePromptSelection.ruleSet.id === 'image-rule-seedream'
                ? '本批次为用户自定义数量的分镜静帧。每张只写这一下已经成立的姿势。'
                : '本批次为用户自定义数量的分镜静帧。AI 选定时刻与裁切只能解释原镜允许的画面，先保留 H3 明确的具名世界位置、距离端点和通路，再确定机位与可见集合；不能覆盖 H3 明确的站位、距离、机位、身体侧别和画外状态，也不把全部动作阶段同时入画。'
              : '',
          ].join('\n'),
          'storyboard-frame',
        );
        negativePrompt = sanitizeFinalImagePrompt([
          imagePromptSelection.ruleSet.negativePrompt,
          imagePromptSelection.preset.negativePrompt,
        ].filter(Boolean).join(', '), selectedPromptFormat);
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error || '未知错误');
      throw new Error(`分镜图生图规则解析失败：${detail}`);
    }
    if (requested.count !== undefined && (!textApi.enabled || !textApi.baseUrl.trim() || !textApi.model.trim())) {
      failureDetail = { stage: 'image-frame-plan', context: textErrorContext };
      throw new Error('自定义分镜图片数量需要已配置的文本 API 规划原剧情中的静帧；参考图仍直接提交生图接口，不会用于图片转文字。');
    }
    if (directPromptConversion && (!textApi.enabled || !textApi.baseUrl.trim() || !textApi.model.trim())) {
      failureDetail = { stage: 'image-prompt-convert', context: textErrorContext };
      throw new Error('分镜图生图必须先由文本模型按所选生图规则和分类预设转换成最终图片提示词；请先启用并配置文本 API，本次没有调用图像模型。');
    }
    const size = resolveStoryboardImageOutputSize(initial.settings.storyboardImageOutputSize || defaultStoryboardImageOutputSize(), board.aspectRatio, api);
    if (size.issue) throw new Error(`分镜图片分辨率无效：${size.issue}`);
    if (imagePromptConverterRules) imagePromptConverterRules += `\n\n${imagePromptOutputSpecificationRule({ width: size.width, height: size.height, aspectRatio: size.resolutionPlan?.logicalAspectRatio || board.aspectRatio, resolution: size.resolutionPlan?.tier }, 'storyboard-frame')}`;
    if (directPromptConversion) directPromptConversion = { ...directPromptConversion, converterSystemPrompt: imagePromptConverterRules, negativePrompt };
    const projectContext = {
      includeReferenceMetadata: selectedPromptFormat === 'natural-language',
      characters: cloneImageBatchConfig(initial.project.characters.filter((character) => !character.dossier?.archivedIntoCharacterId)), locations: cloneImageBatchConfig(initial.project.locations),
      props: cloneImageBatchConfig(initial.project.props), scenes: cloneImageBatchConfig(initial.project.scenes),
      // Top-level copies freeze image locators/immutable pixel strings without
      // JSON-duplicating the entire project's potentially large media library.
      assets: initial.project.assets.map((asset) => ({ ...asset, tags: [...asset.tags] })), projectName: initial.project.name,
      generationTaskNames: initial.project.generationTasks.flatMap((task) => 'name' in task ? [task.name] : []),
      currentImagePromptsByShotId: Object.fromEntries(initial.project.generationTasks
        .filter((task) => task.kind === 'image' && task.imageGenerationMode === 'image-to-image'
          && task.imageVariant === 'storyboard-frame' && !task.imageFrameDescription
          && task.sourceStoryboardId === storyboardId && task.sourceShotId && task.prompt.trim() && task.sourceFingerprint)
        .slice().reverse().flatMap((task) => task.kind === 'image' ? [[task.sourceShotId!, {
          prompt: task.prompt, sourceFingerprint: task.sourceFingerprint!,
        }]] : [])),
      ...(directPromptConversion ? { directPromptConversion, conversionIdentityContext } : {}),
    };
    failureDetail = { stage: 'image-reference-load', context: imageErrorContext };
    const initialRequests = requested.count === undefined
      ? buildDirectStoryboardImageBatchRequests(board, {
          mode: requested.mode, shotIds: requested.shotIds, referenceAssetIds: settings.referenceAssetIds,
        }, projectContext, size)
      : [];
    const taskCount = requested.count ?? initialRequests.length;
    if (!taskCount || !board.shots.length) throw new Error('当前没有可生成图片的视频分镜。');
    const createdAt = Date.now();
    const batchId = createId('direct_image_batch');
    tasks = Array.from({ length: taskCount }, (_, index) => {
      const request = initialRequests[index];
      return createImageGenerationTask({
        id: createId('image_task'), name: request?.name || `${initial.project.name} · 第 ${board.segmentIndex || 1} 段 · 静帧 ${index + 1}（待规划）`,
        assetKind: 'storyboard', imageVariant: request?.imageVariant || 'storyboard-frame',
        imageFrameBatchId: requested.mode === 'boundary-frames' ? undefined : batchId,
        ...(requested.count !== undefined ? { imageFrameIndex: index + 1, imageFrameCount: taskCount } : {}),
        imageGenerationMode: 'image-to-image', prompt: '', imagePromptFormat: selectedPromptFormat,
        negativePrompt: negativePrompt || undefined,
        ...(imagePromptTrace || {}),
        conversionSource: request?.conversionSource || '', width: size.width, height: size.height,
        sizeOverride: size.sizeOverride, resolutionPlan: size.resolutionPlan,
       ...(directPromptConversion ? { conversionIdentityContext: request?.purpose === 'first-frame' ? firstFrameIdentityContext : conversionIdentityContext,
          converterSystemPrompt: imagePromptConverterRules } : {}),
        backend: api.backend, model: api.backend === 'comfyui'
          ? api.comfyuiWorkflows?.find((item) => item.id === api.activeComfyuiWorkflowId)?.name || 'ComfyUI Workflow'
          : api.backend === 'runninghub' ? selectedRunningHubImageWorkflow(api)?.name || 'RunningHub 云端图片'
          : api.model.trim(),
        sourceStoryboardId: board.id, sourceShotId: request?.shotId,
        referenceAssetIds: [...settings.referenceAssetIds], primaryReferenceAssetIds: [...settings.referenceAssetIds],
        batchId, batchIndex: index + 1, batchCount: taskCount, preparationStage: 'reference',
      }, createdAt + index, 'queued');
    });
    ctx.lifecycle.trackBatchSubmissions(lease, tasks.map((task) => task.id));
    let committed = false;
    ctx.updateBackground((state) => {
      const project = ownerProject(state);
      const currentBoard = project?.storyboards.find((item) => item.id === storyboardId);
      if (!ctx.lifecycle.canSubmit(lease) || !project || !currentBoard
        || planningSourceIdentity(project, currentBoard) !== sourceIdentity) return state;
      committed = true;
      return applyOwnedProjectUpdate(state, projectId, (owner) => ({
        ...owner, generationTasks: [...tasks, ...owner.generationTasks],
      }));
    });
    if (!committed) throw new GenerationTaskCancelledError('原剧情或 H3 分镜已变化，本次未提交生图请求。');
    announce(`已加入 ${tasks.length} 个分镜图生图任务，正在准备参考图；可在“生成任务”查看进度或取消排队。`);
    announce(`正在固定本段 ${settings.referenceAssetIds.length} 张公共参考图；保留公共图顺序，并按每张最终画面中的人物补充角色参考图。`);
    const apiSnapshot = await captureImageApiSnapshot(api, selection.profileId);
    assertSourceCurrent();
    const cache = new Map<string, Promise<string>>();
    const snapshots = new Map<string, ImageReferenceAssetSnapshot>();
    // Public originals are frozen before queueing. Character references found
    // in a converted still use the same cache and are frozen only once per batch.
    const freezeReference = async (id: string, assertCurrent: () => void): Promise<ImageReferenceAssetSnapshot> => {
      assertCurrent();
      const existing = snapshots.get(id);
      if (existing) return existing;
      const asset = projectContext.assets.find((item) => item.id === id);
      const [dataUrl] = await resolveDirectStoryboardReferenceImages([id], projectContext.assets, ctx.loader, cache);
      assertCurrent();
      if (!asset) throw new Error(`参考图已不存在：${id}`);
      let managed: ManagedMediaResult | undefined;
      if (asset.dataUrl || !asset.managed || !asset.relativePath || !/^[a-f0-9]{64}$/iu.test(asset.checksum || '')) {
        if (!ctx.storeImage) throw new Error(`当前环境无法保存参考图快照：${asset.name}，请在桌面版使用图生图。`);
        managed = await ctx.storeImage({ dataUrl, fileName: `${safeFileName(asset.name)}-图生图参考.png` });
        assertCurrent();
      }
      const snapshot = createImageReferenceAssetSnapshot(asset, managed);
      snapshots.set(id, snapshot);
      return snapshot;
    };
    failureDetail = { stage: 'image-reference-load', context: imageErrorContext };
    for (const id of settings.referenceAssetIds) await freezeReference(id, assertSourceCurrent);
    assertSourceCurrent();
    let frames: StoryboardImageFramePlan[] | undefined;
    if (requested.count !== undefined) {
      failureDetail = { stage: 'image-frame-plan', context: textErrorContext };
      ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => ({
        ...project, generationTasks: updateImagePreparationTasks(project.generationTasks, tasks,
          (task) => ({ ...task, preparationStage: 'frame-plan' })),
      })));
      announce(`AI 正在按原剧情和 H3 规划 ${requested.count} 张静帧；参考图不参与文字规划，稍后直接用于图生图。`);
      frames = await (ctx.planFrames || requestStoryboardImageFramePlan)({
        storyboard: board, count: requested.count, isCurrent: sourceIsCurrent,
        onRepair: () => { if (sourceIsCurrent()) announce(`AI 正在修复 ${requested.count} 张静帧的返回结构，尚未提交生图。`); },
        request: (system, user) => {
          assertSourceCurrent();
          return (ctx.requestText || requestTextModel)(withTextApiUsageContext(textApi, {}, 'image-frame-plan'), system, user, undefined, { disableThinking: true });
        },
      });
      assertSourceCurrent();
    }
    failureDetail = { stage: 'image-preparation', context: imageErrorContext };
    const requests = requested.count === undefined ? initialRequests : buildDirectStoryboardImageBatchRequests(board, {
      mode: requested.mode, shotIds: requested.shotIds, referenceAssetIds: settings.referenceAssetIds, frames,
    }, projectContext, size);
    if (requests.length !== tasks.length) throw new Error(`分镜图片规划返回 ${requests.length} 张，与已登记的 ${tasks.length} 个任务不一致。`);
    failureDetail = { stage: 'image-preparation', context: imageErrorContext };
    for (const request of requests) assertDirectStoryboardImageApiSupport(api, request.referenceAssetIds.length);
    assertSourceCurrent();
    const preparedTasks: ImageGenerationTask[] = requests.map((request, index) => ({
      ...tasks[index], name: request.name, imageVariant: request.imageVariant,
      imageFrameBatchId: request.purpose === 'storyboard-shot' ? batchId : undefined,
      imageFrameIndex: request.imageFrameIndex, imageFrameCount: request.imageFrameCount,
      imageFrameDescription: request.imageFrameDescription, imageFrameTimeSec: request.imageFrameTimeSec,
      currentFrameSpatialSource: currentStoryboardFrameSpatialSource(request),
      imageGenerationMode: 'image-to-image',
      prompt: directPromptConversion && request.directPromptSource !== 'current-image-prompt' ? '' : request.directPrompt,
      imagePromptFormat: selectedPromptFormat,
      conversionSource: request.conversionSource, width: request.width, height: request.height, sizeOverride: request.sizeOverride, resolutionPlan: request.resolutionPlan,
      imageApiSnapshot: apiSnapshot, sourceStoryboardId: board.id, sourceShotId: request.shotId,
      sourceFingerprint: directStoryboardImageSourceFingerprint(board, request, projectContext),
      referenceAssetIds: [...request.referenceAssetIds], primaryReferenceAssetIds: [...request.referenceAssetIds],
      referenceAssetSnapshots: request.referenceAssetIds.map((id) => snapshots.get(id)!),
      preparationStage: undefined,
    }));
    ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => ({
      ...project, generationTasks: updateImagePreparationTasks(project.generationTasks, tasks,
        (task, index) => isGenerationTaskRevoked(projectId, task) ? task : { ...task, ...preparedTasks[index] }),
    })));
    tasks = preparedTasks;
    failureDetail = { stage: 'image-generation', context: imageErrorContext };
    const results = await runStoryboardImageBatch(requests, (originalRequest, index, firstResult?: ReferenceAsset) => runImageTask(projectId, tasks[index], async (signal) => {
      const request = withStoryboardFirstFrameContinuity(originalRequest, firstResult);
      const continuityAssetId = firstResult && request.continuityAssetId === firstResult.id
        ? firstResult.id : undefined;
      if (continuityAssetId && !projectContext.assets.some((asset) => asset.id === continuityAssetId)) {
        // The queue hands over this batch's saved result. Keep it in the captured
        // asset pool rather than consulting later live project selections.
        projectContext.assets.push(firstResult!);
      }
      let task = tasks[index];
      const assertActive = () => {
        if (!ctx.lifecycle.canSubmit(lease) || !imageBatchTaskIsActive(ctx.getState(), projectId, task)) throw new GenerationTaskCancelledError();
      };
      // After submission, preserve paid results across ordinary undo/source edits.
      // Only an explicit stop or a different task instance can discard this result.
      const resultWasStopped = (project: AppState['project'] | undefined) => {
        const current = project?.generationTasks.find((item) => item.id === task.id);
        return signal.aborted || isGenerationTaskRevoked(projectId, task)
          || Boolean(current && (current.kind !== 'image' || current.createdAt !== task.createdAt || current.status === 'cancelled'));
      };
      const assertResultNotStopped = () => {
        if (resultWasStopped(ownerProject(ctx.getState()))) throw new GenerationTaskCancelledError();
      };
      let taskFailureStage: DirectStoryboardImageErrorDetail['stage'] = 'image-reference-load';
      try {
        assertActive();
        assertDirectStoryboardImageApiSupport(api, request.referenceAssetIds.length);
        if (continuityAssetId && firstResult?.managed && !snapshots.has(firstResult.id)) {
          snapshots.set(firstResult.id, createImageReferenceAssetSnapshot(firstResult));
        }
        task = { ...task, status: 'running', error: undefined,
          conversionSource: request.conversionSource, referenceAssetIds: [...request.referenceAssetIds],
          referenceAssetSnapshots: request.referenceAssetIds.flatMap((id) => snapshots.has(id) ? [snapshots.get(id)!] : []),
          currentFrameSpatialSource: currentStoryboardFrameSpatialSource(request), continuityAssetId,
        };
        tasks[index] = task;
        ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => ({
          ...project, generationTasks: patchImageGenerationTask(project.generationTasks, task.id, {
            status: 'running', error: undefined, conversionSource: task.conversionSource,
            referenceAssetIds: task.referenceAssetIds, referenceAssetSnapshots: task.referenceAssetSnapshots,
            currentFrameSpatialSource: task.currentFrameSpatialSource, continuityAssetId,
          }),
        })));
        const inputSnapshots: ImageReferenceAssetSnapshot[] = [];
        for (const id of request.referenceAssetIds) inputSnapshots.push(await freezeReference(id, assertActive));
        if (inputSnapshots.length !== task.referenceAssetSnapshots?.length) {
          task = { ...task, referenceAssetSnapshots: inputSnapshots }; tasks[index] = task;
          ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => ({
            ...project, generationTasks: patchImageGenerationTask(project.generationTasks, task.id, { referenceAssetSnapshots: inputSnapshots }),
          })));
        }
        const referenceImageCache = new Map<string, Promise<string>>();
        await resolveDirectStoryboardReferenceImages(task.referenceAssetIds!, imageReferenceSnapshotAssets(task.referenceAssetSnapshots), ctx.loader, referenceImageCache);
        assertActive();
        let finalPrompt = task.prompt;
        if (directPromptConversion && request.directPromptSource !== 'current-image-prompt') {
          taskFailureStage = 'image-prompt-convert';
          ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => ({
            ...project, generationTasks: updateImagePreparationTasks(project.generationTasks, [task],
              (current) => ({ ...current, preparationStage: 'prompt-convert' })),
          })));
          const converted = await (ctx.convertPrompt || requestImagePromptConverter)(
            textApi, 'storyboard', request.conversionSource, imagePromptTrace!.imagePromptFormat!,
            imagePromptConverterRules, task.conversionIdentityContext, undefined, signal,
          );
          assertActive();
          finalPrompt = assertValidFinalImagePrompt(converted, selectedPromptFormat!, request.conversionSource);
        }
        taskFailureStage = 'image-reference-load';
        const referenceAssetIds = supplementStoryboardImageCharacterReferences(finalPrompt, request.referenceAssetIds, projectContext);
        assertDirectStoryboardImageApiSupport(api, referenceAssetIds.length);
        const referenceAssetSnapshots: ImageReferenceAssetSnapshot[] = [];
        for (const id of referenceAssetIds) referenceAssetSnapshots.push(await freezeReference(id, assertActive));
        assertActive();
        const orderedAssets = referenceAssetIds.map((id) => projectContext.assets.find((asset) => asset.id === id)!);
        const addedReferenceCount = referenceAssetIds.length - request.referenceAssetIds.length;
        task = {
          ...task,
          prompt: projectContext.includeReferenceMetadata
            ? buildStoryboardImagePromptWithReferences(finalPrompt, orderedAssets, {
              ...projectContext, currentFrameSpatialSource: task.currentFrameSpatialSource, continuityAssetId,
              seedream: imagePromptTrace?.imagePromptRuleSetId === 'image-rule-seedream',
            }) : finalPrompt,
          referenceAssetIds, referenceAssetSnapshots,
          preparationStage: undefined,
          bindingWarning: [
            addedReferenceCount ? `已按本张人物补充 ${addedReferenceCount} 张角色参考图，共 ${referenceAssetIds.length} 张；公共参考图顺序保持不变。` : '',
            continuityAssetId ? '已附本批成功首图，仅作外观、环境与光线连续参考；角色身份仍以角色图为准。' : '',
          ].filter(Boolean).join('；') || undefined,
        };
        tasks[index] = task;
        ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => ({
          ...project, generationTasks: updateImagePreparationTasks(project.generationTasks, [task],
            (current) => ({ ...current, ...task })),
        })));
        const referenceImages = await resolveDirectStoryboardReferenceImages(referenceAssetIds, imageReferenceSnapshotAssets(referenceAssetSnapshots), ctx.loader, referenceImageCache);
        assertActive();
        taskFailureStage = 'image-generation';
        const generated = await (ctx.generateImage || requestImageModel)(api, {
          prompt: task.prompt, negativePrompt: task.negativePrompt, width: task.width, height: task.height, sizeOverride: task.sizeOverride, resolutionPlan: task.resolutionPlan,
          referenceImages, primaryReferenceImageCount: referenceImages.length, preserveReferenceImageOrder: true,
          signal,
        }, assertActive);
        assertResultNotStopped();
        taskFailureStage = 'image-result-save';
        const actual = readGeneratedImageDimensions(generated.dataUrl || '');
        const managed = generated.dataUrl && ctx.storeImage
          ? await ctx.storeImage({ dataUrl: generated.dataUrl, fileName: `${safeFileName(task.name)}.png` }) : undefined;
        assertResultNotStopped();
        const dataUrl = managed ? undefined : generated.dataUrl;
        const url = managed?.url || generated.url;
        if (!dataUrl && !url) throw new Error('图像接口没有返回可保存的图片。');
        const timestamp = Date.now();
        const asset: ReferenceAsset = withDirectImageRegenerationSnapshot({
          id: createId('asset'), name: task.name, type: request.assetType, role: request.assetRole, referenceRole: request.referenceRole,
          mediaType: 'image', source: 'generated', managed: Boolean(managed?.managed), missing: false,
          dataUrl, url, relativePath: managed?.relativePath, checksum: managed?.checksum, sizeBytes: managed?.sizeBytes,
          fileName: managed?.fileName, mimeType: generated.dataUrl?.match(/^data:([^;,]+)[;,]/iu)?.[1],
          sourceStoryboardId: board.id, sourceShotId: request.shotId, imageVariant: task.imageVariant,
          imageFrameBatchId: task.imageFrameBatchId, imageFrameIndex: task.imageFrameIndex,
          imageFrameCount: task.imageFrameCount, imageFrameDescription: task.imageFrameDescription, imageFrameTimeSec: task.imageFrameTimeSec,
          currentFrameSpatialSource: task.currentFrameSpatialSource, continuityAssetId: task.continuityAssetId,
          prompt: task.prompt, negativePrompt: task.negativePrompt, imageBackend: task.backend, imagePromptRuleSetId: task.imagePromptRuleSetId,
          imagePromptRuleSetName: task.imagePromptRuleSetName,
          imagePromptRuleSetVersion: task.imagePromptRuleSetVersion, imagePromptPresetId: task.imagePromptPresetId,
          imagePromptPresetName: task.imagePromptPresetName,
          imagePromptPresetVersion: task.imagePromptPresetVersion, imagePromptFormat: task.imagePromptFormat || 'natural-language',
          width: actual?.width, height: actual?.height,
          imageRequestSize: { width: task.width, height: task.height, sizeOverride: task.sizeOverride, resolutionPlan: task.resolutionPlan },
          tags: ['剧情分镜', `第${request.shotIndex}镜`, '图生图', ...(request.purpose === 'first-frame' ? ['首帧'] : request.purpose === 'last-frame' ? ['尾帧'] : [])], createdAt: timestamp, updatedAt: timestamp,
        }, task);
        ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => {
          if (resultWasStopped(project)) return project;
          return { ...project, assets: [asset, ...project.assets],
            // Association lives on the output asset/task. Never change shot refs,
            // confirmed H3 fingerprints, first/last-frame or video slot bindings.
            generationTasks: settleImageGenerationTask(project.generationTasks, task, {
              status: 'succeeded', resultAssetId: asset.id, resultUrl: url, error: undefined,
              bindingWarning: [task.bindingWarning, imageReturnedSizeWarning(task, actual)].filter(Boolean).join('；') || undefined,
            }, timestamp, projectId),
          };
        }));
        return asset;
      } catch (error) {
        if (isGenerationTaskCancelledError(error) || isGenerationTaskRevoked(projectId, task)) {
          ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => ({
            ...project, generationTasks: failImagePreparationTasks(project.generationTasks, [task],
              error instanceof Error ? error.message : '任务已取消，未继续调用生成接口。', true),
          })));
          throw new GenerationTaskCancelledError();
        }
        const diagnostic = taskFailureStage === 'image-prompt-convert'
          ? getSafeErrorDiagnostics(error, {
              sensitiveTexts: [conversionIdentityContext, imagePromptConverterRules, request.conversionSource],
              knownSecrets: [textApi.apiKey, api.apiKey],
            }) : undefined;
        const detail = diagnostic?.message || (error instanceof Error ? error.message : String(error));
        const message = `第 ${request.shotIndex} 镜${taskFailureStage === 'image-prompt-convert' ? '生图提示词转换未完成，尚未提交生图' : '图生图失败'}：${detail}`;
        ctx.reportError?.(diagnostic || error, { stage: taskFailureStage,
          context: taskFailureStage === 'image-prompt-convert' ? textErrorContext : imageErrorContext });
        if (taskFailureStage === 'image-prompt-convert') announce(message, 'error');
        ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => ({
          ...project, generationTasks: failImagePreparationTasks(project.generationTasks, [task], message),
        })));
        throw new Error(message);
      }
    }), (_request, index) => ctx.lifecycle.canSubmit(lease) && imageBatchTaskIsActive(ctx.getState(), projectId, tasks[index], true));
    const cancelled = results.flatMap((result, index) => result.status === 'cancelled' ? [{ task: tasks[index], result }] : []);
    if (cancelled.length) ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => ({
      ...project, generationTasks: cancelled.reduce((current, entry) => failImagePreparationTasks(current, [entry.task],
        entry.result.error || '任务已取消或已失效，未继续调用生成接口。', true), project.generationTasks),
    })));
    const count = (status: 'succeeded' | 'failed' | 'cancelled') => results.filter((item) => item.status === status).length;
    announce(`分镜图生图完成：成功 ${count('succeeded')}，失败 ${count('failed')}，取消 ${count('cancelled')}。${count('failed') ? '具体原因已记录在生成任务中。' : ''}`, count('failed') ? 'error' : 'normal');
  } catch (error) {
    const cancelled = isGenerationTaskCancelledError(error) || error instanceof Error && error.name === 'AbortError';
    const message = error instanceof Error ? error.message : String(error);
    const prefix = !cancelled && failureDetail.stage === 'image-frame-plan'
      ? '分镜静帧规划未完成，尚未提交生图：'
      : !cancelled && failureDetail.stage === 'image-prompt-convert'
        ? '生图提示词转换未完成，尚未提交生图：' : '';
    announce(`${prefix}${message}`, cancelled ? 'normal' : 'error');
    if (tasks.length) ctx.updateBackground((state) => applyOwnedProjectUpdate(state, projectId, (project) => ({
      ...project, generationTasks: failImagePreparationTasks(project.generationTasks, tasks, `${prefix}${message}`, cancelled),
    })));
    if (!cancelled) ctx.reportError?.(error, failureDetail);
  } finally {
    ctx.lifecycle.finish(lease);
  }
};
