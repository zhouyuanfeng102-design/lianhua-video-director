import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendRegeneratedImageResult,
  buildCurrentShotImageRegenerationVisualAnchor,
  buildImageRegenerationTask,
  canReconvertStoryboardImageTask,
  executeImageRegeneration,
  prepareCurrentShotImageRegenerationTask,
  resolveImageAssetCurrentShotRegenerationTask,
  resolveImageAssetRegenerationTask,
  resolveImageRegenerationSource,
} from '../src/imageRegeneration';
import { createInitialState } from '../src/storage';
import type { ImageGenerationTask, Location, Project, ReferenceAsset, Scene, Storyboard, VideoShot } from '../src/types';

const shot = (index: number): VideoShot => ({
  id: `shot-${index}`, index, startSec: (index - 1) * 5, endSec: index * 5,
  purpose: '雨巷对峙', subject: '月下剑客', action: '持剑看向对面的人', camera: '中景侧面机位',
  lighting: '街灯柔光', sound: '雨声', result: '握紧剑柄', transition: '顺接',
  referenceAssetIds: [], prompt: '当前镜头：月下剑客侧身面对巷口的人，目光锁定对方。', locked: false,
});
const board: Storyboard = {
  id: 'board-1', sceneId: 'scene-1', sourceStoryTitle: '雨巷', sourceStoryContent: '月下剑客与巷口的人相对而立。',
  workflow: 'drama', inputMode: 'text', durationSec: 10, durationPreset: 'custom',
  shotMode: 'exact', shotCount: 2, pace: 'standard', aspectRatio: '16:9', resolution: '1080p',
  audioMode: 'stereo', stylePresetId: 'cinematic', ruleSetId: 'timeline_director_cn', converterPresetId: 'converter',
  globalLock: '湿润青石街道', shots: [shot(1), { ...shot(2), camera: '镜头末尾下移至持剑的手部特写',
    prompt: '当前尾镜：月下剑客看向巷口对手，镜头最后下移，只拍握剑的手。' }],
  finalPrompt: '当前分镜全文', officialPromptZh: '', createdAt: 1, updatedAt: 2,
};
const original: ImageGenerationTask = {
  id: 'old-task', kind: 'image', assetKind: 'storyboard', imageVariant: 'last-frame', name: '雨巷尾帧',
  status: 'succeeded', backend: 'openai', model: 'old-image-model', width: 2048, height: 1152,
  sourceStoryboardId: board.id, sourceShotId: 'shot-2', resultAssetId: 'old-result',
  imageGenerationMode: 'image-to-image', prompt: '旧错误提示词：人物转头看摄影机。',
  conversionSource: '旧错误转换资料', conversionIdentityContext: '旧错误身份资料', converterSystemPrompt: '旧错误系统规则',
  referenceAssetIds: ['stale-image', 'second-reference'], primaryReferenceAssetIds: ['stale-image', 'second-reference'],
  referenceAssetSnapshots: ['stale-image', 'second-reference'].map((id) => ({
    id, name: id, type: 'character', role: 'character', relativePath: 'image/original.png', checksum: 'a'.repeat(64),
    managed: true, mediaType: 'image',
  })),
  imagePromptRuleSetId: 'old-rule', imagePromptRuleSetVersion: '0', imagePromptPresetId: 'old-preset',
  imagePromptPresetVersion: '0', imagePromptFormat: 'sd-tags', sourceFingerprint: 'stale-fingerprint',
  imageApiSnapshot: {
    version: 1, profileId: null, connectionFingerprint: 'c'.repeat(64), executionFingerprint: 'd'.repeat(64),
    config: { enabled: true, backend: 'openai', model: 'old-image-model' },
  },
  createdAt: 1, updatedAt: 1,
};
const oldAsset: ReferenceAsset = {
  id: 'old-result', name: '雨巷尾帧', type: 'last-frame', role: 'last-frame', tags: [],
  source: 'generated', sourceStoryboardId: board.id, sourceShotId: 'shot-2', imageVariant: 'last-frame',
  imageGenerationMode: 'image-to-image', prompt: original.prompt, visualAnchor: '旧错误画面描述',
  dataUrl: 'data:image/png;base64,AA==', createdAt: 1, updatedAt: 1,
};
const project = (): Project => ({
  ...createInitialState().project,
  id: 'current-shot-project', name: '雨巷', storyboards: [structuredClone(board)],
  characters: [], locations: [], props: [], scenes: [], sourceDocuments: [],
  assets: [structuredClone(oldAsset)], generationTasks: [structuredClone(original)],
});

