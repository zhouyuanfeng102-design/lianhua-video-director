import assert from 'node:assert/strict';
import { buildVideoApiBody, parseVideoApiResult, videoApiSubmitEndpoint } from '../src/videoGenerationApi';
import { isSeedanceNzVideoApi, seedanceNzAcceptsReferenceAudio, seedanceNzAuthorizeDownload, seedanceNzDisplayedProgress, seedanceNzMediaCapacity, seedanceNzModelParameters, seedanceNzProgressMessage, seedanceNzStatusTemplate, seedanceNzUserAgent, uploadSeedanceNzFile } from '../src/seedanceNzVideoApi';
import { videoAudioBindingId } from '../src/videoAudioReferences';
import { videoAudioCapability } from '../src/videoAudioCapabilities';
import { videoMotionCapability } from '../src/videoMotionReferences';
import { createInitialState } from '../src/storage';
import { videoApiCapabilityScope } from '../src/videoApiCapabilities';
import type { VideoTaskApiConfig } from '../src/types';
import type { VideoGenerationDraft } from '../src/videoGenerationTypes';

const base = createInitialState().settings.videoTaskApi;
const connection = (patch: Partial<VideoTaskApiConfig>): VideoTaskApiConfig => ({
  ...base, enabled: true, provider: 'generic', endpoint: '', statusEndpointTemplate: '', requestTemplate: '', apiKey: 'sk-test', ...patch,
});
const draft = (patch: Partial<VideoGenerationDraft> = {}): VideoGenerationDraft => ({
  name: '站点视频', backend: 'api', prompt: 'a calm lake at sunrise', references: [],
  parameters: { duration: 5, resolution: '480p', aspect_ratio: '16:9' }, ...patch,
});

for (const baseUrl of ['https://api.seedance.nz', 'https://api.seedance.nz/v1', 'https://api.seedance.nz/v1/videos']) {
  const config = connection({ baseUrl, model: 'seedance-2.0-mini-t2v' });
  assert.equal(videoApiSubmitEndpoint(config), 'https://api.seedance.nz/v1/videos');
  assert.equal(seedanceNzStatusTemplate(config), 'https://api.seedance.nz/v1/videos/{id}');
  assert.equal(videoApiSubmitEndpoint(config).includes('/v1/v1/'), false);
}
assert.equal(videoApiSubmitEndpoint(connection({ baseUrl: 'https://api.seedance.nz', model: 'MiniMax-H3' })), 'https://api.seedance.nz/v2/video_generation');
assert.equal(seedanceNzStatusTemplate(connection({ baseUrl: 'https://api.seedance.nz', model: 'MiniMax-H3' })), 'https://api.seedance.nz/v2/query/video_generation/{id}');
assert.equal(videoApiSubmitEndpoint(connection({ baseUrl: 'https://api.seedance.nz', model: 'hailuo-h3-i2v' })), 'https://api.seedance.nz/v1/video/generations');
assert.equal(videoApiSubmitEndpoint(connection({ baseUrl: 'https://api.seedance.nz', model: 'minimax-h3-comfyui-max' })), 'https://api.seedance.nz/v1/video/generations');

const textBody = buildVideoApiBody(connection({ baseUrl: 'https://api.seedance.nz', model: 'seedance-2.0-mini-t2v' }), draft(), []);
assert.deepEqual(textBody, {
  model: 'seedance-2.0-mini-t2v', prompt: 'a calm lake at sunrise', seconds: '5',
  metadata: { resolution: '480p', ratio: '16:9' },
});
assert.equal('size' in textBody, false);
assert.equal('enhance_prompt' in textBody, false);

const frameBody = buildVideoApiBody(
  connection({ baseUrl: 'https://api.seedance.nz', model: 'seedance-2.0-standard-i2v' }),
  draft({ parameters: { duration: 5, resolution: '720p', aspect_ratio: '9:16' }, references: [
    { assetId: 'last', role: 'last-frame' }, { assetId: 'first', role: 'first-frame' },
  ] }),
  ['https://cdn.example/last.png', 'https://cdn.example/first.png'],
);
assert.deepEqual(frameBody.images, ['https://cdn.example/first.png', 'https://cdn.example/last.png']);
assert.deepEqual(frameBody.metadata, { resolution: '720p', ratio: '9:16' });
assert.equal(frameBody.seconds, '5');

