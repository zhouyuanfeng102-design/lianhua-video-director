import type { VideoTaskApiConfig } from './types';
import type { VideoApiModelParameterCapabilities } from './videoApiCapabilityTypes';
import type { VideoGenerationDraft, VideoGenerationStage } from './videoGenerationTypes';
import { videoReferenceSlotIndex } from './videoReferenceSlots';
import { nestedValue } from './videoTasks';

/** Heizhu / 黑猪 media gateway. The site documents this host as its base URL. */
export const heizhuHostname = 'api.lk888.ai';

type HeizhuConfig = Partial<Pick<VideoTaskApiConfig, 'provider' | 'baseUrl' | 'endpoint' | 'requestTemplate' | 'model'>>;
type JsonRecord = Record<string, unknown>;

const record = (value: unknown): value is JsonRecord => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): string => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';

const configuredAddress = (config: HeizhuConfig): URL | undefined => {
  const raw = (config.baseUrl || config.endpoint || '').trim();
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    return /^https?:$/u.test(url.protocol) ? url : undefined;
  } catch { return undefined; }
};

/** The built-in adapter applies only when the user has not written their own request template. */
export const isHeizhuVideoApi = (config?: HeizhuConfig): boolean => {
  if (!config || (config.provider && config.provider !== 'generic') || config.requestTemplate?.trim()) return false;
  const url = configuredAddress(config);
  if (!url) return false;
  const host = url.hostname.toLowerCase();
  return host === heizhuHostname || host.endsWith(`.${heizhuHostname}`);
};

const originOf = (config: HeizhuConfig): string => {
  const url = configuredAddress(config);
  if (!url || !isHeizhuVideoApi(config)) throw new Error('视频地址不是黑猪 api.lk888.ai。');
  return url.origin;
};

export const heizhuSubmitUrl = (config: HeizhuConfig): string => `${originOf(config)}/v1/media/generate`;
export const heizhuStatusTemplate = (config: HeizhuConfig): string => `${originOf(config)}/v1/media/status?task_id={id}`;

/** Public model pages. These do not use the generation key. */
export const heizhuVideoModelListUrl = (config: HeizhuConfig): string => {
  const url = new URL('/gongkai/apidoc/moxing-liebiao', originOf(config));
  url.searchParams.set('domain', 'heizhu.ai');
  return url.toString();
};

export const heizhuModelDocumentUrl = (config: HeizhuConfig, model: string): string => {
  const url = new URL('/gongkai/apidoc/moxing-xiangqing', originOf(config));
  url.searchParams.set('mingcheng', model.trim());
  url.searchParams.set('yeqian', 'minimax,gk_video');
  url.searchParams.set('domain', 'heizhu.ai');
  return url.toString();
};

const abortError = (): Error => Object.assign(new Error('已取消读取模型参数。'), { name: 'AbortError' });

