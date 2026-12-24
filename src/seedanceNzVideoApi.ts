import type { VideoTaskApiConfig } from './types';
import type { VideoApiModelParameterCapabilities } from './videoApiCapabilityTypes';
import type { VideoGenerationDraft } from './videoGenerationTypes';
import { videoReferenceSlotIndex } from './videoReferenceSlots';
import { nestedValue, normalizeVideoTaskStatus } from './videoTasks';

/** Documented gateway host. Recognition uses the address the user already typed. */
export const seedanceNzHostname = 'api.seedance.nz';
export const seedanceNzUserAgent = 'LianhuaVideoDirector';

type SeedanceNzConfig = Partial<Pick<VideoTaskApiConfig, 'provider' | 'baseUrl' | 'endpoint' | 'requestTemplate' | 'model'>>;
type SeedanceNzRoute = 'minimax-h3' | 'videos' | 'generations';
type VideosMedia = 'text' | 'frames' | 'multi' | 'plain';

const generationPrefixes = ['wan-', 'kling-', 'hailuo-', 'magi-', 'pixverse-', 'happywan-', 'happyhorse-', 'vivix-', 'flux-3', 'minimax-h3-comfyui-', 'zhenzhen/motion-video'];

const configuredAddress = (config: SeedanceNzConfig): URL | undefined => {
  const raw = (config.baseUrl || config.endpoint || '').trim();
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    return /^https?:$/u.test(url.protocol) ? url : undefined;
  } catch { return undefined; }
};

export const isSeedanceNzVideoApi = (config?: SeedanceNzConfig): boolean => {
  if (!config || (config.provider && config.provider !== 'generic') || config.requestTemplate?.trim()) return false;
  return configuredAddress(config)?.hostname.toLowerCase() === seedanceNzHostname;
};

/** Three documented video paths on one host. The model id selects the path. */
export const seedanceNzVideoRoute = (model = ''): SeedanceNzRoute => {
  const id = model.trim();
  if (id === 'MiniMax-H3') return 'minimax-h3';
  const lower = id.toLowerCase();
  if (lower === 'animate-motion-transfer' || generationPrefixes.some((prefix) => lower.startsWith(prefix))) return 'generations';
  return 'videos';
};

const originOf = (config: SeedanceNzConfig): string => {
  const url = configuredAddress(config);
  if (!url || url.hostname.toLowerCase() !== seedanceNzHostname) throw new Error('视频地址不是 api.seedance.nz。');
  return url.origin;
};

export const seedanceNzSubmitUrl = (config: SeedanceNzConfig): string => {
  const origin = originOf(config);
  const route = seedanceNzVideoRoute(config.model);
  if (route === 'minimax-h3') return `${origin}/v2/video_generation`;
  if (route === 'generations') return `${origin}/v1/video/generations`;
  return `${origin}/v1/videos`;
};

export const seedanceNzStatusTemplate = (config: SeedanceNzConfig): string => {
  const origin = originOf(config);
  const route = seedanceNzVideoRoute(config.model);
  if (route === 'minimax-h3') return `${origin}/v2/query/video_generation/{id}`;
  if (route === 'generations') return `${origin}/v1/video/generations/{id}`;
  return `${origin}/v1/videos/{id}`;
};

export const seedanceNzUploadUrl = (config: SeedanceNzConfig): string => `${originOf(config)}/v1/files/upload`;

/** Slot counts follow the model id's documented input, so the existing pickers can offer them. */
export const seedanceNzMediaCapacity = (model = ''): { images: number; audios: number; videos: number } => {
  const id = model.trim().toLowerCase();
  const route = seedanceNzVideoRoute(model);
  if (route === 'minimax-h3' || /^minimax-h3-ow-/iu.test(id)) return { images: 9, audios: 3, videos: 3 };
  if (id === 'animate-motion-transfer') return { images: 1, audios: 0, videos: 1 };
  if (/-t2v$/iu.test(id)) return { images: 0, audios: 0, videos: 0 };
  if (/-i2v$/iu.test(id)) return { images: 2, audios: 0, videos: 0 };
  if (route === 'videos' && /-multi$/iu.test(id)) {
    if (/seedance-2\.5-(?:global-)?standard-/iu.test(id)) return { images: 30, audios: 10, videos: 10 };
    if (/seedance-2\.5-(?:global-)?flash-/iu.test(id)) return { images: 10, audios: 5, videos: 5 };
    return { images: 9, audios: 3, videos: 3 };
  }
  if (route === 'videos') return { images: 0, audios: 0, videos: 0 };
  if (/^minimax-h3-comfyui-/iu.test(id)) return { images: 9, audios: 3, videos: 3 };
  if (/-r2v$/iu.test(id) || /-multi$/iu.test(id)) return { images: 10, audios: 5, videos: 5 };
  return { images: 9, audios: 3, videos: 3 };
};