const multiBody = buildVideoApiBody(
  connection({ baseUrl: 'https://api.seedance.nz', model: 'seedance-2.0-standard-multi' }),
  draft({
    references: [{ assetId: 'person', role: 'character' }],
    videoReferences: [{ assetId: 'clip', slotIndex: 0, bindingId: 'video-1' }],
    audioReferences: [{ bindingId: 'audio-1', assetId: 'song', slotIndex: 0, target: { kind: 'voiceover' }, retainMode: 'reference' }],
  }),
  ['https://cdn.example/person.png'],
  ['https://cdn.example/song.mp3'],
  ['https://cdn.example/clip.mp4'],
);
assert.deepEqual(multiBody.metadata, {
  resolution: '480p', ratio: '16:9',
  content: [
    { type: 'image_url', image_url: { url: 'https://cdn.example/person.png' } },
    { type: 'video_url', video_url: { url: 'https://cdn.example/clip.mp4' } },
    { type: 'audio_url', audio_url: { url: 'https://cdn.example/song.mp3' } },
  ],
});

const official = buildVideoApiBody(
  connection({ provider: 'minimax_h3', model: 'MiniMax-H3', endpoint: 'https://api.minimax.io/v2/video_generation', baseUrl: '' }),
  draft({ prompt: '狐狸在雪地里奔跑', parameters: { duration: 5, resolution: '768P', aspect_ratio: '16:9' } }),
  [],
);
const gateway = buildVideoApiBody(
  connection({ baseUrl: 'https://api.seedance.nz', model: 'MiniMax-H3' }),
  draft({ prompt: '狐狸在雪地里奔跑', parameters: { duration: 5, resolution: '768P', aspect_ratio: '16:9' } }),
  [],
);
assert.deepEqual(gateway, official);
assert.equal(videoApiSubmitEndpoint(connection({ baseUrl: 'https://api.seedance.nz', model: 'MiniMax-H3' })).endsWith('/v2/video_generation'), true);

const hailuo = buildVideoApiBody(
  connection({ baseUrl: 'https://api.seedance.nz', model: 'hailuo-h3-i2v' }),
  draft({ parameters: { duration: 6, resolution: '768P', aspect_ratio: '16:9' }, references: [{ assetId: 'frame', role: 'first-frame' }] }),
  ['https://cdn.example/frame.png'],
);
assert.deepEqual(hailuo, {
  model: 'hailuo-h3-i2v', prompt: 'a calm lake at sunrise', seconds: '6',
  images: ['https://cdn.example/frame.png'], metadata: { resolution: '768P' },
});

const comfy = buildVideoApiBody(
  connection({ baseUrl: 'https://api.seedance.nz', model: 'minimax-h3-comfyui-max' }),
  draft({
    prompt: '<Picture 1> swims',
    references: [{ assetId: 'fish', role: 'character' }],
    audioReferences: [{ bindingId: 'audio-1', assetId: 'song', slotIndex: 0, target: { kind: 'ambience' }, retainMode: 'reference' }],
  }),
  ['https://cdn.example/fish.png'],
  ['https://cdn.example/pond.mp3'],
);
assert.deepEqual(comfy.images, ['https://cdn.example/fish.png']);
assert.deepEqual((comfy.metadata as { audio_urls: string[] }).audio_urls, ['https://cdn.example/pond.mp3']);
assert.equal(comfy.prompt, '<Picture 1> swims');

const videosConfig = connection({ baseUrl: 'https://api.seedance.nz', model: 'seedance-2.0-mini-t2v' });
const completed = parseVideoApiResult({ id: 'task_1', status: 'completed', progress: 100, metadata: { url: 'https://cdn.example/out.mp4?X-Tos-Signature=abc' } }, videosConfig);
assert.equal(completed.status, 'succeeded');
assert.equal(completed.stage, 'downloading');
assert.equal(completed.resultUrl, 'https://cdn.example/out.mp4?X-Tos-Signature=abc');
const contentFallback = parseVideoApiResult({ id: 'task_2', status: 'completed', metadata: { url: '' } }, videosConfig);
assert.equal(contentFallback.resultUrl, 'https://api.seedance.nz/v1/videos/task_2/content');
const queued = parseVideoApiResult({ id: 'task_3', status: 'queued', progress: 0 }, videosConfig);
assert.equal(queued.status, 'submitted');
assert.equal(queued.stage, 'queued');
const running = parseVideoApiResult({ id: 'task_3', status: 'in_progress', progress: 50 }, videosConfig);
assert.equal(running.status, 'running');
assert.equal(running.progress, 50);
assert.equal(running.message, '生成中 50%');
const submittedAt = 1_700_000_000_000;
const sixteenMinutes = submittedAt + 16 * 60 * 1000;
assert.equal(seedanceNzDisplayedProgress(50, submittedAt, sixteenMinutes), 86);
assert.equal(seedanceNzDisplayedProgress(0, submittedAt, sixteenMinutes), 86);
assert.equal(seedanceNzDisplayedProgress(72, submittedAt, sixteenMinutes), 86);
assert.equal(seedanceNzDisplayedProgress(80, submittedAt, submittedAt + 1000), 80);
assert.equal(seedanceNzDisplayedProgress(40, submittedAt, sixteenMinutes), 55);
assert.equal(seedanceNzDisplayedProgress(50, undefined, sixteenMinutes), 50);
assert.equal(seedanceNzProgressMessage('生成中 50%', 50, 86), '生成中 86%');
assert.equal(seedanceNzProgressMessage('排队中 0%', 0, 16), '排队中 16%');
assert.equal(seedanceNzProgressMessage('接口状态：in_progress', 50, 86), '接口状态：in_progress');
const generationProgress = parseVideoApiResult({ id: 'gen_3', data: { status: 'IN_PROGRESS', progress: '50%' } }, connection({ baseUrl: 'https://api.seedance.nz', model: 'minimax-h3-comfyui-max' }));
assert.equal(generationProgress.status, 'running');
assert.equal(generationProgress.progress, 50);
assert.equal(generationProgress.message, '生成中 50%');
const failed = parseVideoApiResult({ id: 'task_4', status: 'failed', error: { code: 'video_generation_failed', message: '上游失败' } }, videosConfig);
assert.equal(failed.status, 'failed');
assert.equal(failed.message, '上游失败');

