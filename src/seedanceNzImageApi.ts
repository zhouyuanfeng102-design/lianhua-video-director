import { seedanceNzHostname, seedanceNzUserAgent } from './seedanceNzVideoApi';

export interface SeedanceNzImageRequest {
  model: string;
  prompt: string;
  imageUrls?: string[];
  width: number;
  height: number;
  tier?: '1K' | '2K' | '4K';
}

const hostOf = (baseUrl: string): string => {
  try { return new URL(baseUrl.trim()).hostname.toLowerCase(); } catch { return ''; }
};

export const isSeedanceNzImageApi = (baseUrl: string): boolean => hostOf(baseUrl) === seedanceNzHostname;

export const seedanceNzImageOrigin = (baseUrl: string): string => {
  const url = new URL(baseUrl.trim());
  if (url.hostname.toLowerCase() !== seedanceNzHostname) throw new Error('图片地址不是 api.seedance.nz。');
  return url.origin;
};

/** A text model with selected references uses the matching edit model. The references are not dropped. */
export const seedanceNzImageModel = (model: string, imageCount: number): string => {
  const id = model.trim();
  if (imageCount > 0 && /-t2i$/iu.test(id)) return id.replace(/-t2i$/iu, '-i2i');
  return id;
};

/** JSON body for POST /v1/image/generations. Missing references, size, and model checks are left to the site. */
export const buildSeedanceNzImageBody = (request: SeedanceNzImageRequest): Record<string, unknown> => {
  const images = (request.imageUrls || []).map((url) => url.trim()).filter(Boolean);
  const model = seedanceNzImageModel(request.model, images.length);
  const tier = request.tier === '1K' || request.tier === '2K' ? request.tier.toLowerCase() : undefined;
  const metadata = tier
    ? { resolution: tier, output_format: 'jpeg' }
    : { width: request.width, height: request.height, output_format: 'jpeg' };
  return { model, prompt: request.prompt, ...(images.length ? { images } : {}), metadata };
};

export const seedanceNzImageSubmitUrl = (baseUrl: string): string => `${seedanceNzImageOrigin(baseUrl)}/v1/image/generations`;
export const seedanceNzImageStatusUrl = (baseUrl: string, taskId: string): string => `${seedanceNzImageOrigin(baseUrl)}/v1/image/generations/${encodeURIComponent(taskId)}`;
export const seedanceNzImageUploadUrl = (baseUrl: string): string => `${seedanceNzImageOrigin(baseUrl)}/v1/files/upload`;

const textAt = (body: unknown, path: string): string => {
  const value = path.split('.').reduce<unknown>((item, key) => item && typeof item === 'object' ? (item as Record<string, unknown>)[key] : undefined, body);
  return typeof value === 'string' ? value.trim() : '';
};

export const parseSeedanceNzImageSubmission = (body: unknown): string => textAt(body, 'id') || textAt(body, 'task_id') || textAt(body, 'data.id') || textAt(body, 'data.task_id');

export const parseSeedanceNzImageStatus = (body: unknown): { status: 'queued' | 'running' | 'succeeded' | 'failed'; resultUrl?: string; message: string } => {
  const raw = textAt(body, 'data.status') || textAt(body, 'status');
  const resultUrl = textAt(body, 'data.result_url') || textAt(body, 'data.data.content.image_url');
  if (/^(?:SUCCESS|SUCCEEDED|COMPLETED)$/iu.test(raw)) return { status: 'succeeded', ...(resultUrl ? { resultUrl } : {}), message: '已完成' };
  if (/^(?:FAILURE|FAILED|ERROR)$/iu.test(raw)) return { status: 'failed', message: textAt(body, 'data.fail_reason') || textAt(body, 'error.message') || '图片任务失败' };
  if (/^(?:IN_PROGRESS|RUNNING|PROCESSING)$/iu.test(raw)) return { status: 'running', message: '生成中' };
  return { status: 'queued', message: '排队中' };
};

export const seedanceNzImageHeaders = (apiKey: string): Record<string, string> => ({
  Authorization: `Bearer ${apiKey.trim()}`,
  'User-Agent': seedanceNzUserAgent,
  Accept: 'application/json',
});
