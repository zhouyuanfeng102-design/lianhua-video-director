import type { VideoTaskApiConfig } from './types';
import type { VideoDesktopRequest, VideoGenerationDraft } from './videoGenerationTypes';
import { buildStandardVideoMultipart, genericVideoSubmitEndpoint, reelBoxVideoOrigin } from './genericVideoApi';
import { maskVideoPictureReferenceLiterals, videoPictureReferencePattern } from './videoPictureReferences';
import { nestedValue } from './videoTasks';

export { isReelBoxVideoApi } from './genericVideoApi';
const reelBoxDefaultVideoModel = 'reference';

export const reelBoxVideoMode = (model: string | undefined = reelBoxDefaultVideoModel) => {
  if (!model || model === 'reference' || /^sora-2(?:-pro)?(?:-\d{4}-\d{2}-\d{2})?$/u.test(model)) return 'reference';
  if (model === 'tail_frame') return 'tail';
  if (/^easy_15(?:_portrait)?$/u.test(model)) return 'easy';
  if (/^dmad_(?:20|30)(?:_portrait)?$/u.test(model)) return 'fixed';
  if (model === 'seedvr2_upscale' || model === 'flashvsr_upscale') return 'upscale';
  return 'template';
};

const mediaCapacity = {
  reference: { audio: 3, video: 3 },
  tail: { audio: 0, video: 0 },
  easy: { audio: 3, video: 3 },
  fixed: { audio: 3, video: 3 },
  upscale: { audio: 0, video: 1 },
  template: { audio: 3, video: 3 },
};

export const reelBoxReferenceMediaCapacity = (model?: string) => mediaCapacity[reelBoxVideoMode(model)];

const renderReferenceTokens = (
  prompt: string, template: boolean, imageOrder: number[], videoOrder: number[], audioOrder: number[],
): string => {
  const masked = maskVideoPictureReferenceLiterals(prompt);
  const pictures = [...masked.matchAll(videoPictureReferencePattern())].map((token) => {
    const previous = Number(token[1] ?? token[2] ?? token[3]);
    const next = imageOrder.indexOf(previous - 1) + 1 || previous;
    return { token, value: template ? `<Picture ${next}>` : `@图片${next}` };
  });
  const media = [...masked.matchAll(/<(Video|Audio)[ \t]+([1-9]\d*)>/giu)].map((token) => {
    const previous = Number(token[2]);
    const video = token[1].toLowerCase() === 'video';
    const order = video ? videoOrder : audioOrder;
    const next = order.indexOf(previous - 1) + 1 || previous;
    return { token, value: template ? `<${video ? 'Video' : 'Audio'} ${next}>` : `@${video ? '视频' : '音频'}${next}` };
  });
  return [...pictures, ...media].sort((left, right) => right.token.index! - left.token.index!)
    .reduce((text, { token, value }) => text.slice(0, token.index) + value + text.slice(token.index! + token[0].length), prompt);
};

export const buildReelBoxVideoApiBody = (
  config: Pick<VideoTaskApiConfig, 'model'>, draft: VideoGenerationDraft,
  images: string[], audios: string[], videos: string[],
) => {
  const model = config.model?.trim() || reelBoxDefaultVideoModel;
  const mode = reelBoxVideoMode(model);
  const imageOrder = images.map((_, index) => index);
  if (mode === 'tail') {
    const frameOrder = (index: number) => draft.references[index]?.role === 'first-frame' ? 0
      : draft.references[index]?.role === 'last-frame' ? 2 : 1;
    imageOrder.sort((left, right) => frameOrder(left) - frameOrder(right));
  }
  const videoOrder = videos.map((_, index) => draft.videoReferences?.[index]?.slotIndex ?? index);
  const audioOrder = audios.map((_, index) => draft.audioReferences?.[index]?.slotIndex ?? index);
  const references = [...imageOrder.map((index) => images[index]), ...videos, ...audios];
  const { seconds, duration, size, width, height, aspect_ratio, ratio } = draft.parameters;
  const aspect = aspect_ratio ?? ratio;
  const dimensions = typeof aspect === 'string' ? ({
    '16:9': '1280x720', '9:16': '720x1280', '1:1': '960x960',
  } as Record<string, string>)[aspect] : undefined;
  const selectedSize = size ?? (width && height ? `${width}x${height}` : dimensions);
  const selectedSeconds = seconds ?? duration ?? (mode === 'easy' ? 15 : 8);
  return {
    model,
    prompt: draft.origin === 'custom' && draft.promptMode === 'raw' ? draft.prompt
      : renderReferenceTokens(draft.prompt, mode === 'template', imageOrder, videoOrder, audioOrder),
    ...((mode === 'fixed' || mode === 'upscale') ? {} : { seconds: String(selectedSeconds) }),
    ...(selectedSize && mode !== 'fixed' && mode !== 'easy' ? { size: String(selectedSize) } : {}),
    ...(references.length ? { input_reference: references } : {}),
  };
};

