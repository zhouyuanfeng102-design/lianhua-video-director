import type {
  ContinuityReport,
  NsfwBodyAnchors,
  NsfwShotContinuityState,
} from './continuity';
import type { ComfyVideoConfig, CustomVideoDraft, VideoApiProfile, VideoGenerationJob, VideoGenerationBackend } from './videoGenerationTypes';
import type { VideoGenerationSource } from './videoGenerationTypes';
import type { RunningHubVideoConfig, RunningHubVideoFieldControl, RunningHubVideoWorkflow } from './runningHubVideoTypes';
import type { RunningHubWebConfig, RunningHubWebField } from './runningHubWeb';
import type {
  ImagePromptAssetKind,
  ImagePromptFormat,
  ImagePromptRulesState,
} from './imagePromptRules';
import type { MorphologyKind } from './characterMorphology';
import type { VideoWorkbenchDraft, VideoWorkbenchState } from './videoWorkbench';
import type { ImageOutputSizePreference, ImageOutputSizePreferences } from './imageOutputSize';
import type { ImageResolutionPlan } from './imageResolution';
import type { ImageProtocolSetting, ResolvedImageProtocol } from './imageProtocol';
import type { StoryboardImageOutputSizePreference } from './storyboardImageOutputSize';
import type { SequenceDurationEstimateSnapshot } from './storyPacingEstimate';
import type { VideoCreativeDirection } from './videoCreativeDirection';
import type { DirectorLookDraft } from './directorLookDraft';
import type { StoryPacingContext } from './storyPacing';
import type { CharacterVoiceProfile } from './characterVoiceProfile';
export type { CharacterVoiceProfile } from './characterVoiceProfile';

// Re-export the shared morphology contracts so callers that already import
// project entities from `types.ts` do not need a second type-only import.
export type {
  CharacterMorphologyInput,
  MorphologyConfidence,
  MorphologyFamily,
  MorphologyKind,
  MorphologyPromptLocks,
  MorphologyResolutionOptions,
  MorphologySource,
  ResolvedCharacterMorphology,
} from './characterMorphology';

export type {
  ContinuityIssue,
  ContinuityReport,
  NsfwBodyAnchors,
  NsfwShotContinuityState,
} from './continuity';

export type ViewKey =
  | 'dashboard'
  | 'story'
  | 'director'
  | 'video'
  | 'storyboard'
  | 'image'
  | 'video-workbench'
  | 'assets'
  | 'jobs'
  | 'rules'
  | 'settings';

export type Workflow = 'drama' | 'action' | 'grid';
/** A converter may target one director workflow or every video workflow. */
export type ConverterWorkflow = Workflow | 'all';
export type InputMode = 'text' | 'reference' | 'text_reference';
export type DurationPreset = '5s' | '10s' | '15s' | 'custom';
export type ShotMode = 'auto' | 'exact';
export type Pace = 'slow' | 'standard' | 'tight' | 'fast';
export type SequenceDurationMode = 'ai-estimated' | 'fixed';
export type SequenceSegmentationMode = 'natural' | 'fixed';
export type SequenceFitStatus = 'comfortable' | 'balanced' | 'compressed' | 'insufficient';
export type VideoSegmentStatus = 'planned' | 'generating' | 'ready' | 'stale' | 'failed';

export interface SourceDocument {
  id: string;
  /** A source document is one chapter inside this project. */
  order?: number;
  archived?: boolean;
  volume?: string;
  /** Preserved legacy work whose original chapter cannot be identified. */
  historical?: boolean;
  name: string;
  content: string;
  /** Stable hash of the exact source text used to derive downstream artifacts. */
  contentHash?: string;
  createdAt: number;
  updatedAt: number;
}

/** Stable, editable anatomy slots used only by the adult private-image workflow. */
export type NsfwPrivatePart =
  | 'full-body'
  | 'breasts'
  | 'vulva'
  | 'anus'
  | 'penis'
  | 'scrotum';

export type CharacterNsfwProfileProvenance =
  | 'story-analysis'
  | 'story-enrichment'
  | 'manual'
  | 'vision';

/**
 * Stable visual design for an explicitly adult character. Temporary nudity,
 * contact, arousal, action stages and residue belong to per-shot continuity.
 */
export interface CharacterNsfwProfile {
  fullBody?: string;
  breasts?: string;
  vulva?: string;
  anus?: string;
  penis?: string;
  scrotum?: string;
  provenance?: CharacterNsfwProfileProvenance;
  /** Source/version identity used to replace stale AI-derived profiles safely. */
  sourceHash?: string;
}

export interface Character {
  id: string;
  aliases?: string[];
  sourceChapterIds?: string[];
  baseCharacterId?: string;
  /** User-controlled ordinary dossier provenance; absent means legacy story-aware behavior. */
  dossier?: {
    useStory?: boolean;
    confirmedFields?: string[];
    fieldSources?: Record<string, 'manual' | 'reference' | 'story' | 'custom'>;
    aliases?: string[];
    archivedIntoCharacterId?: string;
    updatedAt?: number;
  };
  name: string;
  /** Stable narrative identity shared by visual forms, when this is a form variant. */
  baseName?: string;
  /** Human-readable form label shown in the asset library (e.g. 原始形态、女性形态). */
  formLabel?: string;
  /** Base character name that this visual form transforms from. */
  variantOf?: string;
  /** Transformation category/fact (gender, appearance, species, body plan, etc.). */
  transformationType?: string;
  gender: string;
  apparentAge: string;
  actualAge?: string;
  /** Explicit voice identity; never inferred from apparent or actual age. */
  voiceProfile?: CharacterVoiceProfile;
  height?: string;
  race: string;
  /** Optional visual body-plan category; absent on legacy projects. */
  morphology?: MorphologyKind | string;
  /** Concrete anatomy/structure lock shared by story and image prompts. */
  bodyPlan?: string;
  appearance: string;
  outfit: string;
  signatureProps: string;
  personality: string;
  motionHabits: string;
  anchor: string;
  negativeContinuity: string;
  assetIds: string[];
  /** Optional source-grounded stable body facts; never auto-created. */
  nsfwBodyAnchors?: NsfwBodyAnchors;
  /** Adult-only stable private visual dossier, kept separate from shot state. */
  nsfwProfile?: CharacterNsfwProfile;
}

export interface Location {
  id: string;
  aliases?: string[];
  sourceChapterIds?: string[];
  name: string;
  description: string;
  timeWeather: string;
  lighting: string;
  palette: string;
  fixedProps: string;
  anchor: string;
  /** Saved image style. Absent inherits the director style; empty means no preset. */
  visualStyle?: string;
  assetIds: string[];
}

export interface Prop {
  id: string;
  aliases?: string[];
  sourceChapterIds?: string[];
  name: string;
  category: string;
  material: string;
  appearance: string;
  effect: string;
  stateRules: string;
  assetIds: string[];
}

export type AssetType = 'character' | 'location' | 'prop' | 'grid' | 'reference' | 'first-frame' | 'last-frame' | 'video' | 'audio' | 'clay-render';
export type AssetRole = 'character' | 'scene' | 'prop' | 'grid' | 'style' | 'first-frame' | 'last-frame' | 'motion' | 'audio' | 'composition';
export type ImageVariant = 'portrait' | 'half-body' | 'full-body' | 'five-view' | 'turnaround' | 'reference' | 'landscape' | 'snapshot' | 'first-frame' | 'last-frame' | 'storyboard-frame' | 'icon' | 'close-up' | 'three-view' | 'showcase' | 'grid' | 'private-full-body' | 'private-five-view' | 'private-turnaround' | 'private-four-in-one' | 'private-close-up';

/** Media metadata introduced in schema v4. Optional so v1-v3 projects remain readable. */
export type ReferenceMediaType = 'image' | 'video' | 'audio' | 'clay-render';
export type ReferenceRole = 'subject' | 'character' | 'private-part' | 'scene' | 'prop' | 'style' | 'motion' | 'composition' | 'camera' | 'first-frame' | 'middle-frame' | 'last-frame' | 'audio' | 'dialogue' | 'clay-render' | 'creative' | 'general' | 'unknown';

export interface AudioCue {
  id: string;
  kind: 'dialogue' | 'ambience' | 'foley' | 'music' | 'voiceover' | 'silence';
  label: string;
  speaker?: string;
  speakerId?: string;
  text?: string;
  startSec?: number;
  endSec?: number;
  sourceAssetId?: string;
  notes?: string;
}