test('current-shot action rebuilds text while retaining frozen reference inputs and original records', () => {
  const before = project();
  const snapshot = structuredClone(before);
  const seed = prepareCurrentShotImageRegenerationTask(before.generationTasks[0] as ImageGenerationTask, before);
  assert.equal(seed.prompt, '');
  assert.equal(seed.converterSystemPrompt, '');
  assert.equal(seed.imageGenerationMode, 'image-to-image');
  assert.deepEqual(seed.imageApiSnapshot, original.imageApiSnapshot);
  assert.equal(seed.imagePromptRuleSetId, undefined);
  assert.equal(seed.imagePromptFormat, undefined);
  assert.equal(seed.sourceFingerprint, undefined);
  assert.deepEqual(seed.referenceAssetSnapshots, original.referenceAssetSnapshots);
  assert.deepEqual(seed.referenceAssetIds, original.referenceAssetIds);
  assert.deepEqual(seed.primaryReferenceAssetIds, original.primaryReferenceAssetIds);
  assert.deepEqual([seed.width, seed.height, seed.sizeOverride], [original.width, original.height, original.sizeOverride]);
  assert.doesNotMatch(seed.conversionSource || '', /旧错误|stale-image/u);
  assert.match(seed.conversionSource || '', /当前尾镜|握剑的手/u);
  assert.doesNotMatch(seed.conversionIdentityContext || '', /旧错误身份资料/u);
  const anchor = buildCurrentShotImageRegenerationVisualAnchor(seed, before);
  assert.match(anchor, /持剑的手部特写/u);
  assert.doesNotMatch(anchor, /旧错误画面描述/u);
  assert.deepEqual(before, snapshot, 'preparation must not rewrite the existing H3, task, asset or bindings');
});

