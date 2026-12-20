import assert from 'node:assert/strict';
import { buildVideoApiBody, parseVideoApiResult, usesStandardVideoApi, videoApiSubmitEndpoint } from '../src/videoGenerationApi';
import { heizhuMediaCapacity, heizhuModelParameters, heizhuStatusTemplate, parseHeizhuVideoModelIds } from '../src/heizhuVideoApi';
import { videoAudioCapability } from '../src/videoAudioCapabilities';
import { videoMotionCapability } from '../src/videoMotionReferences';
import { createInitialState } from '../src/storage';
import type { VideoTaskApiConfig } from '../src/types';
import type { VideoGenerationDraft } from '../src/videoGenerationTypes';

const base = createInitialState().settings.videoTaskApi;
const connection = (patch: Partial<VideoTaskApiConfig> = {}): VideoTaskApiConfig => ({
  ...base, enabled: true, provider: 'generic', baseUrl: 'https://api.lk888.ai', endpoint: '', statusEndpointTemplate: '',
  requestTemplate: '', model: 'minimax-h3', apiKey: 'sk-test', ...patch,
});
const draft = (patch: Partial<VideoGenerationDraft> = {}): VideoGenerationDraft => ({
  name: '黑猪视频', backend: 'api', prompt: '湖面波光，白鹭掠过水面', references: [],
  parameters: { duration: 15, resolution: '2k', aspect_ratio: '16:9' }, ...patch,
});

const config = connection();
assert.equal(usesStandardVideoApi(config), false);
assert.equal(videoApiSubmitEndpoint(config), 'https://api.lk888.ai/v1/media/generate');
assert.equal(videoApiSubmitEndpoint(connection({ baseUrl: 'https://api.lk888.ai/v1' })), 'https://api.lk888.ai/v1/media/generate');
assert.equal(heizhuStatusTemplate(config), 'https://api.lk888.ai/v1/media/status?task_id={id}');
assert.equal(videoApiSubmitEndpoint(connection({ requestTemplate: '{"prompt":"{{prompt}}"}' })).includes('/v1/media/generate'), false);

const textBody = buildVideoApiBody(config, draft(), []);
assert.deepEqual(textBody, {
  model: 'minimax-h3',
  prompt: '湖面波光，白鹭掠过水面',
  params: { duration: '15', resolution: '2K', aspect_ratio: '16:9' },
});

const referenceBody = buildVideoApiBody(config, draft({
  references: [{ assetId: 'a', role: 'character' }, { assetId: 'b', role: 'scene' }],
}), ['https://cdn.example/a.png', 'https://cdn.example/b.png']);
assert.equal(referenceBody.model, 'minimax-h3');
assert.deepEqual((referenceBody.params as { mode: string; image_url: string[] }).mode, 'cankaosheng');
assert.deepEqual((referenceBody.params as { image_url: string[] }).image_url, ['https://cdn.example/a.png', 'https://cdn.example/b.png']);
assert.equal('images' in (referenceBody.params as object), false);

const frameBody = buildVideoApiBody(config, draft({
  references: [{ assetId: 'last', role: 'last-frame' }, { assetId: 'first', role: 'first-frame' }],
}), ['https://cdn.example/last.png', 'https://cdn.example/first.png']);
assert.deepEqual((frameBody.params as { mode: string; images: string[] }), {
  duration: '15', resolution: '2K', aspect_ratio: '16:9', mode: 'shouweizhen',
  images: ['https://cdn.example/first.png', 'https://cdn.example/last.png'],
});

const created = parseVideoApiResult({ code: 200, data: { task_id: 123456 }, msg: '任务创建成功' }, config);
assert.equal(created.remoteTaskId, '123456');
assert.equal(created.status, 'submitted');
assert.equal(created.stage, 'queued');

const running = parseVideoApiResult({ task_id: 123456, state: 'running', is_final: false, progress: '45%', result_url: '', error: '' }, config);
assert.equal(running.status, 'running');
assert.equal(running.progress, 45);
assert.equal(running.resultUrl, undefined);

const done = parseVideoApiResult({
  code: 200,
  data: { task_id: '123456', state: 'success', is_final: true, progress: '100%', result_url: 'https://cdn.example/out.mp4' },
}, config);
assert.equal(done.status, 'succeeded');
assert.equal(done.resultUrl, 'https://cdn.example/out.mp4');
assert.equal(done.stage, 'downloading');

const failed = parseVideoApiResult({ code: 400, msg: '缺少 resolution' }, config);
assert.equal(failed.status, 'failed');
assert.match(failed.message || '', /缺少 resolution/);

const page = {
  code: 200,
  data: {
    mingcheng: 'minimax-h3',
    canshu: [
      { mingcheng: 'images', leixing: 'upload', max_shu_liang: 2 },
      { mingcheng: 'image_url', leixing: 'upload', max_shu_liang: 9 },
      { mingcheng: 'video_url', leixing: 'upload', max_shu_liang: 3 },
      { mingcheng: 'audio_url', leixing: 'upload', max_shu_liang: 3 },
      { mingcheng: 'duration', leixing: 'enum', bixian: true, xuanxiang: [{ zhi: '4' }, { zhi: '5' }, { zhi: '15' }] },
      { mingcheng: 'aspect_ratio', leixing: 'enum', xuanxiang: [{ zhi: 'adaptive' }, { zhi: '16:9' }, { zhi: '9:16' }] },
      { mingcheng: 'resolution', leixing: 'enum', bixian: true, xuanxiang: [{ zhi: '768P' }, { zhi: '1080P' }, { zhi: '2K' }, { zhi: '4K' }] },
    ],
  },
};
const limits = heizhuModelParameters(page, 'minimax-h3');
assert.deepEqual(limits.controls.duration?.options, ['4', '5', '15']);
assert.equal(limits.controls.duration?.restricted, true);
assert.equal(limits.controls.resolution?.options?.includes('2K'), true);
assert.equal(limits.imageReferences?.maxCount, 9);
assert.equal(limits.imageReferences?.field, 'image_url');
assert.deepEqual(heizhuMediaCapacity('minimax-h3'), { images: 9, audios: 3, videos: 3 });
assert.equal(videoAudioCapability(config).capacity, 3);
assert.equal(videoMotionCapability({ backend: 'api', api: config }).slotCount, 3);
assert.deepEqual(parseHeizhuVideoModelIds({ data: { video: [{ mingcheng: 'minimax-h3' }, { mingcheng: 'pixverse-v7' }, { mingcheng: 'minimax-h3' }] } }), ['minimax-h3', 'pixverse-v7']);

console.log('heizhu video api tests passed');