export const seedanceNzAcceptsReferenceAudio = (config?: SeedanceNzConfig): boolean =>
  Boolean(config && isSeedanceNzVideoApi(config) && seedanceNzMediaCapacity(config.model).audios > 0);

/** Signed object-storage links are downloaded without the API credential. */
export const seedanceNzAuthorizeDownload = (resultUrl: string, apiOrigin: string): boolean => {
  try {
    const url = new URL(resultUrl);
    const api = new URL(apiOrigin);
    if (url.origin !== api.origin) return false;
    if (/[?&](?:X-Tos-Signature|q-sign-algorithm|X-Amz-Signature)=/iu.test(url.search)) return false;
    return /^\/v[12]\//u.test(url.pathname);
  } catch { return false; }
};

const publicUrl = (value: string | undefined): string => typeof value === 'string' ? value.trim() : '';

const control = (options: string[], restricted: boolean): VideoApiModelParameterCapabilities['controls'][keyof VideoApiModelParameterCapabilities['controls']] => ({
  kind: 'select', options, restricted, source: 'models',
});

/** Only a model id named in the site document gets an image count. A missing count is not zero. */
const seedanceNzDocumentedImageCount = (model: string): number | undefined => {
  const id = model.trim().toLowerCase();
  const route = seedanceNzVideoRoute(model);
  if (route === 'minimax-h3' || /^minimax-h3-ow-/iu.test(id) || id === 'animate-motion-transfer' || /-(?:t2v|i2v|multi|r2v)$/iu.test(id) || route === 'generations') {
    return seedanceNzMediaCapacity(model).images;
  }
  return undefined;
};

/** Documented limits for the model id. This site's model list does not include them. */
export const seedanceNzModelParameters = (model: string): VideoApiModelParameterCapabilities => {
  const id = model.trim().toLowerCase();
  const route = seedanceNzVideoRoute(model);
  const images = seedanceNzDocumentedImageCount(model);
  let duration = { min: 3, max: 15, defaultValue: 5, step: 1 };
  let ratios = ['16:9', '9:16', '1:1', '4:3', '3:4'];
  let resolutions = ['480p', '720p', '1080p'];
  let restricted = false;
  if (route === 'minimax-h3' || /^minimax-h3-ow-/iu.test(id)) {
    duration = { min: 4, max: 15, defaultValue: 6, step: 1 };
    ratios = ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9'];
    resolutions = ['480P', '768P', '1080P'];
    restricted = true;
  } else if (id === 'minimax-h3-comfyui-max') {
    duration = { min: 3, max: 15, defaultValue: 5, step: 1 };
    ratios = ['16:9', '9:16'];
    resolutions = ['480p', '608p', '768p', '896p', '1088p', '1280p', '1440p'];
    restricted = true;
  } else if (/^minimax-h3-comfyui-/iu.test(id)) {
    duration = { min: 3, max: 15, defaultValue: 5, step: 1 };
    ratios = ['16:9', '9:16'];
    resolutions = ['480p', '608p', '672p', '768p', '896p', '1088p', '1280p', '1440p'];
  } else if (/seedance-2\.5-/iu.test(id)) {
    duration = { min: 4, max: 30, defaultValue: 5, step: 1 };
    resolutions = ['480p', '720p', '1080p', '2k', '4k'];
    restricted = true;
  } else if (/seedance-2\.0-/iu.test(id)) {
    duration = { min: 4, max: 15, defaultValue: 5, step: 1 };
    resolutions = ['480p', '720p', '1080p'];
    restricted = true;
  }
  return {
    controls: {
      duration: { kind: 'number', min: duration.min, max: duration.max, step: duration.step, source: 'models' },
      aspect_ratio: control(ratios, restricted),
      resolution: control(resolutions, restricted),
    },
    defaults: { duration: duration.defaultValue, aspect_ratio: ratios[0], resolution: resolutions[0] },
    ...(images !== undefined ? { imageReferences: { maxCount: images, source: 'models' as const, field: 'images' } } : {}),
  };
};

const secondsOf = (parameters: Record<string, unknown>): string | undefined => {
  const value = parameters.seconds ?? parameters.duration;
  if (value == null || value === '') return undefined;
  return String(value);
};

