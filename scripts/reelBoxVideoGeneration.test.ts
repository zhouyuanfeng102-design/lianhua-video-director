import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createInitialState } from '../src/storage';
import type { VideoGenerationTask } from '../src/types';
import { VideoGenerationEngine } from '../src/videoGeneration';
import type { VideoDesktopRequest, VideoGenerationDesktop, VideoGenerationDraft, VideoGenerationRuntime } from '../src/videoGenerationTypes';
import { buildReelBoxVideoApiBody, isReelBoxVideoApi, parseReelBoxVideoResult } from '../src/reelBoxVideoApi';
import { availableVideoParameterKeys, videoOutputParameterPresentation } from '../src/videoOutputParameters';

const require = createRequire(import.meta.url);
const { videoRequestOptions } = require('../electron/videoTransport.cjs');
const samples = JSON.parse(readFileSync(new URL('./fixtures/generatedImageSamples.json', import.meta.url), 'utf8'));
const guide = 'https://h3.coolhs.com';
const key = 'RB-test-only';
const jsonResponse = (body: unknown) => ({ status: 200, body: JSON.stringify(body), contentType: 'application/json' });
const managed = {
  fileName: '测试成片.mp4', relativePath: 'generated/测试成片.mp4', checksum: 'result-checksum',
  sizeBytes: 1024, mediaType: 'video' as const, managed: true, missing: false,
  url: 'lianhua-asset://local/generated/测试成片.mp4',
};
const images = [
  { id: 'person', name: '人物', mime: 'image/png', base64: samples.png as string },
  { id: 'scene', name: '场景', mime: 'image/jpeg', base64: samples.jpeg as string },
];

const config = { ...createInitialState().settings.videoTaskApi, baseUrl: `${guide}/v1` };
assert.equal(isReelBoxVideoApi(config), true);
assert.equal(isReelBoxVideoApi({ ...config, endpoint: 'https://other.invalid/v1/videos' }), false);
assert.equal(isReelBoxVideoApi({ ...config, requestTemplate: '{"prompt":"{{prompt}}"}' }), false);
assert.deepEqual(availableVideoParameterKeys('api', config), ['duration', 'aspect_ratio']);
assert.deepEqual(videoOutputParameterPresentation(config).controls.duration.options, ['4', '6', '8']);
const tailDraft: VideoGenerationDraft = { name: '首尾帧', prompt: '<Picture 2> 过渡到 <Picture 1>', backend: 'api',
  references: [{ assetId: 'end', role: 'last-frame' }, { assetId: 'start', role: 'first-frame' }],
  parameters: { duration: 6, aspect_ratio: '9:16' } };
assert.deepEqual(buildReelBoxVideoApiBody({ model: 'tail_frame' }, tailDraft, ['tail', 'first'], [], []), {
  model: 'tail_frame', prompt: '@图片1 过渡到 @图片2', seconds: '6', size: '720x1280', input_reference: ['first', 'tail'],
});
assert.deepEqual(availableVideoParameterKeys('api', { ...config, model: 'dmad_20_portrait' }), []);
const fixedBody = buildReelBoxVideoApiBody({ model: 'dmad_20_portrait' }, tailDraft, [], [], []);
assert.equal('size' in fixedBody || 'seconds' in fixedBody, false);
const mixedDraft: VideoGenerationDraft = { ...tailDraft, prompt: '<Picture 1> uses <Video 3> with <Audio 2>.', references: [],
  videoReferences: [{ assetId: 'motion', slotIndex: 2, bindingId: 'reelbox-video-3' }],
  audioReferences: [{ assetId: 'voice', slotIndex: 1, bindingId: 'reelbox-audio-2', target: { kind: 'voiceover' }, retainMode: 'reference' }],
};
const mixedBody = buildReelBoxVideoApiBody(config, mixedDraft, ['picture'], ['audio'], ['video']);
assert.deepEqual(mixedBody.input_reference, ['picture', 'video', 'audio']);
assert.equal(mixedBody.prompt, '@图片1 uses @视频1 with @音频1.');
assert.equal(parseReelBoxVideoResult({ job: { id: 42, status: 'failed', error: '合成中断' } }).message, '合成中断');
assert.ok('downloadError' in parseReelBoxVideoResult({ job: { id: 42, status: 'done', has_video: false } }));

