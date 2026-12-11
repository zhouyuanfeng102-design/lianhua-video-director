import type { AppSettings, Project, ReferenceAsset, ReferenceRole, Storyboard, StoryboardImageFrameMetadata, VideoGenerationTask } from './types';
import type { VideoGenerationDraft, VideoGenerationRuntime, VideoImageReference, VideoPromptFormat } from './videoGenerationTypes';
import { sourceContentHash } from './sourceIntegrity';
import { hasCurrentSeedancePrompt } from './seedanceSource';
import { hasCurrentModelPrompt } from './modelPromptOutput';
import { addVideoReference, moveVideoReference, removeVideoReference, videoReferenceSelection, videoReferenceSlotIndex } from './videoReferenceSlots';
import { hasCurrentOfficialH3EnglishPrompt, hasCurrentOfficialH3Prompt, isOfficialH3TargetId, officialH3MissingReferenceNotice } from './officialPrompt';
import { officialH3ContextForStoryboard } from './officialH3Context';
import { videoH3BindingForPrompt } from './videoH3ReferenceBinding';
import { chapterBoards, chapterIdForPlan, chapterIdForStoryboard } from './chapters';
import { addDefaultVideoCharacterReferences } from './videoDefaultCharacterReferences';
import { buildVideoSceneReferenceGroups } from './videoSceneReferenceCandidates';
import { addDefaultVideoSceneReferences } from './videoSceneReferenceSelection';
import { videoConfiguredApiState } from './videoGenerationSource';
import { resolveComfyVideoWorkflow } from './videoWorkflowSelection';
import { assetReferenceLocationOwners } from './assetCharacterBinding';
import { hasUsableStoryboardReferencePixels } from './storyboardImages';
import type { AutomaticVideoTailConfiguration } from './videoTailReference';
import {
  canUseNsfwPrivateProfileAssetForStoryboardShot,
  isNsfwPrivateProfileAsset,
} from './nsfwPrivateAssets';

export interface VideoDirectorLaunchRequest {
  id: string;
  /** Sidebar navigation may prefill only an untouched single-video editor. */
  onlyIfEmpty?: boolean;
  chapterId?: string;
  storyboardId?: string;
  language?: 'zh' | 'en';
  promptFormat?: VideoPromptFormat;
  assetIds?: string[];
  /** Workbench frame roles apply to this launch only, never mutate the image asset. */
  referenceRoleOverrides?: Record<string, ReferenceRole>;
  taskId?: string;
  /** Failed members of one prior batch to review in the long-story batch UI.
   * This is only a navigation/prefill request; it must never submit by itself. */
  batchTaskIds?: string[];
}

/** Only the editable video form is stored here. Runtime, connections and task
 * snapshots stay in the project controller and never follow the chapter UI. */
export interface VideoDirectorChapterDraft {
  draft: VideoGenerationDraft;
  parameterText: string;
  parameterDrafts: Array<[string, string]>;
  generationMode: 'single' | 'batch';
  batch?: VideoDirectorBatchDraft;
}

export interface VideoDirectorBatchDraft {
  planId: string;
  backend: VideoGenerationDraft['backend'];
  workflowId: string;
  apiProfileId: string;
  runningHubWorkflowId?: string;
  runningHubWebAppId?: string;
  parameterText: string;
  parameterDrafts: Array<[string, string]>;
  selectedKeys: string[];
  languages: Record<string, 'zh' | 'en'>;
  promptFormat?: VideoPromptFormat;
  promptFormats?: Record<string, VideoPromptFormat>;
  referenceOverrides: Record<string, VideoImageReference[]>;
  audioOverrides?: Record<string, import('./videoAudioTypes').VideoAudioSelectionOverride>;
  videoOverrides?: Record<string, import('./videoMotionTypes').VideoMotionReference[]>;
  /** Explicit request-only H3 reference updates, keyed by language choice. */
  h3ReferenceUpdates?: Record<string, VideoGenerationDraft>;
  referenceRoleOverrides: Record<string, ReferenceRole[]>;
  automaticTails: Record<string, AutomaticVideoTailConfiguration>;
  tailCharacterModes: Record<string, {
    kind: 'automatic' | 'static'; connectionScope: string; sequenceFingerprint: string;
    tailAssetId?: string; tailRole?: ReferenceRole; tailFingerprint?: string; sourceFingerprint?: string;
    editedReferences?: true;
    sceneReferenceDefaults?: true;
  }>;
  previewSegmentId: string;
  previewPane: 'prompt' | 'references';
  settingsCollapsed: boolean;
  query: string;
}

export const videoDirectorChapterKey = (projectId: string, chapterId?: string): string => JSON.stringify([projectId, chapterId || '']);