const textOf = (parameters: Record<string, unknown>, key: string): string | undefined => {
  const value = parameters[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
};

const videosMedia = (model: string): VideosMedia => {
  if (/-t2v$/iu.test(model)) return 'text';
  if (/-i2v$/iu.test(model)) return 'frames';
  if (/-multi$/iu.test(model)) return 'multi';
  return 'plain';
};

const generationsMedia = (model: string): 'text' | 'frames' | 'motion' | 'reference' => {
  if (model.trim().toLowerCase() === 'animate-motion-transfer') return 'motion';
  if (/-t2v$/iu.test(model)) return 'text';
  if (/-i2v$/iu.test(model)) return 'frames';
  return 'reference';
};

const frameImages = (draft: VideoGenerationDraft, images: string[]): string[] => {
  const firstIndex = draft.references.findIndex((reference) => reference.role === 'first-frame');
  const lastIndex = draft.references.findIndex((reference) => reference.role === 'last-frame');
  const framed = [firstIndex >= 0 ? publicUrl(images[firstIndex]) : '', lastIndex >= 0 ? publicUrl(images[lastIndex]) : ''].filter(Boolean);
  return framed.length ? framed : orderedImages(draft, images);
};

const orderedImages = (draft: VideoGenerationDraft, images: string[]): string[] => draft.references
  .map((reference, index) => ({ index, url: publicUrl(images[index]) }))
  .sort((left, right) => videoReferenceSlotIndex(draft.references[left.index], left.index) - videoReferenceSlotIndex(draft.references[right.index], right.index))
  .filter((entry) => entry.url)
  .map((entry) => entry.url);

const orderedMedia = (values: string[], slots: Array<{ slotIndex?: number }>): string[] => values
  .map((url, index) => ({ url: publicUrl(url), slot: slots[index]?.slotIndex ?? index }))
  .sort((left, right) => left.slot - right.slot)
  .map((entry) => entry.url)
  .filter(Boolean);

const metadataOf = (parameters: Record<string, unknown>, includeRatio: boolean): Record<string, unknown> | undefined => {
  const resolution = textOf(parameters, 'resolution');
  const ratio = includeRatio ? textOf(parameters, 'ratio') || textOf(parameters, 'aspect_ratio') : undefined;
  const metadata = { ...(resolution ? { resolution } : {}), ...(ratio ? { ratio } : {}) };
  return Object.keys(metadata).length ? metadata : undefined;
};

/** JSON body for /v1/videos and /v1/video/generations. MiniMax-H3 reuses the existing v2 builder. */
export const buildSeedanceNzVideoApiBody = (
  config: Pick<VideoTaskApiConfig, 'model'>,
  draft: VideoGenerationDraft,
  images: string[],
  audios: string[] = [],
  videos: string[] = [],
): Record<string, unknown> => {
  const model = config.model?.trim() || '';
  const route = seedanceNzVideoRoute(model);
  const media = route === 'generations' ? generationsMedia(model) : videosMedia(model);
  const prompt = draft.prompt;
  const seconds = secondsOf(draft.parameters);
  const includeRatio = media !== 'frames' || route === 'videos';
  const metadata = metadataOf(draft.parameters, includeRatio) || {};
  const body: Record<string, unknown> = { model, ...(prompt.trim() || media !== 'motion' ? { prompt } : {}), ...(seconds != null ? { seconds } : {}) };
  if (media === 'frames') body.images = frameImages(draft, images);
  if (media === 'multi') {
    metadata.content = [
      ...orderedImages(draft, images).map((url) => ({ type: 'image_url', image_url: { url } })),
      ...orderedMedia(videos, draft.videoReferences || []).map((url) => ({ type: 'video_url', video_url: { url } })),
      ...orderedMedia(audios, draft.audioReferences || []).map((url) => ({ type: 'audio_url', audio_url: { url } })),
    ];
  }
  if (media === 'reference' || media === 'motion' || media === 'text' || media === 'plain') {
    const pictureUrls = orderedImages(draft, images);
    if (pictureUrls.length) body.images = pictureUrls;
    const videoUrls = orderedMedia(videos, draft.videoReferences || []);
    const audioUrls = orderedMedia(audios, draft.audioReferences || []);
    if (videoUrls.length) metadata.video_url = videoUrls;
    if (audioUrls.length) metadata.audio_urls = audioUrls;
  }
  if (Object.keys(metadata).length) body.metadata = metadata;
  return body;
};

const firstText = (body: unknown, paths: string[]): string => {
  for (const path of paths) {
    const value = nestedValue(body, path);
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
};

export const parseSeedanceNzVideoResult = (body: unknown, config: Pick<VideoTaskApiConfig, 'model' | 'baseUrl' | 'endpoint'>) => {
  const route = seedanceNzVideoRoute(config.model);
  const remoteTaskId = firstText(body, route === 'minimax-h3'
    ? ['task.id', 'task_id', 'id']
    : ['id', 'task_id', 'data.id', 'data.task_id']);
  const rawStatus = firstText(body, route === 'minimax-h3'
    ? ['task.status', 'status']
    : ['data.status', 'status', 'task.status']);
  let status = normalizeVideoTaskStatus(rawStatus);
  if (/^failure$/iu.test(rawStatus)) status = 'failed';
  if (/^not_start$/iu.test(rawStatus)) status = 'submitted';
  const progress = readSeedanceNzProgress(body);
  const resultUrl = firstText(body, route === 'minimax-h3'
    ? ['task.content.url']
    : route === 'generations'
      ? ['data.result_url', 'metadata.url', 'data.data.content.video_url']
      : ['metadata.url', 'url']);
  let resolved = /^https?:\/\//iu.test(resultUrl) ? resultUrl : '';
  if (!resolved && route === 'videos' && status === 'succeeded' && remoteTaskId) {
    try { resolved = `${originOf(config)}/v1/videos/${encodeURIComponent(remoteTaskId)}/content`; } catch { resolved = ''; }
  }
  if (resolved && status === 'unknown') status = 'succeeded';
  const error = firstText(body, ['error.message', 'data.error.message', 'task.error.message', 'data.error', 'message', 'data.fail_reason']);
  const phase = status === 'running' ? '生成中' : status === 'submitted' ? '排队中' : status === 'succeeded' ? '已完成' : '';
  return {
    remoteTaskId,
    status: status === 'draft' || status === 'submitting' ? 'unknown' as const : status,
    ...(resolved ? { resultUrl: resolved } : {}),
    ...(progress !== undefined ? { progress } : {}),
    message: status === 'failed' ? error || '视频接口报告任务失败'
      : phase && progress !== undefined ? `${phase} ${Math.round(progress)}%`
      : phase || (rawStatus ? `接口状态：${rawStatus}` : '等待接口返回任务状态'),
  };
};

const readSeedanceNzProgress = (body: unknown): number | undefined => {
  for (const path of ['data.progress', 'progress', 'task.progress', 'metadata.progress']) {
    const value = nestedValue(body, path);
    const numeric = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.trim().replace(/%$/u, '')) : Number.NaN;
    if (Number.isFinite(numeric)) return Math.max(0, Math.min(100, numeric));
  }
  return undefined;
};

/** The site history panel treats a reported 0–30 or exactly 50 as a placeholder.
 *  Video tasks then follow 90 × (1 − e^(−elapsed / 5 min)), capped by that curve.
 *  Any other percent is kept, and may rise by at most 15 toward the same curve. */
const seedanceNzVideoProgressPace = { paceMs: 300_000, cap: 90 };

export const seedanceNzDisplayedProgress = (reported: number, startedAtMs: number | undefined, nowMs: number): number => {
  const rounded = Math.min(99, Math.max(0, Math.round(Number.isFinite(reported) ? reported : 0)));
  if (typeof startedAtMs !== 'number' || !Number.isFinite(startedAtMs) || startedAtMs <= 0 || !Number.isFinite(nowMs)) return rounded;
  const elapsed = Math.max(0, nowMs - startedAtMs);
  const curve = Math.round(seedanceNzVideoProgressPace.cap * (1 - Math.exp(-elapsed / seedanceNzVideoProgressPace.paceMs)));
  return rounded <= 30 || rounded === 50 ? curve : Math.max(rounded, Math.min(curve, rounded + 15));
};

export const seedanceNzProgressMessage = (message: string, reported: number, displayed: number): string => {
  const from = `${Math.round(reported)}%`;
  const to = `${Math.round(displayed)}%`;
  if (from === to) return message;
  for (const prefix of ['生成中 ', '排队中 ']) {
    if (message === `${prefix}${from}`) return `${prefix}${to}`;
  }
  return message;
};

type UploadRequest = (payload: {
  url: string;
  method: 'POST';
  headers: Record<string, string>;
  multipart: { files: Array<{ fieldName: string; fileName: string; dataUrl: string }> };
}) => Promise<unknown>;

export async function uploadSeedanceNzFile(
  config: SeedanceNzConfig,
  dataUrl: string,
  fileName: string,
  headers: Record<string, string>,
  request: UploadRequest,
): Promise<string> {
  const outbound: Record<string, string> = { ...headers, 'User-Agent': headers['User-Agent'] || seedanceNzUserAgent };
  delete outbound['Content-Type'];
  delete outbound['content-type'];
  const body = await request({
    url: seedanceNzUploadUrl(config),
    method: 'POST',
    headers: outbound,
    multipart: { files: [{ fieldName: 'file', fileName: fileName || 'reference.bin', dataUrl }] },
  });
  const url = nestedValue(body, 'url');
  if (typeof url !== 'string' || !/^https?:\/\//iu.test(url)) throw new Error('参考素材上传未返回可用地址，尚未提交视频。');
  return url;
}