/** Explicit roles in an already authored action or utterance; never inferred from titles. */
export interface H3IdentityEventBinding {
  eventId: string;
  kind?: 'action' | 'dialogue';
  /** Exact event-body excerpt; excludes section, Shot and cut markers. */
  referenceAnchor?: string;
  dialogueId?: string;
  actorCharacterId?: string;
  targetCharacterIds?: string[];
  speakerCharacterId?: string;
  listenerCharacterIds?: string[];
  addressedCharacterIds?: string[];
}

/** Source facts and their adopted performance stay paired, but sourceFact is
 * never serialized into a video instruction. Times have one explicit clock. */
export interface H3PerformanceEventBase {
  eventId: string;
  sourceFact?: string;
  startSec?: number;
  endSec?: number;
}

export interface H3PerformanceReaction {
  characterId: string;
  /** A complete action/delivery description belonging only to this character. */
  description: string;
  /** Absent preserves ordinary listening without inventing an on-screen body. */
  presence?: 'visible' | 'offscreen';
}

export type H3PerformanceChannel = 'on-screen' | 'off-screen' | 'voiceover' | 'inner-voice';

export interface H3PerformanceVisualEvent extends H3PerformanceEventBase {
  kind: 'visual';
  description: string;
  silentCharacterIds?: string[];
  /** Local sound remains in this event, not a new whole-clip sound bed. */
  soundDescription?: string;
}

export interface H3PerformanceVoiceEvent extends H3PerformanceEventBase {
  speakerCharacterIds: string[];
  listenerCharacterIds?: string[];
  channel: H3PerformanceChannel;
  delivery?: string;
  /** Describes the active speakers only; never supplies a new speaker subject. */
  speakerAction?: string;
  reactions?: H3PerformanceReaction[];
}

export interface H3PerformanceSpeechEvent extends H3PerformanceVoiceEvent {
  kind: 'speech';
  dialogueId: string;
  /** Exact words for this shot, with no description or protocol tags inside. */
  text: string;
  language: string;
  /** The authored split only; the renderer never invents a cut or repeats words. */
  continuesFromPreviousShot?: boolean;
  continuesInNextShot?: boolean;
}

export interface H3PerformanceVocalEvent extends H3PerformanceVoiceEvent {
  kind: 'vocal';
  /** Authored non-verbal voice, not permission to invent dialogue. */
  vocalDescription: string;
}

export type H3PerformanceEvent = H3PerformanceVisualEvent | H3PerformanceSpeechEvent | H3PerformanceVocalEvent;

/** Optional v1 sidecar for newly authored H3. Legacy prompts remain readable. */
export interface H3PerformancePlan {
  version: 1;
  timeBase: 'shot' | 'clip';
  descriptionLanguage?: 'zh' | 'en';
  preamble?: string;
  characters?: Array<{
    characterId: string;
    /** Stable explicit label for a voice-only source absent from visual cast. */
    name?: string;
    presence?: 'visible' | 'offscreen';
    /** Present only when the writer supplied this shot's opening look. A voice supplement does not invent one. */
    visualDescription?: string;
    voiceDescription?: string;
  }>;
  shots: Array<{
    shotIndex: number;
    /** Always measured from the beginning of this submitted clip. */
    startSec: number;
    /** Static cut-in state and initial view, before any timed action or camera movement. */
    openingFrame?: string;
    visualDescription: string;
    events: H3PerformanceEvent[];
  }>;
  overallSoundscape: string;
  nonDiegeticMusic: string;
  summary?: string;
  retentionAnalysis?: string;
}

/** AI-authored visual identity anchors. They are metadata, never extra H3 sections. */
export interface H3IdentityBindings {
  version: 1;
  characters: Array<{
    characterId: string;
    name: string;
    subjectToken?: string;
    speakerToken?: string;
    /** Existing narrative relationships or forms of address, never inferred from names. */
    relationship?: string;
    /** Exact, unique, standalone identity sentence in the paired H3 prompt. */
    referenceAnchor: string;
  }>;
  /** Optional explicit source roles paired with this exact H3; absent in historical data. */
  events?: H3IdentityEventBinding[];
  /** Explicit performance paired with this exact saved prompt, never a new H3 section. */
  performance?: H3PerformancePlan;
}

export type CharacterPresence = 'visible' | 'offscreen' | 'mentioned';
/** Model-authored participation in the paired final H3, never a cast mandate. */
export interface PromptCharacterParticipation {
  version: 1;
  characters: Array<{
    characterId: string;
    name: string;
    presence: CharacterPresence;
    shotIndex: number;
    /** A literal short excerpt from the corresponding final H3 shot. */
    evidence: string;
    speaking?: boolean;
  }>;
}
export interface PromptCharacterParticipationSnapshot extends PromptCharacterParticipation {
  promptFingerprint: string;
}

export interface StoryboardRevision {
  sceneStaging?: import('./sceneStaging').SceneStaging[];
  id: string;
  storyboardId?: string;
  revision?: number;
  label?: string;
  createdAt: number;
  reason?: string;
  finalPrompt: string;
  englishPrompt?: string;
  officialPromptZh?: string;
  officialPromptEn?: string;
  officialPromptSource?: string;
  officialPromptEnSource?: string;
  h3IdentityBindings?: H3IdentityBindings;
  h3IdentityBindingsEn?: H3IdentityBindings;
  /** Non-blocking saved notices paired with each language's delivery. */
  h3DeliveryWarnings?: string[];
  h3DeliveryWarningsEn?: string[];
  /** Chinese final-delivery participation; English may share only its exact paired source. */
  h3CharacterParticipation?: PromptCharacterParticipationSnapshot;
  /** Text-only adjacent-segment handoff paired with this exact saved prompt. */
  sequencePromptHandoff?: SequencePromptHandoffStamp;
  /** Complete saved creative controls paired with this revision, if available. */
  creativeDirection?: VideoCreativeDirection;
  /** Target model paired with the saved adapted prompt, when any. */
  targetModelId?: string;
  /** Snapshot of the target request metadata paired with the official prompt. */
  targetOutput?: TargetOutput;
  /** Seedance 2.5 official natural-language output, kept separate from H3. */
  seedance25Output?: Seedance25Output;
  /** Wan 3.0 and HappyWan natural-language deliveries, independent of H3 and Seedance. */
  modelPromptOutputs?: Partial<Record<ModelPromptFormat, ModelPromptOutput>>;
  /** Saved shot-count authority; absent in legacy revisions. */
  shotMode?: ShotMode;
  shotCount?: number;
  recommendedShotCount?: number;
  durationSec?: number;
  shots?: VideoShot[];
  /** Sound timing paired with the saved shot layout; absent in legacy revisions. */
  audioLedger?: AudioCue[];
  /** Exact planning inputs and API provenance paired with this saved text. */
  promptPlan?: PromptPlanSnapshot;
  promptTrace?: PromptTrace;
  metadata?: Record<string, unknown>;
}

export interface PromptPlanSnapshot {
  canonicalPrompt: string;
  durationSec: number;
  aspectRatio: string;
  resolution: string;
  audioMode: 'stereo' | 'none';
  workflow: Workflow;
  inputMode: InputMode;
  shotIds: string[];
  referenceAssetIds: string[];
  constraints: string[];
  trace: {
    ruleSetId: string;
    converterId: string;
    styleId?: string;
    directorStyle?: string;
  };
}

export interface TargetOutput {
  targetId: string;
  prompt: string;
  parameters: Record<string, unknown>;
  referenceManifest: Array<Record<string, unknown>>;
  warnings: string[];
  generatedAt: number;
}

export interface GenerationPlanItem {
  id?: string;
  kind?: 'pilot' | 'batch';
  status?: 'pilot' | 'queued';
  shotIds: string[];
  label: string;
  priority: 'smoke-test' | 'normal' | 'follow-up';
  estimatedUnits: number;
  referenceCount: number;
  durationSec?: number;
}

export interface GenerationShotEstimate {
  shotId: string;
  index: number;
  durationSec: number;
  referenceCount: number;
  imageReferenceCount: number;
  videoReferenceCount: number;
  audioReferenceCount: number;
  estimatedUnits: number;
  riskScore: number;
  riskReasons: string[];
  selectedForPilot: boolean;
}

export interface GenerationPlan {
  targetId?: string;
  selectedShotIds: string[];
  batches: GenerationPlanItem[];
  totalEstimatedUnits: number;
  totalDurationSec?: number;
  totalReferenceCount?: number;
  uniqueReferenceCount?: number;
  warnings?: string[];
  shots?: GenerationShotEstimate[];
  createdAt: number;
}

export interface GridVisualState {
  index: number;
  subject: string;
  action: string;
  camera: string;
  transition: string;
  lighting?: string;
  result?: string;
}