export const readVideoDirectorChapterDraft = (value: unknown): VideoDirectorChapterDraft | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  const entry = value as Partial<VideoDirectorChapterDraft>;
  const draft = entry.draft;
  if (!draft || typeof draft.name !== 'string' || typeof draft.prompt !== 'string'
    || !['api', 'comfyui'].includes(draft.backend) || !Array.isArray(draft.references)
    || !draft.parameters || typeof draft.parameters !== 'object') return undefined;
  const parameterDrafts = Array.isArray(entry.parameterDrafts)
    ? entry.parameterDrafts.filter((item): item is [string, string] => Array.isArray(item) && item.length === 2 && item.every((part) => typeof part === 'string')) : [];
  const batch = entry.batch;
  const validBatch = batch && typeof batch.planId === 'string' && ['api', 'comfyui'].includes(batch.backend)
    && typeof batch.parameterText === 'string' && Array.isArray(batch.selectedKeys)
    && Array.isArray(batch.parameterDrafts) && batch.languages && batch.referenceOverrides
    && batch.referenceRoleOverrides && batch.automaticTails && batch.tailCharacterModes;
  return { draft: structuredClone(draft), parameterText: typeof entry.parameterText === 'string' ? entry.parameterText : JSON.stringify(draft.parameters, null, 2),
    parameterDrafts, generationMode: entry.generationMode === 'batch' ? 'batch' : 'single',
    batch: validBatch ? structuredClone(batch) : undefined };
};

/** Navigation only: never rewrite historical task snapshots to add a chapter. */
export const chapterIdForVideoLaunch = (project: Project, request: Omit<VideoDirectorLaunchRequest, 'id'>): string | undefined => {
  if (request.storyboardId) return chapterIdForStoryboard(project, request.storyboardId);
  const taskId = request.taskId || request.batchTaskIds?.[0];
  const task = taskId && project.generationTasks.find((entry) => entry.id === taskId && (entry.kind === 'video' || !entry.kind));
  const source = task && (task.kind === 'video' || !task.kind) ? task.videoJob?.snapshot.draft.source : undefined;
  if (source?.storyboardId) return chapterIdForStoryboard(project, source.storyboardId);
  if (source?.sequencePlanId) return chapterIdForPlan(project, source.sequencePlanId);
  return source?.chapterId || request.chapterId;
};

export interface VideoPromptChoice {
  id: string;
  storyboardId: string;
  label: string;
  language: 'zh' | 'en';
  prompt: string;
  durationSec: number;
  updatedAt: number;
  segmentIndex?: number;
  version: string;
  chapterId?: string;
  promptFormat?: VideoPromptFormat;
  sourceFingerprint?: string;
}

export const videoPromptFormatLabel = (format?: VideoPromptFormat): string => format === 'seedance' ? 'Seedance'
  : format === 'h3' ? 'MiniMax H3' : format === 'wan3' ? 'Wan 3.0'
    : format === 'happywan' ? 'HappyWan' : format === 'ordinary' ? '普通稿' : '历史稿';

/** New selections use H3 regardless of the model recorded on older boards. */
export const defaultVideoPromptFormat = (_project: Project, _storyboardId?: string): VideoPromptFormat => 'h3';

export const hasPreparedVideoBatchDraft = (draft?: VideoDirectorBatchDraft): boolean => Boolean(draft && (
  draft.selectedKeys.length || draft.parameterText.trim() && draft.parameterText.trim() !== '{}'
  || [draft.languages, draft.promptFormats, draft.referenceOverrides, draft.referenceRoleOverrides,
    draft.audioOverrides, draft.videoOverrides, draft.automaticTails, draft.tailCharacterModes].some((entries) => entries && Object.keys(entries).length)
));

/** Preserve prepared selections and retry provenance; empty saved defaults can
 * adopt H3 without replacing a chosen prompt, pictures, or tail dependencies. */
export const initialVideoBatchPromptFormat = (draft?: VideoDirectorBatchDraft, retryFormat?: VideoPromptFormat): VideoPromptFormat => (
  retryFormat || (hasPreparedVideoBatchDraft(draft) ? draft?.promptFormat : undefined) || 'h3'
);

const isVideoDirectorVisualAsset = (asset: ReferenceAsset): boolean => (
  asset.mediaType !== 'video' && asset.mediaType !== 'audio'
  && asset.type !== 'video' && asset.type !== 'audio'
  && !asset.mimeType?.startsWith('video/') && !asset.mimeType?.startsWith('audio/')
);

/** Manual video references should match the image asset library surface. */
export const isVideoDirectorImage = (asset: ReferenceAsset): boolean => isVideoDirectorVisualAsset(asset);

export const videoImageRole = (asset: ReferenceAsset): ReferenceRole => {
  if (isNsfwPrivateProfileAsset(asset)) return 'private-part';
  if (asset.referenceEntityBinding) return asset.referenceEntityBinding.kind === 'location' ? 'scene' : asset.referenceEntityBinding.kind;
  if (asset.referenceEntityBinding === undefined && typeof asset.characterReferenceId === 'string' && asset.characterReferenceId.trim()) return 'character';
  if (asset.referenceRole && !['unknown', 'audio', 'dialogue'].includes(asset.referenceRole)) return asset.referenceRole;
  if (asset.role === 'grid') return 'composition';
  if (asset.role !== 'audio') return asset.role;
  return 'general';
};