test('landscape storyboard regeneration rebuilds only explicit environment and static camera facts', () => {
  const location: Location = {
    id: 'location-courtyard',
    name: '雨巷庭院',
    description: '青石巷道通向一座围墙庭院，墙边有木门和石灯。',
    timeWeather: '夜晚，细雨',
    lighting: '门内暖光映在湿润石板上，巷道由冷色月光照明。',
    palette: '青灰色与柔和暖金色',
    fixedProps: '围墙、木门、石灯和排水沟',
    anchor: '木门位于庭院东墙，巷道沿墙向南延伸',
    assetIds: ['courtyard-reference'],
  };
  const scene: Scene = {
    id: 'scene-courtyard',
    title: '雨巷庭院',
    content: 'SCENE_STORY_SENTINEL：月下剑客走入庭院。',
    summary: 'SCENE_SUMMARY_SENTINEL：两个人在雨中相遇。',
    characterIds: [],
    locationId: location.id,
    propIds: [],
    storyboardIds: [],
    storyReferenceAssetIds: ['courtyard-reference'],
    createdAt: 1,
    updatedAt: 1,
  };
  const environmentReference: ReferenceAsset = {
    id: 'courtyard-reference', name: '庭院环境参考', type: 'location', role: 'scene',
    referenceRole: 'scene', dataUrl: 'data:image/png;base64,AA==', tags: [],
    createdAt: 1, updatedAt: 1,
  };
  const landscapeBoard: Storyboard = {
    ...board,
    sceneId: scene.id,
    sourceSceneSnapshots: [scene],
    sourceStoryTitle: 'STORY_TITLE_SENTINEL：月下对峙',
    sourceStoryContent: 'STORY_CONTENT_SENTINEL：月下剑客与巷口的人相对而立。',
    globalLock: 'GLOBAL_LOCK_SENTINEL：月下剑客的衣着与身份。',
    shots: [{ ...shot(1),
      subject: 'SHOT_SUBJECT_SENTINEL：月下剑客站在庭院内。',
      action: 'SHOT_ACTION_SENTINEL：月下剑客转身看向巷口。',
      space: '青石巷道、围墙木门与庭院石灯形成连续空间。',
      camera: '从巷口朝庭院观察的静止高位广角视点。',
      lighting: '门内暖光映在湿润石板上，巷道由冷色月光照明。',
    }],
  };
  const landscapeTask: ImageGenerationTask = {
    ...original,
    id: 'landscape-task',
    name: '雨巷庭院风景场景',
    assetKind: 'storyboard',
    imageVariant: 'landscape',
    sourceStoryboardId: landscapeBoard.id,
    sourceShotId: 'shot-1',
    imageGenerationMode: 'text-to-image',
    prompt: '旧有人物画面的最终提示词',
    conversionSource: '旧人物资料',
    conversionIdentityContext: '旧人物身份资料',
    converterSystemPrompt: '旧分镜规则',
    imagePromptRuleSetId: 'old-rule',
    imagePromptPresetId: 'old-preset',
  };
  const current: Project = {
    ...project(),
    storyboards: [landscapeBoard],
    locations: [location],
    scenes: [scene],
    assets: [environmentReference],
    generationTasks: [landscapeTask],
  };

  assert.equal(canReconvertStoryboardImageTask(landscapeTask, current), true);
  const seed = prepareCurrentShotImageRegenerationTask(landscapeTask, current);
  assert.equal(seed.imageVariant, 'landscape');
  assert.equal(seed.conversionIdentityContext, '');
  assert.deepEqual(seed.referenceAssetIds, ['courtyard-reference']);
  assert.match(seed.conversionSource || '', /青石巷道通向一座围墙庭院/u);
  assert.match(seed.conversionSource || '', /从巷口朝庭院观察的静止高位广角视点/u);
  assert.doesNotMatch(
    seed.conversionSource || '',
    /SCENE_STORY_SENTINEL|SCENE_SUMMARY_SENTINEL|STORY_TITLE_SENTINEL|STORY_CONTENT_SENTINEL|GLOBAL_LOCK_SENTINEL|SHOT_SUBJECT_SENTINEL|SHOT_ACTION_SENTINEL|月下剑客/u,
  );
  assert.match(seed.negativePrompt || '', /people.*characters/u);

  const replay = resolveImageRegenerationSource(seed, current);
  assert.equal(replay.conversionIdentityContext, '');
  assert.deepEqual(replay.referenceAssetIds, ['courtyard-reference']);
});