/** An AI-planned still within a user-sized image batch, independent of video shots. */
export interface StoryboardImageFrameMetadata {
  /** Full-board image batch identity; frozen across retries and separate from image slot count. */
  imageFrameBatchId?: string;
  /** One-based image position across the current segment's custom batch. */
  imageFrameIndex?: number;
  imageFrameCount?: number;
  /** Frozen AI-selected single moment, retained for regeneration and stale-result checks. */
  imageFrameDescription?: string;
  /** Explicit evidence for this frozen instant only; never reconstructed from
   * a whole shot, future action or a neighbouring frame. */
  currentFrameSpatialSource?: string;
  /** Same-batch successful first image used only for appearance continuity. */
  continuityAssetId?: string;
  /** Optional AI-selected second on the current segment's local timeline. */
  imageFrameTimeSec?: number;
}

export interface Seedance25Output {
  targetId: 'seedance-2.5';
  promptZh: string;
  promptEn?: string;
  durationSec: number;
  sourceFingerprint: string;
  referenceManifest: Array<Record<string, unknown>>;
  warnings: string[];
  generatedAt: number;
  englishSourceFingerprint?: string;
  englishError?: string;
  sequencePromptHandoff?: SequencePromptHandoffStamp;
}

export type ModelPromptFormat = 'wan3' | 'happywan';

/** Persisted bilingual delivery for a model-native natural-language prompt. */
export interface ModelPromptOutput {
  targetId: ModelPromptFormat;
  promptZh: string;
  promptEn?: string;
  durationSec: number;
  sourceFingerprint: string;
  boardSourceFingerprint?: string;
  referenceManifest: Array<Record<string, unknown>>;
  warnings: string[];
  generatedAt: number;
  entityId: string;
  englishSourceFingerprint?: string;
  englishError?: string;
  sequencePromptHandoff?: SequencePromptHandoffStamp;
}

/** Optional current-use association, independent of generation provenance. */
export interface AssetReferenceEntityBinding {
  kind: 'character' | 'location' | 'prop';
  entityId: string;
}