export const videoPromptChoices = (project: Project, chapterId?: string, promptFormat?: VideoPromptFormat, storyboardIds?: ReadonlySet<string>): VideoPromptChoice[] => (
  [...(chapterId ? chapterBoards(project, chapterId) : project.storyboards)]
  .filter((board) => (!storyboardIds || storyboardIds.has(board.id)) && !board.sourceStale && !project.sequencePlans.find((plan) => plan.id === board.sequencePlanId)?.sourceStale)
  .sort((left, right) => right.updatedAt - left.updatedAt).flatMap((board) => {
    const label = board.sourceStoryTitle || project.scenes.find((scene) => scene.id === board.sceneId)?.title || '未命名剧情';
    const revision = board.revisions?.find((item) => item.id === board.activeRevisionId);
    const h3 = promptFormat === 'h3' || !promptFormat && isOfficialH3TargetId(board.targetModelId);
    const seedance = promptFormat === 'seedance';
    const modelFormat = promptFormat === 'wan3' || promptFormat === 'happywan' ? promptFormat : undefined;
    const modelOutput = modelFormat ? board.modelPromptOutputs?.[modelFormat] : undefined;
    const modelOutputFresh = Boolean(modelOutput && modelFormat && hasCurrentModelPrompt(project, board, modelFormat));
    const modelOutputEnglishFresh = Boolean(modelOutput && modelFormat
      && hasCurrentModelPrompt(project, board, modelFormat, 'en'));
    const context = officialH3ContextForStoryboard(project, board);
    const currentH3 = h3 && hasCurrentOfficialH3Prompt(board, context);
    // An H3 board is only selectable when its saved official delivery is
    // current.  Falling back to finalPrompt here silently sends the ordinary
    // six-field/canonical source text through an H3 workflow, where it is not
    // a valid H3 artifact.  Manual text entry and historical task snapshots
    // do not use this picker and remain untouched.
    const zh = promptFormat === 'wan3' || promptFormat === 'happywan' ? modelOutputFresh ? modelOutput?.promptZh : undefined
      : seedance ? hasCurrentSeedancePrompt(project, board) ? board.seedance25Output?.promptZh : undefined
      : h3 ? currentH3 ? board.officialPromptZh : undefined
        : promptFormat === 'ordinary' ? board.finalPrompt : board.officialPromptZh || board.finalPrompt;
    const matchesSource = (source: string | undefined, candidate: string | undefined, fingerprint?: string): candidate is string => Boolean(
      source?.trim() && candidate?.trim() && (!fingerprint || fingerprint === source),
    );
    const en = promptFormat === 'wan3' || promptFormat === 'happywan' ? modelOutputEnglishFresh && modelOutput?.promptEn ? modelOutput.promptEn : undefined
      : seedance ? hasCurrentSeedancePrompt(project, board, 'en') ? board.seedance25Output?.promptEn : undefined
      : h3 ? hasCurrentOfficialH3EnglishPrompt(board, context) ? board.officialPromptEn : undefined
      : promptFormat === 'ordinary' ? matchesSource(board.finalPrompt, board.englishPrompt, board.englishPromptSource) ? board.englishPrompt : undefined
      : matchesSource(board.officialPromptZh, board.officialPromptEn, board.officialPromptEnSource) ? board.officialPromptEn
        : matchesSource(board.finalPrompt, board.englishPrompt, board.englishPromptSource) && matchesSource(zh, board.englishPrompt) ? board.englishPrompt : undefined;
    const version = `${revision?.label || (revision?.revision ? `版本 ${revision.revision}` : '当前版本')}${h3 && !currentH3 ? ' · 结构化原稿（H3 交付稿需更新）' : ''}`
      + ((promptFormat === 'wan3' || promptFormat === 'happywan') && modelOutput && !modelOutputFresh ? ' · 已过期' : '');
    return ([['zh', zh], ['en', en]] as const).filter(([, prompt]) => Boolean(prompt?.trim())).map(([language, prompt]) => ({
      id: promptFormat ? `${board.id}:${promptFormat}:${language}` : `${board.id}:${language}`,
      storyboardId: board.id,
      label,
      language,
      prompt: prompt!,
      durationSec: board.durationSec,
      updatedAt: board.updatedAt,
      segmentIndex: board.segmentIndex,
      version,
      chapterId: chapterIdForStoryboard(project, board),
      ...(promptFormat ? { promptFormat, sourceFingerprint: seedance ? board.seedance25Output?.sourceFingerprint
        : promptFormat === 'wan3' || promptFormat === 'happywan' ? modelOutput?.sourceFingerprint : sourceContentHash(prompt!) } : {}),
    }));
  })
);

export interface VideoPromptReferencePreview extends VideoPromptChoice {
  referenceNotice: string;
}

/** Separate from selectable choices so a preserved original never becomes a
 * batch candidate or paid request merely because it can still be read. */