const generations = parseVideoApiResult({ id: 'gen_1', data: { status: 'SUCCESS', result_url: 'https://cdn.example/comfy.mp4' } }, connection({ baseUrl: 'https://api.seedance.nz', model: 'minimax-h3-comfyui-max' }));
assert.equal(generations.resultUrl, 'https://cdn.example/comfy.mp4');
assert.equal(generations.status, 'succeeded');
const generationFailure = parseVideoApiResult({ id: 'gen_2', data: { status: 'FAILURE' }, error: { message: '生成失败' } }, connection({ baseUrl: 'https://api.seedance.nz', model: 'hailuo-h3-t2v' }));
assert.equal(generationFailure.status, 'failed');
assert.equal(generationFailure.message, '生成失败');
const h3Result = parseVideoApiResult({ task_id: 'h3-1', task: { id: 'h3-1', status: 'Success', content: { url: 'https://cdn.example/h3.mp4' } } }, connection({ baseUrl: 'https://api.seedance.nz', model: 'MiniMax-H3' }));
assert.equal(h3Result.remoteTaskId, 'h3-1');
assert.equal(h3Result.resultUrl, 'https://cdn.example/h3.mp4');
assert.equal(h3Result.status, 'succeeded');

const textWithPicture = buildVideoApiBody(videosConfig, draft({ references: [{ assetId: 'a', role: 'character' }] }), ['https://cdn.example/a.png']);
assert.deepEqual(textWithPicture.images, ['https://cdn.example/a.png']);
const frameWithPicture = buildVideoApiBody(connection({ baseUrl: 'https://api.seedance.nz', model: 'seedance-2.0-mini-i2v' }), draft({ references: [{ assetId: 'a', role: 'character' }] }), ['https://cdn.example/a.png']);
assert.deepEqual(frameWithPicture.images, ['https://cdn.example/a.png']);

const templated = buildVideoApiBody(connection({ baseUrl: 'https://api.seedance.nz', model: 'seedance-2.0-mini-t2v', requestTemplate: '{"prompt":"{{prompt}}","model":"{{model}}"}' }), draft(), []);
assert.deepEqual(templated, { prompt: 'a calm lake at sunrise', model: 'seedance-2.0-mini-t2v' });
assert.equal(isSeedanceNzVideoApi(connection({ baseUrl: 'https://api.seedance.nz', requestTemplate: '{"prompt":"{{prompt}}"}' })), false);

const other = buildVideoApiBody(connection({ baseUrl: 'https://example.com', model: 'seedance-2.0-mini-t2v' }), draft({ parameters: { duration: 5, resolution: '720p', aspect_ratio: '16:9' } }), []);
assert.equal(other.seconds, '5');
assert.equal(other.size, '1280x720');
assert.equal(other.metadata, undefined);
assert.equal(videoApiSubmitEndpoint(connection({ baseUrl: 'https://example.com', model: 'seedance-2.0-mini-t2v' })), 'https://example.com/v1/videos');

assert.equal(seedanceNzAuthorizeDownload('https://cdn.example/out.mp4?X-Tos-Signature=abc', 'https://api.seedance.nz'), false);
assert.equal(seedanceNzAuthorizeDownload('https://api.seedance.nz/v1/videos/task_2/content', 'https://api.seedance.nz'), true);