export const buildReelBoxVideoApiRequest = (
  config: Pick<VideoTaskApiConfig, 'baseUrl' | 'endpoint'>, body: ReturnType<typeof buildReelBoxVideoApiBody>,
  headers: Record<string, string>,
): Omit<VideoDesktopRequest, 'requestId'> => {
  const url = genericVideoSubmitEndpoint(config);
  return body.input_reference?.length ? buildStandardVideoMultipart(url, body, headers)
    : { url, method: 'POST', headers, body: JSON.stringify(body) };
};

const reelBoxVideoJobUrls = (remoteId: string) => {
  const jobId = /^video_(\d+)$/u.exec(remoteId)?.[1];
  if (jobId) {
    // Legacy numeric IDs can use native reads after the card runs out of credit.
    const status = `${reelBoxVideoOrigin}/api/v1/jobs/${jobId}`;
    return { status, content: `${status}/video?download=1` };
  }
  if (!/^video_[A-Za-z0-9_-]+$/u.test(remoteId)) return undefined;
  const status = `${reelBoxVideoOrigin}/v1/videos/${encodeURIComponent(remoteId)}`;
  return { status, content: `${status}/content` };
};

export const reelBoxVideoStatusUrl = (remoteId: string): string => reelBoxVideoJobUrls(remoteId)?.status || '';

export const parseReelBoxVideoResult = (body: unknown) => {
  const nativeId = nestedValue(body, 'job.id');
  const compatibleId = nestedValue(body, 'id');
  const id = /^\d+$/u.test(String(nativeId)) ? `video_${nativeId}` : typeof compatibleId === 'string' ? compatibleId : '';
  const urls = reelBoxVideoJobUrls(id);
  const remoteTaskId = urls ? id : '';
  const rawStatus = nestedValue(body, 'job.status') ?? nestedValue(body, 'status');
  const rawProgress = nestedValue(body, 'job.progress') ?? nestedValue(body, 'progress');
  const progress = typeof rawProgress === 'number' ? rawProgress : undefined;
  if (urls && (rawStatus === 'completed' || rawStatus === 'done')) {
    if (nestedValue(body, 'job.has_video') === false) {
      return { remoteTaskId, status: 'succeeded', stage: 'succeeded', message: 'ReelBox 已完成生成',
        downloadError: 'ReelBox 已无可下载的成片，服务端保留期为 3 天。' } as const;
    }
    return { remoteTaskId, status: 'succeeded', stage: 'downloading', resultUrl: urls.content } as const;
  }
  if (urls && (rawStatus === 'failed' || rawStatus === 'cancelled')) {
    const error = nestedValue(body, 'job.error') || nestedValue(body, 'error.message');
    return { remoteTaskId, status: 'failed', stage: 'failed',
      message: typeof error === 'string' ? error : rawStatus === 'cancelled' ? 'ReelBox 任务已取消' : 'ReelBox 视频生成失败' } as const;
  }
  if (urls && (rawStatus === 'running' || rawStatus === 'in_progress')) {
    return { remoteTaskId, status: 'running', stage: 'running', progress,
      message: typeof rawProgress === 'string' && rawProgress ? rawProgress : 'ReelBox 正在生成' } as const;
  }
  if (urls && (rawStatus === 'queued' || rawStatus === 'pending')) {
    return { remoteTaskId, status: 'submitted', stage: 'queued', progress, message: 'ReelBox 正在排队' } as const;
  }
  return { remoteTaskId, status: 'unknown', stage: 'reconnecting', message: '等待 ReelBox 返回任务状态' } as const;
};