export const videoPromptReferencePreviews = (project: Project, chapterId?: string, promptFormat?: VideoPromptFormat): VideoPromptReferencePreview[] => (
  (promptFormat && promptFormat !== 'h3' ? [] : chapterId ? chapterBoards(project, chapterId) : project.storyboards).flatMap((board) => {
    if (board.sourceStale || project.sequencePlans.find((plan) => plan.id === board.sequencePlanId)?.sourceStale) return [];
    const referenceNotice = officialH3MissingReferenceNotice(board, officialH3ContextForStoryboard(project, board));
    if (!referenceNotice) return [];
    const label = board.sourceStoryTitle || project.scenes.find((scene) => scene.id === board.sceneId)?.title || '未命名剧情';
    const prompts = [['zh', board.officialPromptZh], ['en', hasCurrentOfficialH3EnglishPrompt(board) ? board.officialPromptEn : undefined]] as const;
    return prompts.flatMap(([language, prompt]) => prompt?.trim() ? [{
      id: promptFormat ? `${board.id}:${promptFormat}:${language}` : `${board.id}:${language}`, storyboardId: board.id, label, language, prompt,
      durationSec: board.durationSec, updatedAt: board.updatedAt, segmentIndex: board.segmentIndex,
      version: '已保存原稿 · 参考图待更新', chapterId: chapterIdForStoryboard(project, board), referenceNotice,
      ...(promptFormat ? { promptFormat } : {}),
    }] : []);
  })
);

export const emptyVideoDraft = (settings: AppSettings): VideoGenerationDraft => ({
  name: '', prompt: '', backend: settings.videoBackend || 'api', references: [], parameters: {},
  ...(settings.videoSource === 'runninghub' ? { backend: 'api' as const, runningHubWorkflowId: settings.runningHubVideo?.activeWorkflowId || '__runninghub_unselected__' } : {}),
  ...(settings.videoSource === 'runninghub-web' ? { backend: 'api' as const, runningHubWebAppId: settings.runningHubWeb?.activeAppId || '__runninghub_web_unselected__' } : {}),
  apiProfileId: settings.activeVideoApiProfileId || undefined,
  workflowId: settings.comfyuiVideo?.activeWorkflowId || undefined,
});

export const addVideoDraftAssets = (
  draft: VideoGenerationDraft, assetIds: string[], assets: ReferenceAsset[],
): VideoGenerationDraft => {
  let selection = videoReferenceSelection(draft.references, draft.referenceSlotRoles);
  for (const assetId of assetIds) {
    if (selection.references.some((reference) => reference.assetId === assetId)) continue;
    const asset = assets.find((candidate) => candidate.id === assetId);
    if (asset && isVideoDirectorImage(asset)) {
      const role = videoImageRole(asset);
      if (role === 'first-frame' || role === 'last-frame') {
        for (const previous of selection.references.filter((reference) => reference.role === role)) {
          selection = removeVideoReference(selection, previous.assetId);
        }
      }
      selection = addVideoReference(selection, { assetId, role });
    }
  }
  return { ...draft, ...selection,
    ...(JSON.stringify(selection.references) !== JSON.stringify(draft.references) ? { reuseTaskId: undefined } : {}) };
};

export const applyVideoReferenceRoleOverrides = (
  draft: VideoGenerationDraft, overrides: Record<string, ReferenceRole> | undefined,
): VideoGenerationDraft => {
  if (!overrides || !Object.keys(overrides).length) return draft;
  const boundaryRoles = new Set(Object.values(overrides).filter((role) => role === 'first-frame' || role === 'last-frame'));
  let selection = videoReferenceSelection(draft.references, draft.referenceSlotRoles);
    // A new start-frame replaces only a former start-frame slot, not character
    // or composition references. The original source board remains untouched.
  for (const reference of draft.references) {
    if (!Object.prototype.hasOwnProperty.call(overrides, reference.assetId) && boundaryRoles.has(reference.role as 'first-frame' | 'last-frame')) selection = removeVideoReference(selection, reference.assetId);
  }
  selection = videoReferenceSelection(selection.references.map((reference) => ({ ...reference, role: overrides[reference.assetId] || reference.role })), selection.referenceSlotRoles);
  return { ...draft, reuseTaskId: undefined, ...selection };
};

const addScopedVideoDraftAssets = (
  draft: VideoGenerationDraft,
  assetIds: readonly string[],
  assets: readonly ReferenceAsset[],
  scopedPrivateAssetIds: ReadonlySet<string>,
  boundaryRoles: ReadonlyMap<string, ReferenceRole> = new Map(),
): VideoGenerationDraft => {
  let selection = videoReferenceSelection(draft.references, draft.referenceSlotRoles);
  for (const assetId of assetIds) {
    if (selection.references.some((reference) => reference.assetId === assetId)) continue;
    const asset = assets.find((candidate) => candidate.id === assetId);
    if (!asset || !isVideoDirectorVisualAsset(asset)) continue;
    if (isNsfwPrivateProfileAsset(asset) && !scopedPrivateAssetIds.has(asset.id)) continue;
    const role = boundaryRoles.get(assetId) || videoImageRole(asset);
    if (['first-frame', 'last-frame'].includes(role)
      && selection.references.some((reference) => reference.role === role)) continue;
    selection = addVideoReference(selection, { assetId, role });
    selection = videoReferenceSelection(selection.references.map((reference) => reference.assetId === assetId
      ? { ...reference, role } : reference), selection.referenceSlotRoles);
  }
  return { ...draft, ...selection };
};