export interface ReferenceAsset extends StoryboardImageFrameMetadata {
  /** Explicit per-subject links discovered in chapter reference images. */
  storyReferenceSubjects?: Array<{ chapterId: string; referenceId: string; subjectId: string; kind: StoryReferenceEntityKind; entityId: string; label: string; analysisRevision?: number }>;
  /** A separately saved single-panel video reference, preserving the original-page provenance. */
  comicPanelSource?: {
    chapterId: string; referenceId: string; assetId: string; assetChecksum?: string; panelId: string;
    bounds: { x: number; y: number; width: number; height: number };
  };
  id: string;
  /** Ordinary reference association copy; the original asset keeps its immutable provenance. */
  linkedFromAssetId?: string;
  name: string;
  type: AssetType;
  role: AssetRole;
  fileName?: string;
  dataUrl?: string;
  /** Remote image URL returned by an image backend. Kept separate from local dataUrl. */
  url?: string;
  /** App-managed path relative to the desktop asset root. */
  relativePath?: string;
  checksum?: string;
  sizeBytes?: number;
  managed?: boolean;
  missing?: boolean;
  duplicateOfAssetId?: string;
  mimeType?: string;
  importedAt?: number;
  /** Entity in the project bible that this image was generated from or uploaded for. */
  sourceEntityId?: string;
  sourceEntityKind?: 'character' | 'location' | 'prop';
  /** undefined retains legacy ownership; null explicitly clears every kind. */
  referenceEntityBinding?: AssetReferenceEntityBinding | null;
  /** Optional user association for future video references, separate from
   * immutable generation provenance. undefined keeps legacy ownership;
   * null explicitly clears it; a string names one current project character. */
  characterReferenceId?: string | null;
  /** Storyboard and shot that deterministically produced this image. */
  sourceStoryboardId?: string;
  sourceVideoTaskId?: string;
  /** Immutable extraction/edit provenance, never a generation-task id. */
  sourceVideoAssetId?: string;
  sourceVideoChecksum?: string;
  sourceTimeSec?: number;
  sourceFrameIndex?: number;
  sourceVideoEditId?: string;
  sourceClipId?: string;
  videoEditDraft?: VideoWorkbenchDraft;
  /** Self-contained, credential-free generation provenance; survives deleting its task record. */
  videoSourceTask?: VideoGenerationTask;
  sourceShotId?: string;
  prompt?: string;
  visualAnchor?: string;
  imageVariant?: ImageVariant;
  /** Private-profile images never enter ordinary character/storyboard references. */
  referenceScope?: 'general' | 'nsfw-private-profile';
  nsfwPrivatePart?: NsfwPrivatePart;
  negativePrompt?: string;
  /** Exact image-prompt converter selection used to create this asset. */
  imagePromptRuleSetId?: string;
  imagePromptRuleSetName?: string;
  imagePromptRuleSetVersion?: string;
  imagePromptPresetId?: string;
  imagePromptPresetName?: string;
  imagePromptPresetVersion?: string;
  imagePromptFormat?: ImagePromptFormat;
  /** Physical image-generation backend, independent of the selected prompt rule's backend/format. */
  imageBackend?: ImageApiConfig['backend'];
  /** Explicit provenance, never inferred from prompt text or image tags. */
  imageGenerationMode?: 'text-to-image' | 'image-to-image';
  /** Safe original-image/API locators retained when a completed task is deleted. */
  imageRegenerationSnapshot?: ImageAssetRegenerationSnapshot;
  /** Independent custom-workbench provenance; raw text and converted text remain separate. */
  customImageInput?: CustomImageInput;
  /** Frozen requested pixels, separate from actual asset width/height; survives deleting the task. */
  imageRequestSize?: { width: number; height: number; sizeOverride?: boolean; resolutionPlan?: ImageResolutionPlan };
  gridStates?: GridVisualState[];
  /** 0.4 multimodal reference metadata. */
  mediaType?: ReferenceMediaType;
  referenceRole?: ReferenceRole;
  source?: 'upload' | 'generated' | 'remote' | 'imported' | 'derived';
  durationSec?: number;
  width?: number;
  height?: number;
  sampleRate?: number;
  channelCount?: number;
  waveform?: number[];
  thumbnailAssetId?: string;
  /** Optional extracted/linked boundary frames for video references. */
  firstFrameAssetId?: string;
  lastFrameAssetId?: string;
  /** Target model ids this asset is intended to bind to. */
  targetBindings?: string[];
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface StoryAnalysisCharacter {
  storyReferenceBindings?: StoryReferenceEntityLink[];
  name?: string;
  existingEntityId?: string;
  aliases?: string[];
  baseCharacterId?: string;
  /** Optional identity-variant metadata. A variant is a separate visual asset. */
  baseName?: string;
  formLabel?: string;
  variantOf?: string;
  transformationType?: string;
  gender?: string;
  apparentAge?: string;
  actualAge?: string;
  height?: string;
  race?: string;
  /** Optional visual body-plan category; absent on legacy model responses. */
  morphology?: MorphologyKind | string;
  /** Concrete anatomy/structure lock shared by downstream prompt builders. */
  bodyPlan?: string;
  appearance?: string;
  outfit?: string;
  signatureProps?: string;
  personality?: string;
  motionHabits?: string;
  anchor?: string;
  negativeContinuity?: string;
  nsfwProfile?: CharacterNsfwProfile;
}

export interface StoryAnalysisLocation {
  storyReferenceBindings?: StoryReferenceEntityLink[];
  name?: string;
  existingEntityId?: string;
  aliases?: string[];
  description?: string;
  timeWeather?: string;
  lighting?: string;
  palette?: string;
  fixedProps?: string;
  anchor?: string;
}

export interface StoryAnalysisProp {
  storyReferenceBindings?: StoryReferenceEntityLink[];
  name?: string;
  existingEntityId?: string;
  aliases?: string[];
  category?: string;
  material?: string;
  appearance?: string;
  effect?: string;
  stateRules?: string;
}

export interface VideoShot {
  /** Adopted scene/event state at this shot, never a local spatial verdict. */
  sceneStaging?: import('./sceneStaging').SceneStaging[];
  id: string;
  index: number;
  startSec: number;
  endSec: number;
  purpose: string;
  subject: string;
  action: string;
  camera: string;
  transition: string;
  lighting: string;
  sound: string;
  result: string;
  referenceAssetIds: string[];
  /** Semantic source beats that this shot actually visualizes. */
  sourceBeatIds?: string[];
  /** UTF-16 start of the exact source excerpt visualized by this shot. */
  sourceStart?: number;
  /** UTF-16 end of that excerpt; it may be a sub-range of a coarser semantic beat. */
  sourceEnd?: number;
  /** Unlocated shots retain their model decisions, but must not claim invented source spans. */
  sourceLocationStatus?: 'located' | 'unlocated';
  /** Preserve the AI's source explanation even when it is not an exact original excerpt. */
  sourceExcerpt?: string;
  /** A new AI-authored shot must not be rejected or rewritten by legacy prose heuristics. */
  authoredBy?: 'text-api';
  /** Optional model-authored canonical fields. Missing legacy values are not inferred locally. */
  space?: string;
  performance?: string;
  direction?: string;
  dialogue?: string;
  prompt: string;
  locked: boolean;
  /** Visible state in this shot, separate from the character's stable body anchors. */
  nsfwContinuity?: NsfwShotContinuityState;
  /** AI-selected current-shot visible detail scope; absent means public identity only. */
  visiblePrivatePartsByCharacter?: Record<string, NsfwPrivatePart[]>;
}

/** A complete shot decision authored by the text model in automatic mode. */
export interface AiStoryboardShotPlan {
  sceneStaging?: import('./sceneStaging').SceneStaging[];
  startSec: number;
  endSec: number;
  /** Model-provided source explanation; unlocated text is retained without claiming an exact source range. */
  sourceExcerpt: string;
  sourceUnitIds?: string[];
  sourceStart?: number;
  sourceEnd?: number;
  sourceLocationStatus?: 'located' | 'unlocated';
  purpose: string;
  subject: string;
  action: string;
  camera: string;
  transition: string;
  lighting: string;
  sound: string;
  result: string;
  /** The model, not a local prose parser, may supply these presentation fields. */
  space?: string;
  performance?: string;
  direction?: string;
  dialogue?: string;
  /** Character IDs and explicitly selected visible parts, never whole private dossiers. */
  visiblePrivatePartsByCharacter?: Record<string, NsfwPrivatePart[]>;
}

export interface AiStoryboardPlan {
  /** Same-scene choices produced within the existing directing request. */
  sceneStaging?: import('./sceneStaging').SceneStaging[];
  reason?: string;
  breakdown?: string[];
  shots: AiStoryboardShotPlan[];
}

/** A semantic long-story segment authored by the text model.  The model
 * groups complete authoritative master shots; the renderer later maps those
 * groups to local H3 timelines without inventing new cut points. */
export interface AiSequenceSegmentPlan {
  sourceShotIds: string[];
  /** Model-authored segment text; source-beat IDs are optional provenance, not required prose assembly. */
  content?: string;
  /** Optional model-provided beat evidence; shot provenance remains primary. */
  sourceBeatIds?: string[];
  /** Optional self-reported duration, checked against the referenced shots. */
  durationSec?: number;
  /** Preferred hard boundary: the last complete master shot in this segment. */
  boundaryAfterShotId?: string;
  /** Optional absolute boundaries; accepted as evidence and snapped to shot ends. */
  globalStartSec?: number;
  globalEndSec?: number;
  title: string;
  summary: string;
  narrativePurpose: string;
  entryState: string;
  exitState: string;
  transitionHint: string;
  boundaryReason?: string;
  continuityPack?: string;
}

export interface AiSequenceSegmentationPlan {
  reason?: string;
  breakdown?: string[];
  segments: AiSequenceSegmentPlan[];
}

export interface PromptTrace {
  modelRuleSetId: string;
  converterPresetId: string;
  stylePresetId?: string;
  sourceDocumentIds: string[];
  referenceAssetIds: string[];
  generatedAt: number;
  mode: 'local-fallback' | 'text-api';
  /** Exact fingerprint of the final prompt body produced by the text converter. */
  convertedPromptFingerprint?: string;
  shotRecommendationMode?: 'local-rule' | 'text-api';
  /** Present only when the text model returned every shot field, not merely a count. */
  shotPlanMode?: 'ai-complete' | 'locally-edited';
  directorDecisionMode?: 'local-rule' | 'text-api';
  effectiveWorkflow?: Workflow;
  smartDirectorReason?: string;
  directorStyleId?: string;
  directorStyleName?: string;
  directorStyleSummary?: string;
  cameraTerms?: string[];
  lightingTerms?: string[];
  visualStyle?: string;
}

/** Ordinary story/appearance facts only; no assets or private visual dossiers. */
export type SemanticSequenceCharacter = Pick<Character, 'name'> & Partial<Pick<Character,
  'id' | 'aliases' | 'baseName' | 'formLabel' | 'variantOf' | 'transformationType'
  | 'gender' | 'apparentAge' | 'actualAge' | 'height' | 'race' | 'morphology' | 'bodyPlan'
  | 'appearance' | 'outfit' | 'signatureProps' | 'personality' | 'motionHabits' | 'anchor'
  | 'negativeContinuity' | 'voiceProfile'
>>;

/** Model-authored story causality, not a local actor guess or a visibility list. */
export interface SemanticEventCausality {
  actor: string;
  target: string;
  action: string;
  result: string;
  /** Source wording supporting this relation, including contextual evidence. */
  evidence: string;
  certainty: 'explicit' | 'context-supported' | 'unknown';
  actorCharacterId?: string;
  targetCharacterId?: string;
  /** Explicit multiple targets; the historical single target remains independently readable. */
  targetCharacterIds?: string[];
}

/** An adopted visual description retains its actual pre-conversion source. */
export interface StoryVisualConversionSnapshot {
  actionPlan?: import('./storyVisualAction').StoryVisualActionPlan;
  paragraphs?: import('./storyVisualAction').StoryVisualParagraph[];
  engineVersion?: string;
  detailMode?: import('./storyVisualAction').StoryVisualDetailMode;
  storyReferenceContext?: StoryReferenceContext;
  referenceFingerprint?: string;
  id: string;
  chapterId: string;
  sourceName: string;
  sourceText: string;
  resultText: string;
  createdAt: number;
}

export interface SemanticSegmentSource {
  /** AI-selected original evidence, separate from the AI-authored segment body.
   * Offsets, when supplied, use JavaScript UTF-16 indices into the saved source. */
  sourceEvidence: Array<{ text: string; sourceStart?: number; sourceEnd?: number }>;
  /** IDs may recur across segments for different phases of one long event. */
  events: Array<{ id: string; description: string; phase?: string; causality?: SemanticEventCausality }>;
  /** IDs may recur for an explicitly continuous utterance, never a local replay. */
  dialogues: Array<{
    id: string;
    speaker: string;
    text: string;
    /** UTF-16 offsets into the chapter used for a fresh segmentation. Older plans omit them. */
    sourceStart?: number;
    sourceEnd?: number;
    /** Explicit source character identity; absent for unknown and historical speakers. */
    speakerCharacterId?: string;
    /** Confirmed listeners; tracked independently from forms of address. */
    listenerCharacterIds?: string[];
    /** Confirmed targets of a form of address, never the speaker inferred from that address. */
    addressedCharacterIds?: string[];
    language?: string;
    continuation?: string;
  }>;
  /** AI-selected adopted staging for this segment, never original evidence. */
  battleStaging?: import('./battleScenePlanning').BattleSceneStaging[];
  /** Model-authored world and event phases shared with adjacent segments. */
  sceneStaging?: import('./sceneStaging').SceneStaging[];
}

export interface SemanticSequencePlanningSnapshot {
  version: 1;
  directorSettingsFingerprint: string;
  /** Missing on previously saved semantic plans; interpreted as AI estimation. */
  durationMode?: SequenceDurationMode;
  /** Present only for a fixed request; the complete budget is N full D windows. */
  requestedTotalDurationSec?: number;
  creativeDirection: VideoCreativeDirection;
  pacing?: StoryPacingContext;
  characterContinuity: SemanticSequenceCharacter[];
  /** Only a conversion snapshot matching the planned story can supply this. */
  originalSourceContext?: StoryVisualConversionSnapshot;
  /** Optional per-segment photography preference; does not fix N or full-film shots. */
  shotMode?: ShotMode;
  shotCount?: number;
}

export interface VideoSegment {
  id: string;
  index: number;
  title: string;
  globalStartSec: number;
  globalEndSec: number;
  durationSec: number;
  content: string;
  summary: string;
  sourceSceneIds: string[];
  sourceBeatIds: string[];
  /** Original shot IDs cut from the plan's authoritative full timeline. */
  sourceShotIds?: string[];
  /** Present for raw-story semantic planning, which has no full-film master shots. */
  semanticSource?: SemanticSegmentSource;
  /** Seconds added by automatic master-shot boundary alignment. */
  autoExtendedBySec?: number;
  narrativePurpose: string;
  entryState: string;
  exitState: string;
  transitionHint: string;
  /** Why the AI chose this boundary instead of cutting at a fixed character/time offset. */
  boundaryReason?: string;
  /** Continuity facts that the next AI-generated segment must inherit. */
  continuityPack?: string;
  storyboardId?: string;
  status: VideoSegmentStatus;
  /** Last actionable generation failure or repair reason shown in the UI. */
  failureReason?: string;
  locked?: boolean;
  /** True only after the user explicitly replaces beat-derived segment text. */
  contentOverridden?: boolean;
}

export interface VideoSequencePlan {
  /** Output preference only; absent on older plans means H3. */
  generationPromptFormat?: 'h3' | 'seedance' | 'wan3' | 'happywan';
  storyReferenceContext?: StoryReferenceContext;
  storyReferenceFingerprint?: string;
  id: string;
  chapterId?: string;
  sourceStale?: boolean;
  title: string;
  sourceStoryTitle: string;
  sourceStoryContent: string;
  /** Hash of sourceStoryContent; a mismatch makes this plan stale. */
  sourceContentHash?: string;
  /** Absent on legacy master-timeline plans; never inferred during loading. */
  planningMode?: 'master-timeline' | 'semantic-segments';
  semanticPlanningSnapshot?: SemanticSequencePlanningSnapshot;
  durationMode: SequenceDurationMode;
  /** Original budget for this master request; never replaced by its AI result. */
  masterPlanningInitialDurationSec?: number;
  requestedTotalDurationSec?: number;
  totalDurationSec: number;
  segmentDurationSec: number;
  segmentationMode: SequenceSegmentationMode;
  /** Who authored the semantic segment boundaries. Legacy plans omit this. */
  segmentationSource?: 'ai' | 'local';
  /** Human-readable rationale returned by the AI segmentation pass. */
  segmentationReason?: string;
  fitStatus: SequenceFitStatus;
  estimateReason?: string;
  /** Request-owned estimate and pacing; absent on legacy plans. */
  durationEstimateSnapshot?: SequenceDurationEstimateSnapshot;
  /** Storyboard containing the authoritative full-duration prompt/timeline. */
  masterStoryboardId?: string;
  planningStage?: 'master-draft' | 'master-confirmed' | 'segmented';
  masterPromptConfirmedFingerprint?: string;
  masterPromptConfirmedAt?: number;
  /** Snapshot of the director settings used to generate the authoritative master prompt. */
  masterPromptDirectorSettingsFingerprint?: string;
  masterPromptDirectorSettingsConfirmedAt?: number;
  segments: VideoSegment[];
  /** True only after the user explicitly reorders whole beat-contiguous segments. */
  segmentOrderOverridden?: boolean;
  /** Exact review fingerprint last confirmed by the user; omitted means review is required. */
  reviewConfirmedFingerprint?: string;
  /** Exact review fingerprint for which the user acknowledged compressed pacing. */
  compressedRiskAcknowledgedFingerprint?: string;
  reviewConfirmedAt?: number;
  createdAt: number;
  updatedAt: number;
}

/** Compact provenance only: no video frame, media path or copied prompt text.
 * A prepared source stamp is not current until the reviewed Chinese result is
 * sealed with its own storyboard identity and result fingerprint. */
export interface SequencePromptHandoffStamp {
  /** Legacy stamps without this field describe the H3/canonical path. */
  promptFormat?: 'seedance' | 'wan3' | 'happywan';
  version: 'sequence-prompt-handoff-v1';
  projectId: string;
  planId: string;
  segmentId: string;
  segmentIndex: number;
  previousSegmentId: string;
  previousSegmentIndex: number;
  previousStoryboardId: string;
  previousPromptFingerprint: string;
  sourceFingerprint: string;
  openingOverlapSec: 0.5;
  storyboardId?: string;
  resultFingerprint?: string;
}

/** Image-only selections: never participate in video/H3 prompt invalidation. */
export interface StoryboardImageToImageSettings {
  referenceAssetIds: string[];
  selectedShotIds: string[];
  referenceAssetIdsByShotId: Record<string, string[]>;
}

export interface Storyboard {
  sceneStaging?: import('./sceneStaging').SceneStaging[];
  /** Digest of standalone source/configuration, independent of the output format. */
  promptGenerationSourceFingerprint?: string;
  storyReferenceContext?: StoryReferenceContext;
  storyReferenceFingerprint?: string;
  id: string;
  chapterId?: string;
  sourceStale?: boolean;
  /** Current editable dossier changed; historical delivery strings remain available. */
  characterDossierDirty?: { characterIds: string[]; updatedAt: number };
  sceneId: string;
  sourceSceneIds?: string[];
  sourceStoryTitle?: string;
  sourceStoryContent?: string;
  /** Hash of the source text used when this storyboard was generated. */
  sourceContentHash?: string;
  sourceSceneSnapshots?: Scene[];
  workflow: Workflow;
  inputMode: InputMode;
  durationSec: number;
  durationPreset: DurationPreset;
  shotMode: ShotMode;
  shotCount?: number;
  recommendedShotCount?: number;
  shotCountReason?: string;
  /** Image-only total; unset follows the video shot count and never changes the video plan. */
  storyboardImageCount?: number;
  /** Independent, explicit references for direct storyboard image-to-image generation. */
  imageToImage?: StoryboardImageToImageSettings;
  pace: Pace;
  aspectRatio: string;
  resolution: string;
  audioMode: 'stereo' | 'none';
  stylePresetId: string;
  ruleSetId: string;
  converterPresetId: string;
  directorStyleId?: string;
  directorStyleName?: string;
  directorStyleSummary?: string;
  cameraTerms?: string[];
  lightingTerms?: string[];
  visualStyle?: string;
  smartDirectorReason?: string;
  globalLock: string;
  extraRequirement?: string;
  /** Complete resolved creative controls; absent on legacy storyboards. */
  creativeDirection?: VideoCreativeDirection;
  /** User-checked image assets applied to every storyboard/boundary image request. */
  globalReferenceAssetIds?: string[];
  shots: VideoShot[];
  finalPrompt: string;
  /** True when a legacy non-canonical prompt was preserved during migration. */
  promptMigrationPending?: boolean;
  promptPlan?: PromptPlanSnapshot;
  englishPrompt?: string;
  englishPromptSource?: string;
  /** Official target-format Chinese delivery prompt derived from finalPrompt. */
  officialPromptZh?: string;
  /** English translation derived from officialPromptZh. */
  officialPromptEn?: string;
  /** Exact canonical prompt used to derive officialPromptZh. */
  officialPromptSource?: string;
  /** Exact officialPromptZh text used to derive officialPromptEn. */
  officialPromptEnSource?: string;
  /** English-only failure; a qualified current Chinese H3 prompt remains usable. */
  officialPromptEnError?: string;
  /** Exact AI-authored anchors paired with the current Chinese/English H3 bodies. */
  h3IdentityBindings?: H3IdentityBindings;
  h3IdentityBindingsEn?: H3IdentityBindings;
  /** Non-blocking saved notices; never make otherwise current text unavailable. */
  h3DeliveryWarnings?: string[];
  h3DeliveryWarningsEn?: string[];
  /** Chinese final-delivery participation; English may share only its exact paired source. */
  h3CharacterParticipation?: PromptCharacterParticipationSnapshot;
  createdAt: number;
  updatedAt: number;
  promptTrace?: PromptTrace;
  /** Target model used for the latest adapted output. */
  targetModelId?: string;
  targetOutput?: TargetOutput;
  /** On-demand Seedance 2.5 bilingual delivery, never overwrites H3 output. */
  seedance25Output?: Seedance25Output;
  /** On-demand Wan 3.0 and HappyWan deliveries, independent of other formats. */
  modelPromptOutputs?: Partial<Record<ModelPromptFormat, ModelPromptOutput>>;
  firstFrameAssetId?: string;
  lastFrameAssetId?: string;
  audioLedger?: AudioCue[];
  generationPlan?: GenerationPlan;
  continuityReport?: ContinuityReport;
  revisions?: StoryboardRevision[];
  activeRevisionId?: string;
  sequencePlanId?: string;
  segmentId?: string;
  segmentIndex?: number;
  segmentCount?: number;
  globalStartSec?: number;
  globalEndSec?: number;
  continuityIn?: string;
  continuityOut?: string;
  /** AI-authored opening handoff based on the preceding segment's final text. */
  sequencePromptHandoff?: SequencePromptHandoffStamp;
}

export interface Scene {
  storyReferenceContext?: StoryReferenceContext;
  storyReferenceFingerprint?: string;
  storyReferenceAssetIds?: string[];
  id: string;
  chapterId?: string;
  sourceStale?: boolean;
  title: string;
  content: string;
  summary: string;
  /** Hash and UTF-16 half-open range of the source text used for this scene. */
  sourceContentHash?: string;
  sourceStart?: number;
  sourceEnd?: number;
  characterIds: string[];
  locationId?: string;
  locationIds?: string[];
  propIds: string[];
  storyboardIds: string[];
  createdAt: number;
  updatedAt: number;
}

/** Unsubmitted editor text, kept independently from the confirmed source. */
export interface StoryDraft {
  name: string;
  content: string;
  updatedAt: number;
}

export type StoryInputMode = 'text' | 'image';
export type StoryImageSourceMode = 'reference' | 'comic';
export type StoryReferenceEntityKind = 'character' | 'location' | 'prop';

export interface StoryComicSettings {
  readingDirection: 'rtl' | 'ltr' | 'vertical';
  dialogueMode: 'original' | 'chinese';
  renderMode: 'animation' | 'motion_comic';
}

export interface ComicPanelText {
  id: string;
  type: 'dialogue' | 'thought' | 'narration' | 'sfx' | 'unknown';
  /** The original visible text, preserved even when Chinese dubbing is selected. */
  text: string;
  language: string;
  chineseText?: string;
  speakerId?: string;
  uncertainty?: string;
}

export interface ComicPageAnalysis {
  panels: Array<{
    id: string;
    order: number;
    /** Panel bounds in normalized original-image coordinates. */
    bounds?: { x: number; y: number; width: number; height: number };
    description: string;
    characterIds: string[];
    texts: ComicPanelText[];
    actions: Array<{
      id: string;
      eventId: string;
      actorId?: string;
      targetId?: string;
      action: string;
      result: string;
      phase?: string;
    }>;
    entryState: string;
    exitState: string;
    uncertainties: string[];
  }>;
  uncertainties: string[];
}

export type ComicPanel = ComicPageAnalysis['panels'][number];

export interface ComicStoryDraft {
  storyText: string;
  sourceFingerprint: string;
  generatedAt: number;
  model: string;
  adoptedAt?: number;
}

export interface StoryReferenceSubject {
  id: string;
  label: string;
  description: string;
  fields: Record<string, string>;
}

/** Complete visual evidence; structuredData retains unknown nested details. */
export interface StoryReferenceAnalysis {
  description: string;
  characters: StoryReferenceSubject[];
  locations: StoryReferenceSubject[];
  props: StoryReferenceSubject[];
  events: string[];
  relationships: string[];
  readableText: string[];
  uncertainties: string[];
  style: string;
  composition: string;
  lighting: string;
  colors: string;
  model: string;
  analyzedAt: number;
  revision: number;
  comic?: ComicPageAnalysis;
  rawResponse?: string;
  structuredData?: Record<string, unknown>;
}

export interface StoryReferenceSubjectBinding {
  subjectId: string;
  kind: StoryReferenceEntityKind;
  entityId?: string;
  name?: string;
  isNarrator?: boolean;
}

export interface StoryReferenceEntityLink {
  referenceId: string;
  subjectId: string;
}

export interface StoryNarrator {
  entityId?: string;
  name?: string;
  description?: string;
}

export interface StoryReference {
  id: string;
  /** Permanent chapter-local label, independent of display order. */
  number: number;
  assetId: string;
  /** Comic originals are plot evidence and are not automatic video references. */
  sourceRole?: 'reference' | 'comic';
  pageOrder?: number;
  assetChecksum?: string;
  enabled: boolean;
  status: 'unrecognized' | 'recognizing' | 'ready' | 'failed';
  analysis?: StoryReferenceAnalysis;
  analysisHistory?: StoryReferenceAnalysis[];
  fullDescription?: string;
  notes?: string;
  subjectBindings: StoryReferenceSubjectBinding[];
  requestId?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export interface StoryReferenceContext {
  mode: 'image';
  sourceMode?: StoryImageSourceMode;
  comicSettings?: StoryComicSettings;
  chapterId: string;
  references: Array<{
    referenceId: string;
    number: number;
    assetId: string;
    sourceRole?: 'reference' | 'comic';
    pageOrder?: number;
    assetChecksum?: string;
    analysis: StoryReferenceAnalysis;
    fullDescription?: string;
    notes?: string;
    subjectBindings: StoryReferenceSubjectBinding[];
  }>;
  narrator?: StoryNarrator;
  fingerprint: string;
  /** Complete context without truncating image evidence. */
  text: string;
}

/** Chapter-owned editor state; shared dossiers, media and jobs stay on Project. */
export interface ChapterWorkspace {
  storyInputMode?: StoryInputMode;
  storyImageSourceMode?: StoryImageSourceMode;
  storyComicSettings?: StoryComicSettings;
  comicStoryDraft?: ComicStoryDraft;
  storyReferences?: StoryReference[];
  nextStoryReferenceNumber?: number;
  storyNarrator?: StoryNarrator;
  storyDraft?: StoryDraft;
  directorControls?: Record<string, unknown>;
  videoDirector?: unknown;
  directorSettingsConfirmedFingerprint?: string;
  directorSettingsConfirmedAt?: number;
  directorLookRequirement?: string;
  /** Managed style-reference image used only by director/visual AI autofill. */
  directorLookReferenceAssetId?: string;
  directorLookDraft?: DirectorLookDraft;
}

export interface ProjectLibraryReference {
  hash: string;
  schemaVersion: number;
  counts: { sourceDocuments: number; scenes: number; storyboards: number; assets: number };
}

export interface Project {
  id: string;
  name: string;
  description: string;
  /** Project-library workspace marker only; video workers continue normally. */
  backgroundSuspended?: boolean;
  /** Unopened desktop-library entry. Empty collections are placeholders, never saved project contents. */
  __projectLibraryReference?: ProjectLibraryReference;
  /** Desktop transport metadata; removed before normalizing a loaded project. */
  __persistedProjectHash?: string;
  __projectSchemaVersion?: number;
  sourceDocuments: SourceDocument[];
  /** Adopted picture-description conversions; legacy projects omit this list. */
  storyVisualConversions?: StoryVisualConversionSnapshot[];
  activeChapterId?: string;
  chapterWorkspaces?: Record<string, ChapterWorkspace>;
  storyDraft?: StoryDraft;
  characters: Character[];
  locations: Location[];
  props: Prop[];
  scenes: Scene[];
  storyboards: Storyboard[];
  sequencePlans: VideoSequencePlan[];
  /** Last explicitly confirmed director parameter snapshot for this project. */
  directorSettingsConfirmedFingerprint?: string;
  directorSettingsConfirmedAt?: number;
  /** Optional instructions for the director/visual AI autofill only, not a generation parameter. */
  directorLookRequirement?: string;
  /** Chapter-owned analysis input; never a generation reference selection. */
  directorLookReferenceAssetId?: string;
  /** Latest explicit editor choices; independent of confirmed generation snapshots. */
  directorLookDraft?: DirectorLookDraft;
  assets: ReferenceAsset[];
  voicePresets?: import('./videoAudioTypes').ProjectVoicePresets;
  generationTasks: GenerationTask[];
  /** Project-owned custom-image composer draft; no image pixels or API credentials. */
  customImageDraft?: CustomImageDraft;
  /** Independent custom-video composer state, isolated from chapter director drafts. */
  customVideoDraft?: CustomVideoDraft;
  /** Independent local post-production; does not enter the paid generation queue. */
  videoWorkbench?: VideoWorkbenchState;
  createdAt: number;
  updatedAt: number;
}

export interface VideoGenerationTask {
  id: string;
  /** Removed from task lists; a terminal source retained for exact continuation lineage. */
  historyOnly?: true;
  /** Added after video tasks shipped; absence still means a legacy video task. */
  kind?: 'video';
  videoJob?: VideoGenerationJob;
  storyboardId: string;
  targetId: string;
  status: 'draft' | 'submitting' | 'submitted' | 'running' | 'succeeded' | 'failed' | 'unknown';
  remoteTaskId?: string;
  requestBody: Record<string, unknown>;
  response?: unknown;
  resultUrl?: string;
  resultAssetId?: string;
  error?: string;
  sequencePlanId?: string;
  segmentId?: string;
  segmentIndex?: number;
  /** Optional durable grouping for one-click long-story video submission. */
  batchId?: string;
  batchLabel?: string;
  batchItemKey?: string;
  /** One-based position in the user's selected batch. */
  batchIndex?: number;
  batchTotal?: number;
  /** Bounded preparation/submission concurrency frozen for this batch. */
  batchConcurrency?: number;
  /** Content-derived identity used to suppress duplicate billable submissions. */
  requestFingerprint?: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * Immutable managed-media locator for an explicitly selected reference image.
 * No pixels, remote URLs, API credentials or live project-asset lookups: the
 * checksum makes replacing a local file fail clearly instead of changing a retry.
 */
export interface ImageReferenceAssetSnapshot {
  id: string;
  name: string;
  type: AssetType;
  role: AssetRole;
  relativePath: string;
  checksum: string;
  managed: true;
  mediaType: 'image';
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  sourceEntityId?: string;
  sourceEntityKind?: 'character' | 'location' | 'prop';
  referenceEntityBinding?: AssetReferenceEntityBinding | null;
  characterReferenceId?: string | null;
  referenceScope?: 'general' | 'nsfw-private-profile';
  nsfwPrivatePart?: NsfwPrivatePart;
}

/** Result assets already own their prompt, requested size and frame metadata;
 * this small complement stores only credential-free execution provenance. */
export interface ImageAssetRegenerationSnapshot {
  version: 1;
  /** Absent keeps the legacy direct-storyboard contract. Custom requests allow zero references. */
  sourceKind?: 'custom';
  model: string;
  imageApiSnapshot: ImageApiExecutionSnapshot;
  referenceAssetSnapshots: ImageReferenceAssetSnapshot[];
  sourceFingerprint?: string;
  regenerationRootTaskId?: string;
  regenerationBaseName?: string;
}

export interface CustomImageRuleSnapshot {
  version: 1;
  id: string;
  name: string;
  ruleVersion: string;
  format: ImagePromptFormat;
  systemPrompt: string;
  outputRules: string;
  negativePrompt?: string;
}

/** Frozen category preset for one story-pose text API conversion. */
export interface PoseStoryPresetSnapshot {
  version: 1;
  id: string;
  name: string;
  presetVersion: string;
  systemPrompt: string;
  outputRules: string;
}

export interface CustomImageInput {
  version: 1;
  userPrompt: string;
  promptMode: 'raw' | 'rules';
  ruleSelection?: CustomImageRuleSnapshot;
  operation?: 'initial' | 'saved-final' | 'reconvert';
  /** Pose plates save as the video image-slot pose reference. */
  poseReference?: boolean;
  /** Story poses ask the text API to write the image prompt from the selected rule set and category preset. */
  poseStory?: boolean;
  posePreset?: PoseStoryPresetSnapshot;
}

export interface CustomImageDraft {
  version: 1;
  userPrompt: string;
  referenceAssetIds: string[];
  sizePreference: ImageOutputSizePreference;
  promptMode: 'raw' | 'rules';
  ruleSetId?: string;
}

export interface ImageGenerationTask extends StoryboardImageFrameMetadata {
  id: string;
  kind: 'image';
  name: string;
  assetKind: 'character' | 'location' | 'prop' | 'grid' | 'storyboard' | 'custom';
  customImageInput?: CustomImageInput;
  /** A returned image may be saved again without repeating the paid generation request. */
  customImageSavePending?: boolean;
  imageVariant: ImageVariant;
  /** Absent for historical tasks; explicit direct mode never invokes the text converter. */
  imageGenerationMode?: 'text-to-image' | 'image-to-image';
  /** Actual frozen image input choice for display, independent of prompt conversion routing. */
  imageInputMode?: 'text-to-image' | 'image-to-image';
  /** Structured private-profile routing metadata; labels are not a safety boundary. */
  referenceScope?: 'general' | 'nsfw-private-profile';
  nsfwPrivatePart?: NsfwPrivatePart;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  /** Local preparation remains visible before a billable image request enters the worker queue. */
  preparationStage?: 'identity' | 'reference' | 'frame-plan' | 'prompt-convert';
  prompt: string;
  negativePrompt?: string;
  width: number;
  height: number;
  /** An explicit workbench size choice; frozen so a retry cannot silently use a workflow default. */
  sizeOverride?: boolean;
  /** Frozen native request encoding; contains no connection details or credentials. */
  resolutionPlan?: ImageResolutionPlan;
  backend: ImageApiConfig['backend'];
  model: string;
  /** Frozen execution parameters; credentials are resolved only from the same saved API connection. */
  imageApiSnapshot?: ImageApiExecutionSnapshot;
  /** Exact image-prompt converter selection used before backend submission. */
  imagePromptRuleSetId?: string;
  imagePromptRuleSetName?: string;
  imagePromptRuleSetVersion?: string;
  imagePromptPresetId?: string;
  imagePromptPresetName?: string;
  imagePromptPresetVersion?: string;
  imagePromptFormat?: ImagePromptFormat;
  sourceEntityId?: string;
  sourceStoryboardId?: string;
  sourceShotId?: string;
  batchId?: string;
  /** Workbench image variations, one separately tracked request per member. */
  batchIndex?: number;
  batchCount?: number;
  seed?: number;
  sourceFingerprint?: string;
  /** The immediate image task from which this manual regeneration was started. */
  regenerationSourceTaskId?: string;
  /** Stable original task identity shared by every regeneration in this family. */
  regenerationRootTaskId?: string;
  /** Original human-readable base name; prevents nested names such as “-2-2”. */
  regenerationBaseName?: string;
  /** Frozen converter input and reference choices, never media pixels or credentials. */
  referenceAssetIds?: string[];
  primaryReferenceAssetIds?: string[];
  /** Exact submitted reference identities and immutable media locations, independent of current assets. */
  referenceAssetSnapshots?: ImageReferenceAssetSnapshot[];
  conversionSource?: string;
  /** Frozen identity/world evidence for AI conversion only, never final prompt text. */
  conversionIdentityContext?: string;
  converterSystemPrompt?: string;
  bindingWarning?: string;
  /** Accepted RunningHub task id. Later queries and restarts use this id and do not submit again. */
  remoteTaskId?: string;
  resultUrl?: string;
  resultAssetId?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AutofillGenerationTask {
  id: string;
  kind: 'autofill';
  name: string;
  assetKind: 'character' | 'location' | 'prop' | 'grid';
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  requestedFields: string[];
  sourceEntityId?: string;
  customRequirement?: string;
  model: string;
  result?: Record<string, string>;
  bindingWarning?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ImagePromptReverseResult {
  prompt: string;
  characters: string;
  objects: string;
  scene: string;
  style: string;
  composition?: string;
  lighting?: string;
  colors?: string;
  readableText?: string;
  keyPoints?: string;
  avoid?: string;
  uncertainties?: string;
  adjustmentSuggestions?: string;
}

/** Project-shared text analysis; owns its exact original independently of the asset library. */
export interface ImagePromptReverseTask {
  id: string;
  kind: 'image-prompt-reverse';
  name: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  referenceAssetId: string;
  referenceAssetSnapshots: ImageReferenceAssetSnapshot[];
  customRequirement?: string;
  model: string;
  preparationStage?: 'reference';
  width?: number;
  height?: number;
  result?: ImagePromptReverseResult;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export type GenerationTask = VideoGenerationTask | ImageGenerationTask | AutofillGenerationTask | ImagePromptReverseTask;

export interface TextApiConfig {
  enabled: boolean;
  provider: 'openai_compatible' | 'gemini' | 'claude' | 'deepseek';
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  vision: boolean;
}

export interface VisionApiConfig extends TextApiConfig {
  enabled: boolean;
}

export interface ComfyUIWorkflowPreset {
  id: string;
  name: string;
  workflowJson: string;
  createdAt: number;
  updatedAt: number;
}

export interface ImageApiConfig {
  enabled: boolean;
  backend: 'openai' | 'sd_webui' | 'comfyui' | 'novelai' | 'runninghub';
  baseUrl: string;
  apiKey: string;
  model: string;
  /** Automatic transport inference, with an optional manual override. */
  imageProtocol?: ImageProtocolSetting;
  /** In-memory only: preserve a saved task's resolved transport on retry. */
  imageProtocolRuntime?: ResolvedImageProtocol;
  imageResolutionProfile?: 'auto' | 'pixel-long-edge' | 'gpt-image-legacy' | 'gpt-image-modern' | 'gemini-k' | 'gemini-1k' | 'grok-k';
  imageSupportedResolutions?: Array<'1K' | '2K' | '4K'>;
  imagePixelStep?: number;
  /** Legacy/current mirror of the selected ComfyUI workflow. */
  workflowJson?: string;
  comfyuiPathMode?: 'preset' | 'custom';
  comfyuiPromptPath?: string;
  comfyuiWorkflows?: ComfyUIWorkflowPreset[];
  activeComfyuiWorkflowId?: string | null;
  /** Independent cloud image workflow library; video settings remain separate. */
  runningHubWorkflows?: RunningHubVideoWorkflow[];
  activeRunningHubWorkflowId?: string | null;
}

export interface ImageApiExecutionSnapshot {
  version: 1;
  /** null means the current API configuration was used without a saved profile. */
  profileId: string | null;
  /** Digests only: URLs and workflows can contain embedded credentials. */
  connectionFingerprint: string;
  executionFingerprint: string;
  /** Non-secret execution fact; older snapshots retain their former transport. */
  resolvedImageProtocol?: ResolvedImageProtocol;
  config: Pick<ImageApiConfig, 'enabled' | 'backend' | 'model'>;
}

export interface VideoTaskApiConfig {
  enabled: boolean;
  /** Generic video service address; legacy explicit endpoints remain supported. */
  baseUrl?: string;
  endpoint: string;
  statusEndpointTemplate: string;
  apiKey: string;
  authHeader: string;
  authScheme: string;
  taskIdPath: string;
  statusPath: string;
  resultUrlPath: string;
  provider?: 'generic' | 'minimax' | 'minimax_h3' | 'runninghub' | 'rhtv_web' | 'rh_web';
  rhtvMode?: 'text' | 'first' | 'first_last' | 'reference';
  rhtvDuration?: number;
  rhtvResolution?: string;
  rhtvAspectRatio?: string;
  /** Frozen RH web-page form. The browser window uses this; it is not an API key request. */
  rhWebAccountId?: string;
  rhWebPageUrl?: string;
  rhWebInstance?: string;
  rhWebFields?: RunningHubWebField[];
  model?: string;
  /** Read-only upstream UI metadata; excluded from execution and credential identities. */
  parameterCapabilities?: import('./videoApiCapabilityTypes').VideoApiParameterCapabilities;
  /** RunningHub AI 应用 ID；仅 provider 为 runninghub 时使用。 */
  runningHubAppId?: string;
  /** Prefer final video outputs from these cloud node IDs; never pick image previews. */
  runningHubOutputNodeIds?: string[];
  /** Ordered image-slot capacity; individual submissions may use fewer slots. */
  runningHubImageRoles?: ReferenceRole[];
  /** Local H3 consumer order; never submitted as a cloud node override. */
  runningHubH3ReferenceImages?: import('./h3ReferenceImageOrder').H3CompiledReferenceImageOrder[];
  runningHubMappedFields?: Array<{ nodeId: string; fieldName: string; kind: 'prompt' | 'image' | 'audio' | 'video' | 'image-count' | 'parameter'; imageIndex?: number; audioIndex?: number; videoIndex?: number; emptyValue?: '' | 'None' | 'example.png'; imageCountMode?: 'prefix'; imageCountSource?: 'explicit' | 'verified-app'; parameter?: string; originalValue?: unknown }>;
  /** Local controls for mapped parameters; never included in the cloud request body. */
  runningHubParameterControls?: Record<string, RunningHubVideoFieldControl>;
  /** JSON placeholders: {{prompt}}, {{model}}, {{images}}, {{first_image}}, {{last_image}}, {{parameters}}. */
  requestTemplate?: string;
  progressPath?: string;
  errorPath?: string;
  fileIdPath?: string;
  fileEndpointTemplate?: string;
  fileUrlPath?: string;
  cancelEndpointTemplate?: string;
  cancelMethod?: 'POST' | 'DELETE';
  /** Optional multipart image-upload endpoint; absent uses data URLs. */
  imageUploadEndpoint?: string;
  /** Explicit generic multipart video upload; absent custom templates receive the captured data URL. */
  videoUploadEndpoint?: string;
  videoUploadField?: string;
  videoUploadUrlPath?: string;
  imageUploadField?: string;
  imageUploadUrlPath?: string;
}

export interface ApiCredentialEntry {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  createdAt: number;
  updatedAt: number;
}

export interface SavedApiProfileMeta {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export type TextApiProfile = TextApiConfig & SavedApiProfileMeta;
export type VisionApiProfile = VisionApiConfig & SavedApiProfileMeta;
export type ImageApiProfile = ImageApiConfig & SavedApiProfileMeta;

export interface AppSettings {
  textApi: TextApiConfig;
  visionApi: VisionApiConfig;
  imageApi: ImageApiConfig;
  videoTaskApi: VideoTaskApiConfig;
  videoBackend?: VideoGenerationBackend;
  videoSource?: VideoGenerationSource;
    /** Shared preference; each frozen connection enforces this limit across its single and batch tasks. */
  videoExecutionMode?: 'queue' | 'concurrent';
  videoExecutionConcurrency?: number;
  runningHubVideo?: RunningHubVideoConfig;
  runningHubWeb?: RunningHubWebConfig;
  comfyuiVideo?: ComfyVideoConfig;
  videoApiProfiles?: VideoApiProfile[];
  activeVideoApiProfileId?: string | null;
  apiCredentialBook: ApiCredentialEntry[];
  textApiProfiles: TextApiProfile[];
  visionApiProfiles: VisionApiProfile[];
  imageApiProfiles: ImageApiProfile[];
  activeTextApiProfileId: string | null;
  activeVisionApiProfileId: string | null;
  activeImageApiProfileId: string | null;
  /** Private workbench override only. Null/absent follows the normal image API setting. */
  privateImageApiProfileId?: string | null;
  /** Custom-image workbench override only. Null/absent follows the normal image API setting. */
  customImageApiProfileId?: string | null;
  /** Pose-image workbench override only. Null/absent follows the normal image API setting. */
  poseImageApiProfileId?: string | null;
  /** Explicit pose-image rule. Null/absent uses the rule recommended for the selected API. */
  poseImagePromptRuleSetId?: string | null;
  /** Explicit pose-image category preset. Null/absent uses a preset compatible with the selected rule. */
  poseImagePromptPresetId?: string | null;
  /** Last explicit image rule choice for each generation backend. */
  imagePromptRuleSetIdByBackend: Partial<Record<ImageApiConfig['backend'], string>>;
  /** Private-image rule choices are kept separate from ordinary generation. */
  privateImagePromptRuleSetIdByBackend: Partial<Record<ImageApiConfig['backend'], string>>;
  /** Last explicit image category preset choice for each asset kind. */
  imagePromptPresetIdByAssetKind: Partial<Record<ImagePromptAssetKind, string>>;
  /** Independent, persisted ordinary/private output-size choices. */
  imageOutputSizes?: ImageOutputSizePreferences;
  /** Shared by storyboard-image entry points; independent of ordinary/private reference images. */
  storyboardImageOutputSize?: StoryboardImageOutputSizePreference;
  defaultRuleSetId: string;
  defaultStoryExpansionPresetId: string;
  defaultStylePresetId: string;
  defaultDurationPreset: DurationPreset;
  defaultDurationSec: number;
  defaultShotMode: ShotMode;
  defaultShotCount: number;
  assetFilter: ReferenceMediaType | 'all';
  autoBackup: boolean;
  restorePointLimit: number;
  /** "ink" is a legacy light appearance, normalized when old settings are read. */
  theme: 'ink' | import('./appTheme').AppColorMode;
  themeColor?: import('./appTheme').AppColorTheme;
  /** Global renderer font scale. 100 keeps the original typography size. */
  uiFontScalePercent: number;
}

export interface RuleSet {
  id: string;
  name: string;
  description: string;
  mode: 'timeline' | 'custom';
  baseRules: string;
  continuityRules: string;
  outputRules: string;
  enabled: boolean;
  version: string;
  updatedAt: number;
}

export interface ConverterPreset {
  id: string;
  name: string;
  workflow: ConverterWorkflow;
  inputMode: InputMode | 'all';
  scope?: 'video' | 'reference-video' | 'grid-image' | 'character-image' | 'location-image' | 'prop-image';
  systemPrompt: string;
  outputRules: string;
  enabled: boolean;
  version: string;
  updatedAt: number;
}

export interface StoryExpansionPreset {
  id: string;
  name: string;
  systemPrompt: string;
  outputRules: string;
  enabled: boolean;
  version: string;
  updatedAt: number;
}

export interface StylePreset {
  id: string;
  name: string;
  category: string;
  visual: string;
  camera: string;
  lighting: string;
  sound: string;
  updatedAt: number;
}

export interface AppState {
  /** Persistent state schema. Current value is maintained by storage migration. */
  schemaVersion: number;
  project: Project;
  /** All projects kept in the local project library, including the active one. */
  projects: Project[];
  /** ID of the project currently shown in the workspace. */
  activeProjectId: string;
  settings: AppSettings;
  /** Complete user-editable image prompt rule and category-preset library. */
  imagePromptRules: ImagePromptRulesState;
  ruleSets: RuleSet[];
  converterPresets: ConverterPreset[];
  storyExpansionPresets: StoryExpansionPreset[];
  stylePresets: StylePreset[];
}

export interface ShotRecommendation {
  count: number;
  min: number;
  max: number;
  reason: string;
  breakdown: string[];
}

export interface PromptValidationReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
}