const uploaded = await uploadSeedanceNzFile(connection({ baseUrl: 'https://api.seedance.nz' }), 'data:image/png;base64,aa', 'person.png', { Authorization: 'Bearer sk-test' }, async (payload) => {
  assert.equal(payload.url, 'https://api.seedance.nz/v1/files/upload');
  assert.equal(payload.headers['User-Agent'], seedanceNzUserAgent);
  assert.equal(payload.headers.Authorization, 'Bearer sk-test');
  assert.equal(payload.multipart.files[0].fieldName, 'file');
  assert.equal(payload.multipart.files[0].fileName, 'person.png');
  return { url: 'https://cdn.example/person.png?q-sign-algorithm=sha1', file_type: 'image', expires_in: 86400 };
});
assert.equal(uploaded, 'https://cdn.example/person.png?q-sign-algorithm=sha1');

const multi = connection({ baseUrl: 'https://api.seedance.nz', model: 'seedance-2.0-standard-multi' });
assert.deepEqual(seedanceNzMediaCapacity('seedance-2.0-mini-t2v'), { images: 0, audios: 0, videos: 0 });
assert.deepEqual(seedanceNzMediaCapacity('seedance-2.0-standard-i2v'), { images: 2, audios: 0, videos: 0 });
assert.deepEqual(seedanceNzMediaCapacity('seedance-2.0-standard-multi'), { images: 9, audios: 3, videos: 3 });
assert.deepEqual(seedanceNzMediaCapacity('MiniMax-H3'), { images: 9, audios: 3, videos: 3 });
assert.equal(seedanceNzAcceptsReferenceAudio(videosConfig), false);
assert.equal(seedanceNzAcceptsReferenceAudio(multi), true);
assert.equal(videoAudioCapability(multi).status, 'supported');
assert.equal(videoAudioCapability(multi).capacity, 3);
assert.equal(videoAudioCapability(videosConfig).status, 'unsupported');
assert.equal(videoAudioBindingId(multi, 0), 'seedance-nz-audio-1');
assert.equal(videoMotionCapability({ backend: 'api', api: multi }).supported, true);
assert.equal(videoMotionCapability({ backend: 'api', api: multi }).slotCount, 3);
assert.equal(videoMotionCapability({ backend: 'api', api: videosConfig }).supported, false);
assert.equal(videoAudioCapability(connection({ provider: 'minimax_h3', model: 'MiniMax-H3' })).capacity, 3);

const comfyConfig = connection({ baseUrl: 'https://api.seedance.nz', model: 'minimax-h3-comfyui-max' });
const comfyLimits = seedanceNzModelParameters('minimax-h3-comfyui-max');
assert.equal(comfyLimits.imageReferences?.maxCount, 9);
assert.equal(comfyLimits.controls.duration?.min, 3);
assert.equal(comfyLimits.controls.duration?.max, 15);
assert.deepEqual(comfyLimits.controls.aspect_ratio?.options, ['16:9', '9:16']);
assert.equal(comfyLimits.controls.resolution?.options?.includes('480p'), true);
assert.equal(comfyLimits.controls.resolution?.options?.includes('2K'), false);
const checked = buildVideoApiBody(comfyConfig, draft({ references: [{ assetId: 'person', role: 'character' }] }), ['https://validation.invalid/image-0']);
assert.deepEqual(checked.images, ['https://validation.invalid/image-0']);
const placeholder = buildVideoApiBody(comfyConfig, draft({ references: [{ assetId: 'person', role: 'character' }] }), ['image-validation-0']);
assert.deepEqual(placeholder.images, ['image-validation-0']);

const officialLimits = seedanceNzModelParameters('MiniMax-H3');
assert.equal(officialLimits.imageReferences?.maxCount, 9);
assert.equal(officialLimits.controls.duration?.min, 4);
assert.equal(officialLimits.controls.duration?.max, 15);
const fastConfig = connection({ baseUrl: 'https://api.seedance.nz', model: 'minimax-h3-ow-i2v-fast' });
const savedZero = connection({
  ...fastConfig,
  parameterCapabilities: {
    models: { 'minimax-h3-ow-i2v-fast': { controls: {}, defaults: {}, imageReferences: { maxCount: 0, source: 'models', field: 'images' } } },
    scope: videoApiCapabilityScope(fastConfig), source: 'models', fetchedAt: 1,
  },
});
const fiveImages = Array.from({ length: 5 }, (_, index) => `https://cdn.example/${index}.png`);
const submitted = buildVideoApiBody(savedZero, draft({ references: fiveImages.map((_, index) => ({ assetId: `picture-${index}`, role: 'character' })) }), fiveImages);
assert.deepEqual(submitted.images, fiveImages);

console.log('seedance.nz video api checks passed');