/** Boundary selections belong to their segment. Same-segment manual choices
 * survive language/format changes; switching segments does not carry them as
 * the next segment's opening. Physical slots remain stable for replacements. */
const prepareStoryboardFrames = (draft: VideoGenerationDraft, board: Storyboard, includeReferences: boolean, assets: readonly ReferenceAsset[]): VideoGenerationDraft => {
  const switched = Boolean(draft.source?.storyboardId && draft.source.storyboardId !== board.id);
  const automatic = draft.automaticStoryboardFrames;
  const desired = new Map<ReferenceRole, string | undefined>([
    ['first-frame', board.firstFrameAssetId], ['last-frame', board.lastFrameAssetId],
  ]);
  let selection = videoReferenceSelection(draft.references, draft.referenceSlotRoles);
  const removedSlots: Array<{ slot: number; role: ReferenceRole }> = [];
  for (const [index, reference] of draft.references.entries()) {
    if (!desired.has(reference.role)) continue;
    const copiedId = reference.role === 'first-frame' ? automatic?.firstFrameAssetId : automatic?.lastFrameAssetId;
    const staleDefault = includeReferences && automatic?.storyboardId === board.id
      && copiedId === reference.assetId && desired.get(reference.role) !== reference.assetId;
    if (!switched && !staleDefault) continue;
    removedSlots.push({ slot: videoReferenceSlotIndex(reference, index), role: reference.role });
    selection = removeVideoReference(selection, reference.assetId);
  }
  // Fill vacated frame slots before ordinary defaults, which must not inherit
  // a remembered first/last-frame use merely because that slot is empty.
  if (includeReferences) for (const { slot, role } of removedSlots) {
    const assetId = desired.get(role);
    if (!assetId || !assets.some((asset) => asset.id === assetId && isVideoDirectorVisualAsset(asset))
      || selection.references.some((reference) => reference.assetId === assetId || reference.role === role)) continue;
    const positioned = selection.references.map((reference, index) => ({ ...reference, slotIndex: videoReferenceSlotIndex(reference, index) }));
    positioned.push({ assetId, role, slotIndex: slot });
    positioned.sort((left, right) => left.slotIndex - right.slotIndex);
    selection = videoReferenceSelection(positioned.map((reference, index) => {
      if (reference.slotIndex !== index) return reference;
      const { slotIndex: _slot, ...dense } = reference;
      return dense;
    }), selection.referenceSlotRoles);
  }
  // Empty frame slots with no replacement are no longer defaults for this
  // segment. Keep all occupied roles and unrelated user slot choices.
  for (const { slot } of removedSlots) {
    if (!selection.references.some((reference, index) => videoReferenceSlotIndex(reference, index) === slot)) {
      selection.referenceSlotRoles![slot] = 'general';
    }
  }
  return { ...draft, ...selection, ...(switched ? { automaticStoryboardFrames: undefined } : {}) };
};

const hasCustomStoryboardFrameSlot = (image: StoryboardImageFrameMetadata): boolean => (
  Number.isInteger(image.imageFrameIndex) && (image.imageFrameIndex || 0) > 0
  && Number.isInteger(image.imageFrameCount) && (image.imageFrameCount || 0) >= (image.imageFrameIndex || 0)
);

/** Custom still batches are storyboard outputs, not automatic video inputs.
 * A batch id alone is not enough: ordinary per-shot runs also carry one.
 * Keep legacy/ordinary references when their custom-output provenance is unknown. */
const automaticCustomStoryboardImageIds = (board: Storyboard, project: Project): Set<string> => {
  const assetsById = new Map(project.assets.map((asset) => [asset.id, asset]));
  const ids = new Set(project.assets.filter((asset) => (
    asset.source === 'generated' && asset.sourceStoryboardId === board.id
    && asset.imageVariant === 'storyboard-frame' && hasCustomStoryboardFrameSlot(asset)
  )).map((asset) => asset.id));
  // Some historical/imported assets lack frame metadata; a successful task can
  // prove their exact origin. Never override conflicting asset provenance.
  for (const task of project.generationTasks || []) {
    if (task.kind !== 'image' || task.status !== 'succeeded' || task.assetKind !== 'storyboard'
      || task.imageVariant !== 'storyboard-frame' || task.sourceStoryboardId !== board.id
      || !task.resultAssetId || !hasCustomStoryboardFrameSlot(task)) continue;
    const asset = assetsById.get(task.resultAssetId);
    if (!asset || (asset.source && asset.source !== 'generated')
      || (asset.sourceStoryboardId && asset.sourceStoryboardId !== board.id)
      || (asset.imageVariant && asset.imageVariant !== 'storyboard-frame')
      || asset.sourceEntityId || asset.sourceEntityKind) continue;
    ids.add(asset.id);
  }
  return ids;
};

/** Current scene bindings can point to a parsed scene or directly to a saved
 * location. Semantic segments keep the latter in sceneStaging; their virtual
 * source scene need not carry locationIds. Use those IDs, never prose guesses. */