/** Same-origin public JSON. A generation key is not sent to the documentation endpoint. */
export async function fetchHeizhuPublicJson(url: string, signal?: AbortSignal): Promise<unknown> {
  if (signal?.aborted) throw abortError();
  const desktop = typeof window !== 'undefined' ? window.lianhuaDesktop : undefined;
  const requestId = `heizhu-doc-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  const headers = { Accept: 'application/json' };
  const controller = new AbortController();
  const response = await new Promise<{ status: number; body: string }>((resolve, reject) => {
    let settled = false;
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      action();
    };
    const cancel = () => {
      controller.abort();
      try { void desktop?.cancelModelRequest?.(requestId).catch(() => undefined); } catch { /* Local cancellation still settles. */ }
    };
    const onAbort = () => finish(() => { cancel(); reject(abortError()); });
    const timer = setTimeout(() => finish(() => { cancel(); reject(new Error('读取黑猪模型参数超时，请检查 API 地址与网络后重试。')); }), 20_000);
    signal?.addEventListener('abort', onAbort, { once: true });
    if (signal?.aborted) { onAbort(); return; }
    const perform = async () => {
      if (desktop?.request) return desktop.request({ requestId, url, method: 'GET', headers, responseType: 'text', redirect: 'error' });
      const fetched = await fetch(url, { method: 'GET', headers, signal: controller.signal, credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer' });
      return { status: fetched.status, body: await fetched.text() };
    };
    void perform().then((result) => finish(() => resolve(result)), () => finish(() => reject(new Error('读取黑猪模型参数失败，请检查 API 地址与网络。'))));
  });
  if (signal?.aborted) throw abortError();
  let body: unknown;
  try { body = JSON.parse(response.body); } catch { throw new Error(`读取黑猪模型参数失败：接口没有返回有效 JSON（HTTP ${response.status}）。`); }
  if (response.status < 200 || response.status >= 300) {
    const detail = text(nestedValue(body, 'msg') || nestedValue(body, 'message'));
    throw new Error(`读取黑猪模型参数失败：HTTP ${response.status}${detail ? `，${detail}` : ''}`);
  }
  return body;
}

export const parseHeizhuVideoModelIds = (body: unknown): string[] => {
  const data = record(body) && record(body.data) ? body.data : body;
  const entries = record(data) && Array.isArray(data.video) ? data.video : [];
  return [...new Set(entries.map((entry) => record(entry) ? text(entry.mingcheng) : '').filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
};

const documentData = (body: unknown): JsonRecord => record(body) && record(body.data) ? body.data : record(body) ? body : {};

const optionValues = (field: JsonRecord): string[] => {
  if (!Array.isArray(field.xuanxiang)) return [];
  return [...new Set(field.xuanxiang.map((option) => record(option) ? text(option.zhi) : '').filter(Boolean))].slice(0, 64);
};

const parameterKey = (name: string): 'duration' | 'aspect_ratio' | 'resolution' | undefined => {
  if (name === 'duration' || name === 'seconds') return 'duration';
  if (name === 'aspect_ratio' || name === 'ratio') return 'aspect_ratio';
  if (name === 'resolution') return 'resolution';
  return undefined;
};

const preferredDefault = (key: 'duration' | 'aspect_ratio' | 'resolution', options: string[]): string => {
  const preferred = key === 'duration' ? '5' : key === 'resolution' ? '768P' : 'adaptive';
  return options.find((option) => option.toLowerCase() === preferred.toLowerCase()) || options[0];
};

/** Map one public model page onto the duration, ratio, resolution and image-slot controls. */
export const heizhuModelParameters = (body: unknown, model: string): VideoApiModelParameterCapabilities => {
  const data = documentData(body);
  const fields = Array.isArray(data.canshu) ? data.canshu.filter(record) : [];
  const controls: VideoApiModelParameterCapabilities['controls'] = {};
  const defaults: VideoApiModelParameterCapabilities['defaults'] = {};
  for (const field of fields) {
    const key = parameterKey(text(field.mingcheng));
    if (!key || field.leixing !== 'enum') continue;
    const options = optionValues(field);
    if (!options.length) continue;
    controls[key] = {
      kind: 'select', options, restricted: true, source: 'models',
      ...(field.bixian === true ? { required: true } : {}),
      ...(text(field.miaoshu) ? { description: text(field.miaoshu).slice(0, 1000) } : {}),
    };
    defaults[key] = preferredDefault(key, options);
  }
  const imageFields = fields.filter((field) => field.leixing === 'upload' && !/video|audio/iu.test(text(field.mingcheng)));
  const counts = imageFields.map((field) => Number(field.max_shu_liang)).filter((count) => Number.isSafeInteger(count) && count >= 0);
  const maxCount = counts.length ? Math.max(...counts) : undefined;
  const imageField = imageFields.find((field) => text(field.mingcheng) === 'image_url') || imageFields[0];
  const returnedName = text(data.mingcheng);
  return {
    controls,
    defaults,
    ...(maxCount !== undefined ? { imageReferences: { maxCount, source: 'models' as const, ...(imageField ? { field: text(imageField.mingcheng) } : {}) } } : {}),
    ...(returnedName && returnedName !== model ? { aliases: [returnedName] } : {}),
  };
};

/** Documented MiniMax H3 slot counts. Other models wait for their own model page. */
export const heizhuMediaCapacity = (model = ''): { images: number; audios: number; videos: number } => (
  model.trim().toLowerCase() === 'minimax-h3' ? { images: 9, audios: 3, videos: 3 } : { images: 0, audios: 0, videos: 0 }
);

const knownToken = (value: unknown, options: string[]): string | undefined => {
  const token = text(value);
  if (!token) return undefined;
  return options.find((option) => option.toLowerCase() === token.toLowerCase()) || token;
};

/** Media protocol body: model and prompt stay at the top, generation fields go in params. */
export const buildHeizhuVideoApiBody = (
  config: Pick<VideoTaskApiConfig, 'model'>,
  draft: VideoGenerationDraft,
  images: string[],
  audios: string[] = [],
  videos: string[] = [],
): Record<string, unknown> => {
  const model = config.model?.trim();
  if (!model) throw new Error('请先填写黑猪视频模型 ID。');
  if (draft.references.length !== images.length) throw new Error('视频参考图与上传结果数量不一致，尚未提交视频。');
  if ((draft.audioReferences?.length || 0) !== audios.length) throw new Error('参考音频与上传结果数量不一致，尚未提交视频。');
  if ((draft.videoReferences?.length || 0) !== videos.length) throw new Error('参考视频与上传结果数量不一致，尚未提交视频。');
  const params: Record<string, unknown> = {};
  const duration = draft.parameters.duration ?? draft.parameters.seconds;
  if (duration !== undefined && text(duration)) params.duration = text(duration);
  const resolution = knownToken(draft.parameters.resolution, ['768P', '1080P', '2K', '4K']);
  if (resolution) params.resolution = resolution;
  const ratio = knownToken(draft.parameters.aspect_ratio ?? draft.parameters.ratio, ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16']);
  if (ratio) params.aspect_ratio = ratio;
  const ordered = draft.references.map((reference, index) => ({
    reference, url: text(images[index]), slot: videoReferenceSlotIndex(reference, index),
  })).filter((item) => item.url).sort((left, right) => left.slot - right.slot);
  const frames = ordered.filter((item) => item.reference.role === 'first-frame' || item.reference.role === 'last-frame');
  const references = ordered.filter((item) => item.reference.role !== 'first-frame' && item.reference.role !== 'last-frame');
  const audioUrls = audios.map(text).filter(Boolean);
  const videoUrls = videos.map(text).filter(Boolean);
  if (frames.length && !references.length && !audioUrls.length && !videoUrls.length) {
    params.mode = 'shouweizhen';
    const first = frames.find((item) => item.reference.role === 'first-frame');
    const last = frames.find((item) => item.reference.role === 'last-frame');
    const frameUrls = [first, last].flatMap((item) => item ? [item.url] : []);
    if (frameUrls.length) params.images = frameUrls;
  } else if (ordered.length || audioUrls.length || videoUrls.length) {
    params.mode = 'cankaosheng';
    if (ordered.length) params.image_url = ordered.map((item) => item.url);
    if (videoUrls.length) params.video_url = videoUrls;
    if (audioUrls.length) params.audio_url = audioUrls;
  }
  return { model, prompt: draft.prompt, ...(Object.keys(params).length ? { params } : {}) };
};

const payloadOf = (body: unknown): JsonRecord => {
  if (!record(body)) return {};
  if (record(body.data)) return body.data;
  if (record(body.task)) return body.task;
  return body;
};

const progressOf = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.min(100, value));
  const match = text(value).match(/^(\d+(?:\.\d+)?)%$/u);
  return match ? Math.max(0, Math.min(100, Number(match[1]))) : undefined;
};

const errorOf = (body: unknown, payload: JsonRecord): string => {
  const error = payload.error;
  if (typeof error === 'string' && error.trim()) return error.trim();
  if (record(error)) return text(error.message || error.msg);
  return text(record(body) ? body.msg || body.message : '');
};

/** Create returns data.task_id. Status uses state and is_final; result_url appears when the clip is ready. */
export const parseHeizhuVideoResult = (body: unknown): {
  remoteTaskId: string;
  stage: VideoGenerationStage;
  status: 'submitted' | 'running' | 'succeeded' | 'failed' | 'unknown';
  resultUrl?: string;
  downloadError?: string;
  progress?: number;
  message?: string;
} => {
  const envelope = record(body) ? body : {};
  const payload = payloadOf(body);
  const remoteTaskId = text(payload.task_id || payload.id || envelope.task_id);
  const code = envelope.code;
  const failedCode = code !== undefined && code !== null && code !== '' && Number(code) !== 200 && Number(code) !== 0;
  const state = text(payload.state || payload.status).toLowerCase();
  const final = payload.is_final === true;
  const resultUrl = text(payload.result_url || payload.resultUrl);
  const progress = progressOf(payload.progress);
  const failed = failedCode || /^(?:failed|fail|error|cancelled|canceled)$/u.test(state);
  const succeeded = !failed && (/^(?:success|succeeded|completed|done)$/u.test(state) || final && Boolean(resultUrl));
  const running = !failed && !succeeded && /^(?:running|processing|generating)$/u.test(state);
  const status = failed ? 'failed' : succeeded ? 'succeeded' : running ? 'running' : remoteTaskId || /^(?:pending|queued|submitted|created)$/u.test(state) ? 'submitted' : 'unknown';
  const message = failed ? errorOf(body, payload) || '黑猪视频任务失败'
    : state ? `黑猪状态：${state}` : remoteTaskId ? '黑猪任务已提交' : '等待黑猪返回任务状态';
  return {
    remoteTaskId,
    status,
    stage: status === 'succeeded' ? resultUrl ? 'downloading' : 'succeeded'
      : status === 'failed' ? 'failed' : status === 'running' ? 'running' : status === 'unknown' ? 'reconnecting' : 'queued',
    ...(resultUrl && status === 'succeeded' ? { resultUrl } : {}),
    ...(progress !== undefined ? { progress } : {}),
    ...(status === 'succeeded' && !resultUrl ? { downloadError: '黑猪任务已完成，但查询结果没有成片地址。' } : {}),
    message,
  };
};