const opaqueId = 'video_ab12xy34zw56';
let legacyState: ReturnType<typeof createInitialState> | undefined;
for (const { baseUrl, withImages, reelBox, remoteId, model } of [
  { baseUrl: `${guide}/v1`, withImages: false, reelBox: true, remoteId: 'video_42', model: 'reference' },
  { baseUrl: `${guide}/v1`, withImages: true, reelBox: true, remoteId: opaqueId, model: 'dmad_20' },
  { baseUrl: 'https://video-a.example.invalid/v1', withImages: false, reelBox: false, remoteId: 'video_alt_provider', model: 'sora-2' },
  { baseUrl: 'https://video-b.example.invalid/gateway/v1', withImages: true, reelBox: false, remoteId: 'video_alt_provider', model: 'sora-2' },
]) {
  let state = createInitialState();
  const usesNativeStatus = remoteId === 'video_42';
  const statusUrl = usesNativeStatus ? `${guide}/api/v1/jobs/42` : `${baseUrl}/videos/${remoteId}`;
  const contentUrl = usesNativeStatus ? `${statusUrl}/video?download=1` : `${statusUrl}/content`;
  state.settings.videoTaskApi = {
    ...state.settings.videoTaskApi, enabled: true, provider: 'generic', baseUrl, apiKey: key, model,
  };
  state.project.assets = images.map(({ id, name, mime, base64 }) => ({
    id, name, type: 'reference', role: 'composition', dataUrl: `data:${mime};base64,${base64}`,
    tags: [], createdAt: 1, updatedAt: 1,
  }));
  const ownerId = state.project.id;
  const requests: VideoDesktopRequest[] = [];
  const downloads: Parameters<VideoGenerationDesktop['downloadGeneratedMedia']>[0][] = [];
  const stages: VideoGenerationRuntime['stage'][] = [];
  const checkpoints = new Map<string, VideoGenerationTask>();
  const keys = new Map<string, string>();
  const queryResults = usesNativeStatus ? [
    { id: 42, status: 'pending', progress: '排队中', has_video: false },
    { id: 42, status: 'running', progress: '正在生成', has_video: false },
    { id: 42, status: 'done', progress: '已完成', has_video: true, error: '' },
  ] : [
    { id: remoteId, object: 'video', status: 'queued', progress: 0 },
    { id: remoteId, object: 'video', status: 'in_progress', progress: 15 },
    { id: remoteId, object: 'video', status: 'completed', progress: 100 },
  ];
  const draft: VideoGenerationDraft = {
    ...(!withImages ? { origin: 'custom', promptMode: 'raw' } : {}),
    name: '测试成片', backend: 'api',
    prompt: withImages ? '<Picture 1> 里的人走进 <Picture 2> 的街道。人物说：“<Picture 1> 在这里。”' : '场记板写着 <Picture 1>，镜头缓慢前推。',
    references: withImages ? [{ assetId: 'person', role: 'character' }, { assetId: 'scene', role: 'scene' }] : [],
    parameters: { duration: 8, aspect_ratio: '16:9' },
  };
  const desktop = {
    videoRequest: async (request) => {
      requests.push(request);
      if (request.method === 'POST') {
        const task = state.project.generationTasks[0];
        assert.equal(checkpoints.get(task.id)?.videoJob?.preparation?.phase, 'post-started');
        return jsonResponse({ id: remoteId, object: 'video', status: 'queued', progress: 0 });
      }
      const result = queryResults.shift();
      return jsonResponse(usesNativeStatus ? { job: result } : result);
    },
    downloadGeneratedMedia: async (request) => {
      downloads.push(request);
      return managed;
    },
    setVideoTaskCredential: async ({ taskId, apiKey }) => {
      keys.set(taskId, apiKey);
      return { persisted: true };
    },
    getVideoTaskCredential: async (taskId) => keys.get(taskId) || null,
    saveVideoTaskCheckpoint: async (task) => {
      checkpoints.set(task.id, structuredClone(task));
      return { persisted: true };
    },
  } satisfies Partial<VideoGenerationDesktop>;
  const engine = new VideoGenerationEngine({
    getState: () => state, setState: (update) => { state = update(state); },
    desktop: desktop as VideoGenerationDesktop, pollIntervalMs: 5,
    onRuntime: (_taskId, runtime) => { stages.push(runtime.stage); },
  });
  try {
    const taskId = await engine.start(draft);
    const getTask = () => state.project.generationTasks.find((candidate) => candidate.id === taskId) as VideoGenerationTask;
    assert.equal(getTask().status, 'submitted', getTask().error);
    if (remoteId === opaqueId) {
      legacyState = structuredClone(state);
      const legacyTask = legacyState.project.generationTasks[0] as VideoGenerationTask;
      delete legacyTask.remoteTaskId;
      legacyTask.status = 'unknown';
      legacyTask.videoJob!.stage = 'submission-unknown';
      legacyTask.videoJob!.preparation!.phase = 'post-started';
      delete legacyTask.videoJob!.submittedAt;
      legacyTask.error = '接口已响应但没有可用任务 ID';
    }
    for (let attempt = 0; attempt < 200 && !getTask().resultAssetId; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    const task = getTask();
    assert.equal(task.videoJob?.stage, 'succeeded', task.error || task.videoJob?.message);
    assert.equal(task.remoteTaskId, remoteId);
    assert.ok(task.resultAssetId);
    assert.ok(state.project.assets.some((asset) => asset.id === task.resultAssetId && asset.sourceVideoTaskId === taskId));
    assert.ok(stages.includes('queued'));
    assert.ok(stages.includes('running'));
    assert.ok(stages.includes('downloading'));
    assert.equal(task.videoJob?.snapshot.draft.prompt, draft.prompt);
    assert.equal(JSON.stringify(task).includes(key), false);
    assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
      ['POST', `${baseUrl}/videos`],
      ['GET', statusUrl],
      ['GET', statusUrl],
      ['GET', statusUrl],
    ]);
    assert.ok(requests.every(({ headers }) => headers?.Authorization === `Bearer ${key}`));
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0].url, contentUrl);
    assert.equal(downloads[0].headers?.Authorization, `Bearer ${key}`);
    assert.equal(downloads[0].projectId, ownerId);

    const wire = videoRequestOptions(requests[0]);
    if (withImages || !reelBox) {
      assert.match(wire.headers['Content-Type'], /^multipart\/form-data; boundary=/u);
      const form = await new Request(requests[0].url, { method: 'POST', headers: wire.headers, body: wire.body }).formData();
      assert.equal(form.get('model'), model);
      assert.equal(form.get('seconds'), model === 'dmad_20' ? null : '8');
      assert.equal(form.get('size'), model === 'dmad_20' ? null : '1280x720');
      assert.equal(form.get('prompt'), reelBox ? '@图片1 里的人走进 @图片2 的街道。人物说：“<Picture 1> 在这里。”' : draft.prompt);
      const files = form.getAll('input_reference');
      assert.equal(files.length, withImages ? images.length : 0);
      for (const [index, image] of (withImages ? images : []).entries()) {
        const file = files[index] as File;
        assert.equal(file.type, image.mime);
        assert.deepEqual(Buffer.from(await file.arrayBuffer()), Buffer.from(image.base64, 'base64'));
      }
    } else {
      assert.equal(wire.headers['Content-Type'], 'application/json');
      const body = JSON.parse(wire.body);
      assert.equal(body.model, 'reference');
      assert.equal(String(body.seconds), '8');
      assert.equal(body.size, '1280x720');
      assert.equal(body.prompt, draft.prompt);
      assert.equal('input_reference' in body, false);
    }
  } finally {
    engine.dispose();
  }
}