const defaultStoryboardLocationReferenceIds = (board: Storyboard, project: Project, selectedIds: readonly string[]): string[] => {
  const sceneIds = new Set([board.sceneId, ...(board.sourceSceneIds || []),
    ...(board.sceneStaging || []).map((entry) => entry.sceneId)]);
  const scenes = new Map([...(board.sourceSceneSnapshots || []), ...project.scenes].map((scene) => [scene.id, scene]));
  const locationIds = new Set([...sceneIds, ...[...sceneIds].flatMap((id) => {
    const scene = scenes.get(id);
    return scene ? [...(scene.locationIds || []), ...(scene.locationId ? [scene.locationId] : [])] : [];
  })]);
  const assetsById = new Map(project.assets.map((asset) => [asset.id, asset]));
  const covered = new Set(selectedIds.flatMap((id) => {
    const asset = assetsById.get(id);
    return asset ? assetReferenceLocationOwners(project, asset).map((location) => location.id) : [];
  }));
  return project.locations.filter((location) => locationIds.has(location.id) && !covered.has(location.id)).flatMap((location) => {
    const candidates = [...new Set([...location.assetIds,
      ...project.assets.filter((asset) => asset.referenceEntityBinding?.kind === 'location'
        && asset.referenceEntityBinding.entityId === location.id)
        .sort((left, right) => right.updatedAt - left.updatedAt).map((asset) => asset.id)])];
    const asset = candidates.map((id) => assetsById.get(id)).find((entry) => entry
      && hasUsableStoryboardReferencePixels(entry) && !isNsfwPrivateProfileAsset(entry)
      && !['first-frame', 'last-frame'].includes(entry.type)
      && !['first-frame', 'last-frame', 'storyboard-frame', 'snapshot', 'grid'].includes(entry.imageVariant || '')
      && assetReferenceLocationOwners(project, entry).some((owner) => owner.id === location.id));
    return asset ? [asset.id] : [];
  });
};