test('one current-shot task converts once, submits once and appends a separate result', async () => {
  const before = project();
  const seed = { ...prepareCurrentShotImageRegenerationTask(original, before), imagePromptFormat: 'natural-language' as const };
  const source = resolveImageRegenerationSource(seed, before);
  const created = buildImageRegenerationTask(seed, before, {
    id: 'new-task', timestamp: 20, backend: 'openai', model: 'current-model', source,
  });
  assert.equal(created.prompt, '');
  assert.equal(created.model, 'old-image-model', 'text rules can change without replacing the frozen image model');
  assert.equal(created.regenerationSourceTaskId, original.id);
  assert.equal(created.regenerationRootTaskId, original.id);
  const calls: string[] = [];
  const final = '湿润青石街道上的持剑手部特写，手指握紧剑柄，摄影机处于剑客侧面，背景巷口散焦，街灯映亮金属和皮革。';
  const result = await executeImageRegeneration(created, {
    referenceImages: ['same-original-pixels', 'same-original-pixels'], primaryReferenceImageCount: 2,
    convertPrompt: async () => { calls.push('convert'); return final; },
    persistPrompt: (prompt) => { calls.push('persist'); assert.equal(prompt, final); },
    generateImage: async (input) => {
      calls.push('image'); assert.equal(input.prompt, final);
      assert.deepEqual(input.referenceImages, ['same-original-pixels', 'same-original-pixels']);
      assert.deepEqual([input.width, input.height], [original.width, original.height]);
      return 'new-pixels';
    },
  });
  assert.deepEqual(calls, ['convert', 'persist', 'image']);
  assert.equal(result.generated, 'new-pixels');
  const queued = { ...before, generationTasks: [created, ...before.generationTasks] };
  const updated = appendRegeneratedImageResult(queued, { ...created, prompt: result.finalPrompt }, { ...oldAsset, id: 'new-result', prompt: final, updatedAt: 21 });
  assert.equal(updated.assets.length, 2);
  assert.deepEqual(updated.assets.find((asset) => asset.id === oldAsset.id), oldAsset);
  assert.deepEqual(updated.storyboards, before.storyboards);
  assert.deepEqual(updated.generationTasks.find((task) => task.id === original.id), original);
});

test('deleted source or changed boundary cannot silently fall back to the saved prompt', () => {
  const noBoard = { ...project(), storyboards: [] };
  assert.equal(canReconvertStoryboardImageTask(original, noBoard), false);
  assert.throws(() => prepareCurrentShotImageRegenerationTask(original, noBoard), /不会改用旧图片提示词/u);
  const moved = project();
  moved.storyboards[0].shots.push(shot(3));
  assert.equal(canReconvertStoryboardImageTask(original, moved), false);
  assert.throws(() => prepareCurrentShotImageRegenerationTask(original, moved), /对应首尾镜/u);
  assert.equal(canReconvertStoryboardImageTask({ ...original, assetKind: 'character' }, project()), false);
});

test('a missing original reference snapshot cannot be replaced by current-shot assets', () => {
  const current = { ...project(), generationTasks: [] };
  const api = createInitialState().settings.imageApi;
  assert.throws(() => resolveImageAssetRegenerationTask(oldAsset, current, api), /快照缺失/u);
  assert.throws(() => resolveImageAssetCurrentShotRegenerationTask(oldAsset, current, api), /快照缺失/u);
  const textAsset = { ...oldAsset, imageGenerationMode: 'text-to-image' as const };
  const resolved = resolveImageAssetCurrentShotRegenerationTask(textAsset, current, api);
  assert.ok(resolved);
  assert.equal(resolved.id, `asset-regeneration-${oldAsset.id}`);
  assert.equal(resolved.prompt, oldAsset.prompt, 'asset-card eligibility does not build conversion input until clicked');
  const seed = prepareCurrentShotImageRegenerationTask(resolved, current);
  assert.equal(seed.prompt, '');
  assert.match(seed.conversionSource || '', /当前尾镜/u);
  assert.equal(resolveImageAssetCurrentShotRegenerationTask(textAsset, { ...current, storyboards: [] }, api), null);
});

test('old custom-frame captions are replaced by current shot facts; explicit requested pixel size remains', () => {
  const current = project();
  const custom = { ...original, imageVariant: 'storyboard-frame' as const, imageFrameBatchId: 'old-batch',
    imageFrameIndex: 5, imageFrameCount: 9, imageFrameDescription: '旧错误瞬间：回头看观众。', imageFrameTimeSec: 7,
    sizeOverride: true, width: 1280, height: 720 };
  const seed = prepareCurrentShotImageRegenerationTask(custom, current);
  assert.equal(seed.imageFrameDescription, undefined);
  assert.equal(seed.imageFrameIndex, undefined);
  assert.equal(seed.imageFrameTimeSec, undefined);
  assert.equal(seed.imageFrameBatchId, undefined);
  assert.doesNotMatch(seed.conversionSource || '', /旧错误瞬间/u);
  assert.match(seed.conversionSource || '', /1280×720/u);
  assert.equal(seed.width, 1280);
  assert.equal(seed.height, 720);
  assert.equal(seed.sizeOverride, true);
});