assert.ok(legacyState);
for (const trackingStopped of [false, true]) {
  let recoveredState = structuredClone(legacyState);
  const oldTask = recoveredState.project.generationTasks[0] as VideoGenerationTask;
  oldTask.videoJob!.trackingStopped = trackingStopped;
  if (trackingStopped) oldTask.videoJob!.stage = 'stopped';
  const savedTask = structuredClone(oldTask);
  const recoveryRequests: VideoDesktopRequest[] = [];
  let recoveredCheckpoint: VideoGenerationTask | undefined;
  let recoveryDownloads = 0;
  const recoveryDesktop = {
    getVideoTaskCheckpoint: async () => savedTask,
    getVideoTaskCredential: async () => key,
    saveVideoTaskCheckpoint: async (task) => {
      recoveredCheckpoint = structuredClone(task);
      return { persisted: true };
    },
    videoRequest: async (request) => {
      recoveryRequests.push(request);
      return jsonResponse({ id: opaqueId, object: 'video', status: 'completed', progress: 100 });
    },
    downloadGeneratedMedia: async (request) => {
      assert.equal(request.url, `${guide}/v1/videos/${opaqueId}/content`);
      assert.equal(request.headers?.Authorization, `Bearer ${key}`);
      recoveryDownloads += 1;
      return managed;
    },
  } satisfies Partial<VideoGenerationDesktop>;
  const recoveryEngine = new VideoGenerationEngine({
    getState: () => recoveredState,
    setState: (update) => { recoveredState = update(recoveredState); },
    desktop: recoveryDesktop as VideoGenerationDesktop,
    pollIntervalMs: 5,
    onRuntime: () => {},
  });
  try {
    await recoveryEngine.resume(savedTask.id);
    assert.equal(recoveredCheckpoint?.remoteTaskId, opaqueId);
    assert.equal(recoveredCheckpoint?.videoJob?.preparation?.phase, 'acknowledged');
    const getTask = () => recoveredState.project.generationTasks[0] as VideoGenerationTask;
    for (let attempt = 0; attempt < 200 && !getTask().resultAssetId; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    assert.equal(getTask().remoteTaskId, opaqueId);
    assert.equal(getTask().videoJob?.stage, 'succeeded', getTask().error);
    assert.ok(getTask().resultAssetId);
    assert.deepEqual(recoveryRequests.map(({ method, url }) => [method, url]), [['GET', `${guide}/v1/videos/${opaqueId}`]]);
    assert.equal(recoveryDownloads, 1);
  } finally {
    recoveryEngine.dispose();
  }
}

console.log('ReelBox and standard API video generation mock checks passed');