/** Copies one saved segment, never rewrites its text or mutates the storyboard. */
export const applyVideoPromptChoice = (
  draft: VideoGenerationDraft, choice: VideoPromptChoice, project: Project, includeReferences: boolean,
  settings?: AppSettings,
): VideoGenerationDraft => {
  const board = project.storyboards.find((item) => item.id === choice.storyboardId);
  if (!board) return draft;
  const label = `${choice.label}${choice.segmentIndex ? ` · 第 ${choice.segmentIndex} 段` : ''}`;
  const preserveManualSelection = draft.manualReferenceStoryboardId === board.id;
  let incoming = draft;
  if (includeReferences && draft.source?.storyboardId !== board.id && draft.automaticSceneReferenceAssetIds?.length) {
    let selection = videoReferenceSelection(draft.references, draft.referenceSlotRoles);
    if (!draft.manualReferenceStoryboardId) for (const id of draft.automaticSceneReferenceAssetIds) {
      if (selection.references.some((reference) => reference.assetId === id && reference.role === 'scene')) {
        selection = removeVideoReference(selection, id);
      }
    }
    incoming = { ...draft, ...selection, automaticSceneReferenceAssetIds: undefined };
  }
  const next: VideoGenerationDraft = {
    ...(preserveManualSelection ? incoming : prepareStoryboardFrames(incoming, board, includeReferences, project.assets)),
    ...(draft.manualReferenceStoryboardId && !preserveManualSelection ? { manualReferenceStoryboardId: undefined } : {}),
    name: label, prompt: choice.prompt, reuseTaskId: undefined, h3ReferenceBinding: undefined, seedanceReferenceBinding: undefined,
    h3MediaMode: undefined, h3MediaModeUpdate: undefined,
    source: {
      chapterId: chapterIdForStoryboard(project, board),
      storyboardId: board.id, sequencePlanId: board.sequencePlanId, segmentId: board.segmentId,
      segmentIndex: board.segmentIndex, language: choice.language,
      ...(choice.promptFormat ? { promptFormat: choice.promptFormat,
        promptFingerprint: sourceContentHash(choice.prompt), sourceFingerprint: choice.sourceFingerprint || sourceContentHash(choice.prompt) } : {}),
      promptVersion: board.activeRevisionId || board.updatedAt, label,
    },
  };
  next.h3ReferenceBinding = videoH3BindingForPrompt(project, next);
  if (!includeReferences || preserveManualSelection) return next;
  const useSceneDefaults = settings && !draft.reuseTaskId && (choice.promptFormat === 'h3' || choice.promptFormat === 'wan3' || choice.promptFormat === 'happywan'
    || !choice.promptFormat && (Boolean(next.h3ReferenceBinding) || isOfficialH3TargetId(board.targetModelId)
      && choice.prompt === (choice.language === 'en' ? board.officialPromptEn : board.officialPromptZh)));
  const sceneGroups = useSceneDefaults ? buildVideoSceneReferenceGroups(project, board) : [];
  const sceneAssetIds = new Set(sceneGroups.flatMap((group) => group.assetIds));
  const manifest = choice.promptFormat === 'seedance' ? board.seedance25Output?.referenceManifest
    : choice.promptFormat === 'wan3' || choice.promptFormat === 'happywan'
      ? board.modelPromptOutputs?.[choice.promptFormat]?.referenceManifest : undefined;
  const manifestEntries = Array.isArray(manifest) ? manifest : [];
  const manifestReferenceIds = manifestEntries.flatMap((entry) => entry && typeof entry === 'object'
    && 'id' in entry && typeof entry.id === 'string' ? [entry.id] : []);
  const explicitReferenceIds = new Set([
    ...manifestReferenceIds,
    ...(board.globalReferenceAssetIds || []),
    ...(board.firstFrameAssetId ? [board.firstFrameAssetId] : []),
    ...(board.lastFrameAssetId ? [board.lastFrameAssetId] : []),
  ]);
  const automaticCustomImageIds = automaticCustomStoryboardImageIds(board, project);
  // The saved manifest describes authoring-time inputs. Current board bindings
  // also include frames created afterwards; copy those into this video draft
  // without changing the saved prompt or manifest. Keep manifest order first.
  const referenceIds = [
    ...manifestReferenceIds,
    ...(board.globalReferenceAssetIds || []), ...(board.promptPlan?.referenceAssetIds || []),
    ...(board.promptTrace?.referenceAssetIds || []),
    ...board.shots.flatMap((shot) => shot.referenceAssetIds || []),
    ...(board.firstFrameAssetId ? [board.firstFrameAssetId] : []),
    ...(board.lastFrameAssetId ? [board.lastFrameAssetId] : []),
  ].filter((id) => (explicitReferenceIds.has(id) || !automaticCustomImageIds.has(id))
    && (!sceneAssetIds.has(id) || id === board.firstFrameAssetId || id === board.lastFrameAssetId));
  if (choice.promptFormat === 'seedance') referenceIds.push(...defaultStoryboardLocationReferenceIds(
    board, project, [...next.references.map((reference) => reference.assetId), ...referenceIds],
  ));
  const assetsById = new Map(project.assets.map((asset) => [asset.id, asset]));
  const scopedPrivateAssetIds = new Set<string>();
  const allowPrivateForShot = (assetId: string, shot: Storyboard['shots'][number] | undefined) => {
    if (!shot) return;
    const asset = assetsById.get(assetId);
    if (!asset || !isNsfwPrivateProfileAsset(asset)) return;
    if (canUseNsfwPrivateProfileAssetForStoryboardShot(
      asset,
      board,
      shot,
      project.characters,
    )) scopedPrivateAssetIds.add(assetId);
  };
  board.shots.forEach((shot) => shot.referenceAssetIds.forEach((id) => allowPrivateForShot(id, shot)));
  allowPrivateForShot(board.firstFrameAssetId || '', board.shots[0]);
  allowPrivateForShot(board.lastFrameAssetId || '', board.shots[board.shots.length - 1]);
  const withReferences = addScopedVideoDraftAssets(
    next,
    referenceIds,
    project.assets,
    scopedPrivateAssetIds,
    new Map<string, ReferenceRole>([
      ...(board.firstFrameAssetId ? [[board.firstFrameAssetId, 'first-frame'] as const] : []),
      ...(board.lastFrameAssetId ? [[board.lastFrameAssetId, 'last-frame'] as const] : []),
    ]),
  );
  // Explicit storyboard boundary bindings are copied as-is; other references keep their own role.
  withReferences.references = withReferences.references.map((reference) => (
    reference.assetId === board.firstFrameAssetId ? { ...reference, role: 'first-frame' }
      : reference.assetId === board.lastFrameAssetId ? { ...reference, role: 'last-frame' } : reference
  ));
  // Chapter uploads can be general/composite pictures containing several
  // characters. Freeze their explicit subject mapping into this copied draft
  // so the existing H3 slot mapper sees those people without changing the
  // image's purpose, reordering pictures, or borrowing later library edits.
  withReferences.references = withReferences.references.map((reference) => {
    if (reference.characterIds !== undefined) return reference;
    const frozen = board.storyReferenceContext?.references.filter((entry) => entry.assetId === reference.assetId);
    if (!frozen?.length) return reference;
    const characterIds = [...new Set(frozen.flatMap((entry) => entry.subjectBindings.filter((binding) => (
      binding.kind === 'character' && binding.entityId
      && entry.analysis.characters.some((subject) => subject.id === binding.subjectId)
    )).map((binding) => binding.entityId!)))];
    return { ...reference, characterIds };
  });
  withReferences.referenceSlotRoles = videoReferenceSelection(
    withReferences.references,
    withReferences.referenceSlotRoles,
  ).referenceSlotRoles;
  withReferences.automaticStoryboardFrames = {
    storyboardId: board.id,
    ...(withReferences.references.some((reference) => reference.assetId === board.firstFrameAssetId && reference.role === 'first-frame')
      ? { firstFrameAssetId: board.firstFrameAssetId } : {}),
    ...(withReferences.references.some((reference) => reference.assetId === board.lastFrameAssetId && reference.role === 'last-frame')
      ? { lastFrameAssetId: board.lastFrameAssetId } : {}),
  };
  const withCharacters = addDefaultVideoCharacterReferences(project, withReferences);
  if (!sceneGroups.length || !settings) return withCharacters;
  const context = withCharacters.backend === 'comfyui'
    ? { backend: 'comfyui' as const, workflow: resolveComfyVideoWorkflow(settings.comfyuiVideo, withCharacters.workflowId) }
    : { backend: 'api' as const, api: videoConfiguredApiState(settings, withCharacters).api, parameters: withCharacters.parameters };
  const selection = addDefaultVideoSceneReferences(withCharacters, sceneGroups, context);
  if (selection === withCharacters) return withCharacters;
  const previousIds = new Set(withCharacters.references.map((reference) => reference.assetId));
  const automaticSceneReferenceAssetIds = selection.references.filter((reference) => !previousIds.has(reference.assetId)
    || withCharacters.automaticSceneReferenceAssetIds?.includes(reference.assetId)).map((reference) => reference.assetId);
  return { ...withCharacters, ...selection, automaticSceneReferenceAssetIds };
};