test('failed current conversion makes no image request and ordinary saved-prompt replay still skips conversion', async () => {
  const current = project();
  const seed = prepareCurrentShotImageRegenerationTask(original, current);
  let imageCalls = 0;
  await assert.rejects(() => executeImageRegeneration(seed, {
    referenceImages: ['same-original-pixels', 'same-original-pixels'], primaryReferenceImageCount: 2,
    convertPrompt: async () => { throw new Error('converter unavailable'); },
    persistPrompt: () => { throw new Error('must not persist'); },
    generateImage: async () => { imageCalls += 1; },
  }), /converter unavailable/u);
  assert.equal(imageCalls, 0);
  await executeImageRegeneration({ ...original, imageGenerationMode: 'text-to-image' }, {
    referenceImages: [], primaryReferenceImageCount: 0,
    convertPrompt: async () => { throw new Error('ordinary saved-prompt replay must not convert'); },
    persistPrompt: () => { throw new Error('ordinary saved-prompt replay must not persist'); },
    generateImage: async (input) => { imageCalls += 1; assert.equal(input.prompt, original.prompt); },
  });
  assert.equal(imageCalls, 1);
});

test('old unconverted reference tasks without a surviving source cannot replay instructions or invent rule provenance', async () => {
  const noSource = { ...project(), storyboards: [] };
  const unconverted = { ...original,
    imagePromptRuleSetId: undefined, imagePromptPresetId: undefined,
    conversionSource: '', converterSystemPrompt: '', sourceFingerprint: 'direct-storyboard-image-v1-old',
  };
  const snapshot = structuredClone(unconverted);
  assert.throws(() => resolveImageRegenerationSource(unconverted, noSource), /没有经过图片提示词转换/u);
  const calls: string[] = [];
  await assert.rejects(() => executeImageRegeneration(unconverted, {
    referenceImages: ['original-a', 'original-b'], primaryReferenceImageCount: 2,
    convertPrompt: async () => { calls.push('convert'); return 'not used'; },
    persistPrompt: () => { calls.push('persist'); },
    generateImage: async () => { calls.push('image'); },
  }), /没有经过图片提示词转换/u);
  assert.deepEqual(calls, []);
  assert.deepEqual(unconverted, snapshot, 'historical prompt and empty rule trace remain untouched');
  const repairedSeed = prepareCurrentShotImageRegenerationTask(unconverted, project());
  assert.equal(repairedSeed.prompt, '');
  assert.ok(resolveImageRegenerationSource(repairedSeed, project()).conversionSource);
  assert.deepEqual(repairedSeed.referenceAssetSnapshots, original.referenceAssetSnapshots);
});

test('reference reconstruction fails before conversion when the frozen upload set is incomplete', async () => {
  assert.throws(() => prepareCurrentShotImageRegenerationTask({ ...original, referenceAssetSnapshots: [] }, project()), /快照缺失或不完整/u);
  const seed = prepareCurrentShotImageRegenerationTask(original, project());
  const calls: string[] = [];
  await assert.rejects(() => executeImageRegeneration(seed, {
    referenceImages: ['only-one-original'], primaryReferenceImageCount: 1,
    convertPrompt: async () => { calls.push('convert'); return 'not used'; },
    persistPrompt: () => { calls.push('persist'); },
    generateImage: async () => { calls.push('image'); },
  }), /实际读取 1 张/u);
  assert.deepEqual(calls, []);
});