/** Sidebar entry copies the current saved prompt into an empty chapter editor.
 * Prepared content and connection/parameter edits keep their existing state. */
export const prefillEmptyVideoDirectorChapterDraft = (
  project: Project, chapterId: string | undefined, current: VideoDirectorChapterDraft, request: VideoDirectorLaunchRequest,
  settings?: AppSettings,
): VideoDirectorChapterDraft => {
  const draft = current.draft;
  if (!request.onlyIfEmpty || !request.storyboardId || current.generationMode !== 'single'
    || draft.prompt.trim() || draft.name.trim() || draft.source || draft.reuseTaskId
    || draft.references.length || draft.referenceSlotRoles?.length || draft.audioReferences?.length || draft.videoReferences?.length
    || draft.audioSelectionMode && draft.audioSelectionMode !== 'project'
    || draft.h3ReferenceBinding || draft.seedanceReferenceBinding || draft.audioReferenceBinding
    || draft.automaticStoryboardFrames || draft.h3MediaMode || draft.h3MediaModeUpdate) return current;
  const launchChapterId = chapterIdForVideoLaunch(project, request);
  if (request.chapterId && request.chapterId !== chapterId || launchChapterId && launchChapterId !== chapterId) return current;
  const format = request.promptFormat || defaultVideoPromptFormat(project, request.storyboardId);
  const choice = videoPromptChoices(project, chapterId, format).find((entry) => (
    entry.storyboardId === request.storyboardId && entry.language === (request.language || 'zh')
  ));
  return choice ? { ...current, draft: applyVideoPromptChoice(draft, choice, project, true, settings) } : current;
};

export const reorderVideoReference = (references: VideoImageReference[], index: number, delta: number): VideoImageReference[] => {
  return moveVideoReference(references, index, delta);
};

export const draftFromVideoTask = (task: VideoGenerationTask): VideoGenerationDraft | undefined => {
  if (task.videoJob?.legacyMetadataIncomplete) return undefined;
  const draft = task.videoJob?.snapshot.draft;
  if (!draft) return undefined;
  return {
    ...draft, reuseTaskId: task.id, source: draft.source ? { ...draft.source } : undefined,
    references: structuredClone(draft.references),
    audioReferences: draft.audioReferences ? structuredClone(draft.audioReferences) : undefined,
    videoReferences: draft.videoReferences ? structuredClone(draft.videoReferences) : undefined,
    videoReferenceBinding: draft.videoReferenceBinding ? structuredClone(draft.videoReferenceBinding) : undefined,
    audioReferenceBinding: draft.audioReferenceBinding ? structuredClone(draft.audioReferenceBinding) : undefined,
    h3ReferenceBinding: draft.h3ReferenceBinding ? structuredClone(draft.h3ReferenceBinding) : undefined,
    seedanceReferenceBinding: draft.seedanceReferenceBinding ? structuredClone(draft.seedanceReferenceBinding) : undefined,
    parameters: JSON.parse(JSON.stringify(draft.parameters)) as Record<string, unknown>,
  };
};

export const videoStoryboardLabel = (board: Storyboard): string => (
  `${board.sourceStoryTitle || '提示词'}${board.segmentIndex ? ` · 第 ${board.segmentIndex} 段` : ''}`
);

export const formatVideoElapsed = (milliseconds: number): string => {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const seconds = total % 60;
  const minutes = Math.floor(total / 60) % 60;
  const hours = Math.floor(total / 3600);
  return hours ? `${hours}小时 ${minutes}分 ${seconds}秒` : `${minutes}分 ${seconds}秒`;
};

/** Execution-only duration. A queued task has no duration until startedAt is
 * observed; successful generation freezes when the backend output appears. */
export const videoExecutionElapsedMs = (
  runtime: Pick<VideoGenerationRuntime, 'startedAt' | 'generatedAt' | 'completedAt'> | undefined,
  now: number,
  terminalAt?: number,
): number | undefined => {
  const startedAt = runtime?.startedAt;
  const generatedAt = runtime?.generatedAt;
  const completedAt = runtime?.completedAt;
  if (typeof startedAt !== 'number' || !Number.isFinite(startedAt)) return undefined;
  const finished = [generatedAt, completedAt, terminalAt].find((value) => (
    typeof value === 'number' && Number.isFinite(value) && value > startedAt
  ));
  return Math.max(0, (finished ?? now) - startedAt);
};
