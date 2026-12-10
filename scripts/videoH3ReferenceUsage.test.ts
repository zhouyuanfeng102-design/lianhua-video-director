import assert from 'node:assert/strict';
import { createInitialState } from '../src/storage';
import { getH3PromptProtocolIssue, readH3PromptProtocol } from '../src/h3PromptProtocol';
import { prepareVideoH3ReferenceDraft, videoH3PictureNumbers } from '../src/videoH3ReferenceBinding';
import { renderH3PerformancePlan } from '../src/h3PerformancePlan';
import { buildVideoApiBody } from '../src/videoGenerationApi';
import { moveVideoReference, removeVideoReference, videoReferenceSelection } from '../src/videoReferenceSlots';
import type { Character, H3IdentityBindings, ReferenceAsset, Storyboard, VideoTaskApiConfig } from '../src/types';
import type { VideoGenerationDraft } from '../src/videoGenerationTypes';

let groups = 0;
const test = (name: string, run: () => void) => { run(); console.log(`PASS ${++groups} ${name}`); };
const imageNodes = ['141', '142', '143', '161', '175', '176'];
const api: VideoTaskApiConfig = {
  enabled: true, provider: 'runninghub', endpoint: 'https://reference-usage.test.invalid/run',
  statusEndpointTemplate: 'https://reference-usage.test.invalid/task/{id}', apiKey: '',
  authHeader: 'Authorization', authScheme: 'Bearer', taskIdPath: 'id', statusPath: 'status', resultUrlPath: 'url',
  runningHubImageRoles: ['general', 'general', 'general', 'general', 'general', 'general'],
  requestTemplate: JSON.stringify({ nodeInfoList: [
    { nodeId: '150', fieldName: 'value', fieldValue: '{{prompt}}' },
    ...imageNodes.map((nodeId, index) => ({ nodeId, fieldName: 'image', fieldValue: `{{image_${index + 1}}}` })),
    { nodeId: '186', fieldName: 'value', fieldValue: 15 },
  ] }),
  runningHubMappedFields: [{ nodeId: '150', fieldName: 'value', kind: 'prompt' },
    ...imageNodes.map((nodeId, imageIndex) => ({ nodeId, fieldName: 'image', kind: 'image' as const, imageIndex }))],
  runningHubH3ReferenceImages: [{ consumerNodeId: 'h3', images: imageNodes.map((nodeId, slotIndex) => ({
    inputName: `ref_images.ref_image_${slotIndex}`, source: { nodeId, inputName: 'image' },
    present: true, slotIndex, presentWhenUnselected: false,
  })) }],
};
const asset = (id: string, role: ReferenceAsset['role'], type: ReferenceAsset['type']): ReferenceAsset => ({
  id, name: id, role, type, tags: [], dataUrl: 'data:image/png;base64,AAAA', createdAt: 1, updatedAt: 1,
});
const person = (id: string, name: string): Character => ({ id, name, assetIds: [`${id}-image`],
  gender: '', race: '', apparentAge: '', appearance: '', outfit: '', signatureProps: '', personality: '', motionHabits: '', anchor: '', negativeContinuity: '' });
const fixture = (language: 'zh' | 'en' = 'en') => {
  const project = createInitialState().project;
  project.id = 'reference-usage-project'; project.characters = [person('mare', '马雷'), person('zesshi', '绝死绝命')];
  project.assets = [asset('opening', 'first-frame', 'first-frame'), asset('ending', 'last-frame', 'last-frame'),
    asset('hall', 'scene', 'location'), ...project.characters.map((character) => ({
      ...asset(`${character.id}-image`, 'character', 'character'), sourceEntityKind: 'character' as const, sourceEntityId: character.id,
    }))];
  project.locations = []; project.props = []; project.generationTasks = [];
  const anchors = language === 'en' ? ['Identity: 马雷, holding a wooden staff.', 'Identity: 绝死绝命, holding a scythe.']
    : ['人物身份：马雷，手持木杖。', '人物身份：绝死绝命，手持镰刀。'];
  const action = language === 'en'
    ? 'Zesshi faces Mare across the doorway. Her gaze, chest and forward kick point toward him.'
    : '绝死绝命与马雷隔门相向，视线、胸口与向前踢出的右脚均朝向马雷。';
  const prompt = `integrated_multimodal_description:\n[Shot 1] ${anchors.join(' ')} ${action}\n[Shot 2] At 00:04.000 ${action}\n[Shot 3] At 00:10.000 ${language === 'en' ? 'Mare steadies himself.' : '马雷站稳。'} <sound>撞击声</sound>\noverall_soundscape: N/A\nnon_diegetic_music: N/A`;
  const identities: H3IdentityBindings = { version: 1, characters: project.characters.map((character, index) => ({
    characterId: character.id, name: character.name, referenceAnchor: anchors[index],
  })) };
  const board = { id: 'saved-board', sceneId: '', shots: [], finalPrompt: prompt, officialPromptZh: prompt,
    officialPromptEn: prompt, officialPromptEnSource: prompt, h3IdentityBindings: identities, h3IdentityBindingsEn: identities,
    targetOutput: { targetModel: 'minimax-h3', prompt, referenceManifest: [], warnings: [] },
  } as unknown as Storyboard;
  project.storyboards = [board];
  const draft: VideoGenerationDraft = { name: '空清单五图', prompt, backend: 'api', parameters: {},
    source: { storyboardId: board.id, language },
    ...videoReferenceSelection(project.assets.map((entry) => ({ assetId: entry.id, role: entry.role }))),
  };
  return { project, draft, action, board };
};
const prepare = (input: ReturnType<typeof fixture>, draft = input.draft, connection = api) => (
  prepareVideoH3ReferenceDraft(input.project, draft, { backend: 'api', api: connection })
);
const nodesFor = (draft: VideoGenerationDraft) => {
  const body = buildVideoApiBody(api, draft, draft.references.map((reference) => `uploaded/${reference.assetId}.png`));
  return new Map((body.nodeInfoList as Array<{ nodeId: string; fieldValue: unknown }>).map((entry) => [entry.nodeId, entry.fieldValue]));
};
const withoutSubjectTokens = (prompt: string) => prompt.replace(/<Subject \d+> /gu, '');

test('空manifest五图的用途与人物身份到达实际RunningHub提示词节点，双语与镜头保持', () => {
  for (const language of ['zh', 'en'] as const) {
    const input = fixture(language); const before = structuredClone(input);
    const result = prepare(input);
    assert.deepEqual(result.draft.h3ReferenceBinding?.sourcePictures, [], 'selected slots never fabricate historical provenance');
    assert.equal(result.draft.h3ReferenceBinding?.basePrompt, input.draft.prompt);
    assert.match(result.draft.prompt, language === 'en' ? /<Picture 1> opening composition reference/u : /<Picture 1> 开场构图参考/u);
    assert.match(result.draft.prompt, language === 'en' ? /<Picture 2> ending composition reference/u : /<Picture 2> 结束构图参考/u);
    assert.match(result.draft.prompt, language === 'en'
      ? /<Subject \d+> is the place, referenced from <Picture 3>/u
      : /<Subject \d+> 是这处空间，视觉参考为 <Picture 3>/u);
    assert.match(result.draft.prompt, /partially_preserved/u);
    assert.doesNotMatch(result.draft.prompt, /腰头敞开|卡通标志|生殖器资料图|cartoon marks|genital reference|fastening open/u);
    assert.match(result.draft.prompt, language === 'zh'
      ? /<Picture 1>的构图用于第 1 镜开场。后续镜头按各自正文构图/u
      : /The composition from <Picture 1> applies at the start of Shot 1\. Later shots follow their written composition/u);
    assert.match(result.draft.prompt, language === 'zh'
      ? /人物站位、头身朝向、视线目标、动作和机位均按每镜正文/u
      : /Placement, body and head orientation, gaze targets, action, and camera position follow each written shot/u);
    assert.doesNotMatch(result.draft.prompt, /摄影机留在这个肩后|机位在他身旁|The camera stays behind that shoulder|the camera stays beside them/u);
    assert.doesNotMatch(result.draft.prompt, /environment layout and lighting reference|场景空间与光照参考/u);
    assert.match(result.draft.prompt, /<Subject 1> is 马雷 referenced from <Picture 4>/u);
    assert.match(result.draft.prompt, /<Subject 2> is 绝死绝命 referenced from <Picture 5>/u);
    assert.equal(withoutSubjectTokens(result.draft.prompt).split(input.action).length, 3, 'the authored actions are unchanged');
    assert.deepEqual(readH3PromptProtocol(result.draft.prompt)?.shots, readH3PromptProtocol(input.draft.prompt)?.shots);
    assert.equal(getH3PromptProtocolIssue(result.draft.prompt, result.draft.prompt, [1, 2, 3, 4, 5].map((n) => `<Picture ${n}>`)), undefined);
    assert.doesNotMatch(result.draft.prompt, /enforce.*frame|must match.*frame|强制.*关键帧|必须.*首帧/u);
    const nodes = nodesFor(result.draft);
    assert.equal(nodes.get('150'), result.draft.prompt);
    for (const [index, reference] of input.draft.references.entries()) assert.equal(nodes.get(imageNodes[index]), `uploaded/${reference.assetId}.png`);
    assert.equal(nodes.get('176'), ''); assert.equal(nodes.get('186'), 15);
    assert.equal(prepare(input, result.draft).draft.prompt, result.draft.prompt, 'preview and submit are idempotent');
    assert.equal(prepare(input, { ...result.draft, references: [] }).draft.prompt, input.draft.prompt, 'deselecting restores the authored text');
    assert.deepEqual(input, before, 'project, original prompt, references and source manifest are not rewritten');
  }
});

test('场景参考只跟随已关联的镜头，场景范围未知时仅保留图的职责', () => {
  for (const language of ['zh', 'en'] as const) {
    const input = fixture(language);
    const hall = language === 'en' ? 'The fixed layout of <Subject 3> remains in place.' : '本镜沿用<Subject 3>的固定布局。';
    const unlocated = prepare(input).draft.prompt;
    assert.ok(!unlocated.includes(hall));
    assert.match(unlocated, /<Subject 3>[:：]\s*partially_preserved - /u);
    input.board.shots = [1, 2, 3].map((index) => ({ index, referenceAssetIds: index === 2 ? [] : ['hall'] })) as Storyboard['shots'];
    const located = prepare(input).draft.prompt;
    const body = located.split('detailed_description:')[1];
    assert.ok(body.split('[Shot 2]')[0].includes(hall));
    assert.ok(!body.split('[Shot 2]')[1].split('[Shot 3]')[0].includes(hall));
    assert.ok(body.includes(`[Shot 3] At 00:10.000\n${hall}`));
    assert.match(located, /<Subject 3>[^\n]*\[Shot 1\](?:, |、)\[Shot 3\][^\n]*partially_preserved/u);
  }
});

test('取消只清空实际输入槽，Picture编号按模型仍接收的图片顺序更新', () => {
  const input = fixture(); const initial = prepare(input).draft;
  const removed = prepare(input, { ...initial, ...removeVideoReference(initial, 'opening') }).draft;
  assert.match(removed.prompt, /<Picture 1> ending composition reference/u);
  assert.match(removed.prompt, /<Subject \d+> is the place, referenced from <Picture 2>/u);
  assert.doesNotMatch(removed.prompt, /environment layout and lighting reference/u);
  const nodes = nodesFor(removed);
  assert.equal(nodes.get('141'), ''); assert.equal(nodes.get('142'), 'uploaded/ending.png');
  assert.equal(nodes.get('143'), 'uploaded/hall.png'); assert.equal(nodes.get('150'), removed.prompt);
  const dense = prepare(input, removed, { ...api, provider: 'generic', requestTemplate: undefined }).draft;
  assert.match(dense.prompt, /<Picture 1> ending composition reference/u);
  assert.match(dense.prompt, /<Subject \d+> is the place, referenced from <Picture 2>/u);
  assert.doesNotMatch(dense.prompt, /environment layout and lighting reference/u);
  const swapped = prepare(input, { ...initial, ...videoReferenceSelection(moveVideoReference(initial.references, 0, 1)) }).draft;
  assert.match(swapped.prompt, /<Picture 1> ending composition reference/u);
  assert.match(swapped.prompt, /<Picture 2> opening composition reference/u);
  const reorderedNodes = nodesFor(swapped);
  assert.equal(reorderedNodes.get('141'), 'uploaded/ending.png'); assert.equal(reorderedNodes.get('142'), 'uploaded/opening.png');
  assert.equal(prepare(input, swapped).draft.prompt, swapped.prompt);
});

test('已有清单的用途保留并按资产重映射，未证明的旧编号不会叠加第二套用途', () => {
  const input = fixture();
  const original = input.draft.prompt.replace('[Shot 1]', '[Shot 1] Environment from <Picture 9>.');
  const prepared = prepare(input).draft;
  const draft: VideoGenerationDraft = { ...prepared, prompt: original, h3ReferenceBinding: { ...prepared.h3ReferenceBinding!,
    basePrompt: original, renderedPrompt: original, sourcePictures: [{ number: 9, assetId: 'hall' }] } };
  const result = prepare(input, draft).draft;
  assert.match(result.prompt, /Environment from <Picture 3>/u);
  assert.doesNotMatch(result.prompt, /<Picture 3> environment layout/u, 'do not duplicate an authored image use');
  assert.match(result.prompt, /<Picture 1> opening composition reference/u);
  assert.match(result.prompt, /<Picture 2> ending composition reference/u);
  assert.equal(nodesFor(result).get('150'), result.prompt);
  const unproven = prepare(input, { ...draft, h3ReferenceBinding: { ...draft.h3ReferenceBinding!, sourcePictures: [] } });
  assert.equal(unproven.draft.prompt, original, 'unknown old tags are not reinterpreted from today\'s image order');
  assert.ok(unproven.warnings.some((warning) => warning.includes('未附加冲突引用')));
});

test('手改、冻结重试、无来源及未声明图片槽顺序继续保留正文', () => {
  const input = fixture(); const rendered = prepare(input).draft;
  const manual = { ...rendered, prompt: `${rendered.prompt}\n用户手改保留。` };
  assert.equal(prepare(input, manual).draft.prompt, manual.prompt);
  const frozen = { ...input.draft, reuseTaskId: 'historical-task' };
  assert.equal(prepare(input, frozen).draft, frozen);
  const noSource = { ...input.draft, source: undefined };
  assert.equal(prepare(input, noSource).draft.prompt, noSource.prompt);
  const mappedOnly = prepare(input, input.draft, { ...api, runningHubH3ReferenceImages: undefined }).draft;
  assert.match(mappedOnly.prompt, /<Subject \d+> is the place, referenced from <Picture 3>/u);
  assert.match(mappedOnly.prompt, /partially_preserved/u);
  assert.equal(prepare(input, input.draft, { ...api, runningHubH3ReferenceImages: undefined, runningHubMappedFields: undefined }).draft.prompt, input.draft.prompt);
});

test('六字段稿保持首镜与At切点，新增用途不污染对白或声音字面量', () => {
  const input = fixture('zh');
  const prepared = prepare(input).draft;
  const anchors = prepared.h3ReferenceBinding!.identities.characters.map((identity) => identity.referenceAnchor);
  const original = input.draft.prompt.replace('integrated_multimodal_description:',
    `subject_definitions:\n${anchors.join('\n')}\nsummary:\n人物交锋。\nretention_analysis:\n保留身份。\ndetailed_description:`)
    .replace(`[Shot 1] ${anchors.join(' ')}`, '[Shot 1]')
    .replace('撞击声', '原样<Picture 2>撞击声');
  const draft = { ...prepared, prompt: original, h3ReferenceBinding: { ...prepared.h3ReferenceBinding!, basePrompt: original, renderedPrompt: original } };
  const result = prepare(input, draft).draft;
  assert.equal(getH3PromptProtocolIssue(result.prompt, original, [
    ...[1, 2, 3, 4, 5].map((n) => `<Picture ${n}>`), '<Subject 1>', '<Subject 2>', '<Subject 3>',
  ]), undefined);
  assert.match(result.prompt, /<Subject 3> 是这处空间，视觉参考为 <Picture 3>/u);
  assert.match(result.prompt, /<Picture 2> 结束构图参考/u, 'a protected literal is not an existing image binding');
  assert.match(result.prompt, /<sound>原样<Picture 2>撞击声<\/sound>/u);
  assert.deepEqual(readH3PromptProtocol(result.prompt)?.sections, readH3PromptProtocol(original)?.sections);
});

test('一图兼有明确人物身份与构图用途时两种职责都保留', () => {
  const input = fixture();
  for (const character of input.project.characters) character.assetIds.push(input.project.assets[0].id);
  input.draft.references[0].characterIds = ['mare', 'zesshi'];
  const result = prepare(input).draft;
  assert.match(result.prompt, /<Picture 1> opening composition reference/u);
  assert.match(result.prompt, /<Subject 1> is 马雷 referenced from <Picture 1>, <Picture 4>/u);
  assert.match(result.prompt, /<Subject 2> is 绝死绝命 referenced from <Picture 1>, <Picture 5>/u);
  assert.equal(prepare(input, result).draft.prompt, result.prompt);
});

test('实际消费顺序同时驱动人物编号与图像用途，保持上传物理槽', () => {
  const input = fixture();
  const order = [5, 3, 4, 2, 0, 1];
  const reordered = { ...api, runningHubH3ReferenceImages: [{ consumerNodeId: 'h3',
    images: order.map((slotIndex) => api.runningHubH3ReferenceImages![0].images[slotIndex]),
  }] };
  assert.deepEqual(videoH3PictureNumbers(input.draft.references, { backend: 'api', api: reordered }).numbers, [4, 5, 3, 1, 2]);
  const result = prepare(input, input.draft, reordered).draft;
  assert.match(result.prompt, /<Picture 4> opening composition reference/u);
  assert.match(result.prompt, /<Picture 5> ending composition reference/u);
  assert.match(result.prompt, /<Subject \d+> is the place, referenced from <Picture 3>/u);
  assert.doesNotMatch(result.prompt, /environment layout and lighting reference/u);
  assert.match(result.prompt, /<Subject 1> is 马雷 referenced from <Picture 1>/u);
  assert.match(result.prompt, /<Subject 2> is 绝死绝命 referenced from <Picture 2>/u);
  const body = buildVideoApiBody(reordered, result, result.references.map((reference) => `uploaded/${reference.assetId}.png`));
  const nodes = new Map((body.nodeInfoList as Array<{ nodeId: string; fieldValue: unknown }>).map((entry) => [entry.nodeId, entry.fieldValue]));
  assert.equal(nodes.get('141'), 'uploaded/opening.png');
  assert.equal(nodes.get('161'), 'uploaded/mare-image.png');
  assert.equal(nodes.get('150'), result.prompt);
});

const phaseFixture = (language: 'zh' | 'en' = 'en') => {
  const input = fixture(language);
  for (const [index, time] of [3.5, 8.5, 13.5].entries()) {
    Object.assign(input.project.assets[index], { type: 'reference', role: 'composition', imageVariant: 'storyboard-frame',
      sourceStoryboardId: input.board.id, sourceShotId: `shot-${index + 1}`, imageFrameTimeSec: time,
      imageFrameIndex: index + 1, imageFrameCount: 3 });
    input.draft.references[index].role = (['first-frame', 'middle-frame', 'last-frame'] as const)[index];
  }
  input.board.shots = [1, 2, 3].map((index) => ({ id: `shot-${index}`, index })) as Storyboard['shots'];
  return input;
};

test('3.5/8.5/13.5秒分镜图片按已有阶段与镜号描述，不再由槽位冒充开场结束', () => {
  for (const language of ['zh', 'en'] as const) {
    const input = phaseFixture(language); const before = structuredClone(input);
    const result = prepare(input).draft;
    for (const [index, time] of [3.5, 8.5, 13.5].entries()) {
      assert.ok(result.prompt.includes(language === 'zh'
        ? `<Picture ${index + 1}> 本段 ${time} 秒、第 ${index + 1} 镜对应动作阶段的构图与空间参考`
        : `<Picture ${index + 1}> composition and spatial reference for the action phase at ${time}s in this clip (Shot ${index + 1})`));
    }
    assert.doesNotMatch(result.prompt, /<(?:Picture|Subject) \d+>[^\n]*(?:opening composition|ending composition|开场构图|结束构图|intermediate frame 1 progression)/u);
    assert.equal(withoutSubjectTokens(result.prompt).split(input.action).length, 3);
    assert.deepEqual(readH3PromptProtocol(result.prompt)?.shots, readH3PromptProtocol(input.draft.prompt)?.shots);
    assert.equal(prepare(input, result).draft.prompt, result.prompt);
    assert.deepEqual(input, before);
  }
});

test('表演计划渲染也使用阶段语义，其他段落参考不冒用当前段时间', () => {
  const input = phaseFixture();
  const identities = input.board.h3IdentityBindingsEn!;
  const rendered = renderH3PerformancePlan({ characters: identities.characters, language: 'en', plan: {
    version: 1, timeBase: 'clip', descriptionLanguage: 'en',
    characters: identities.characters.map((entry) => ({ characterId: entry.characterId, visualDescription: entry.name })),
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: input.action, events: [] }],
    overallSoundscape: 'footsteps', nonDiegeticMusic: 'N/A',
  } });
  input.board.officialPromptEn = rendered.prompt; input.board.officialPromptEnSource = input.board.officialPromptZh;
  input.board.h3IdentityBindingsEn = { version: 1, characters: rendered.characters, performance: rendered.plan, events: rendered.events };
  input.draft.prompt = rendered.prompt;
  const result = prepare(input).draft;
  assert.match(result.prompt, /<Picture 1> composition and spatial reference for the action phase at 3\.5s/u);
  assert.doesNotMatch(result.prompt, /opening composition|ending composition/u);
  assert.ok(result.prompt.includes(input.action));
  input.project.assets[0].sourceStoryboardId = 'different-clip';
  const other = prepare(input).draft;
  assert.match(other.prompt, /<Picture 1> composition and spatial reference for the depicted action phase/u);
  assert.doesNotMatch(other.prompt, /action phase at 3\.5s/u);
  delete input.project.assets[1].imageFrameTimeSec;
  assert.match(prepare(input).draft.prompt, /<Picture 2> composition and spatial reference for the action phase in Shot 2/u);
});

test('明确分镜首尾绑定与真正尾帧续接仍保留边界用途', () => {
  const input = phaseFixture();
  input.board.firstFrameAssetId = input.draft.references[0].assetId;
  input.board.lastFrameAssetId = input.draft.references[2].assetId;
  const explicit = prepare(input).draft;
  assert.match(explicit.prompt, /<Picture 1> opening composition reference/u);
  assert.match(explicit.prompt, /<Picture 3> ending composition reference/u);
  const tail = input.project.assets[0];
  Object.assign(tail, { type: 'last-frame', role: 'last-frame', imageVariant: 'last-frame', sourceVideoAssetId: 'previous-video', sourceTimeSec: 15 });
  delete input.board.firstFrameAssetId;
  assert.match(prepare(input).draft.prompt, /<Picture 1> opening composition reference/u);
});

test('实际前段末帧与批次预留在首镜具有相同职责，普通参考和历史重提沿用原稿', () => {
  for (const language of ['zh', 'en'] as const) {
    const input = fixture(language);
    const { project, board, draft } = input;
    const tail = project.assets[0];
    const video = { ...tail, id: 'previous-video', type: 'video' as const, relativePath: 'video/previous.mp4',
      sourceStoryboardId: 'previous-board' };
    project.assets.push(video);
    Object.assign(tail, { type: 'last-frame', sourceVideoAssetId: video.id });
    Object.assign(board, { sequencePlanId: 'sequence', segmentId: 'current' });
    project.sequencePlans = [{ id: 'sequence', segments: [
      { index: 2, id: 'previous', storyboardId: video.sourceStoryboardId },
      { index: 3, id: 'current', storyboardId: board.id },
    ] }] as typeof project.sequencePlans;
    const saved = prepare(input).draft;
    const opening = language === 'en' ? '[Shot 1]\nAt 0.00 seconds, continue from <Picture 1>'
      : '[Shot 1]\n本段0.00秒承接<Picture 1>';
    assert.ok(saved.prompt.includes(opening));
    assert.ok(nodesFor(saved).get('150') === saved.prompt);
    assert.equal(prepare(input, saved).draft.prompt, saved.prompt);
    const general = { ...draft, references: draft.references.map((ref, index) =>
      index === 0 ? { ...ref, role: 'general' as const } : ref) };
    const fromTail = prepare(input, general).draft;
    assert.ok(fromTail.prompt.includes(opening));
    assert.match(fromTail.prompt, /^<Picture 1> (?:is the preceding clip’s final frame|是上一段成片的末帧)/mu);
    assert.doesNotMatch(fromTail.prompt, /appearance only|只参考外观/u);
    assert.deepEqual(fromTail.references, general.references);
    const waiting = { ...general, references: general.references.map((ref, index) =>
      index === 0 ? { ...ref, assetId: 'reserved-pending-frame' } : ref) };
    const pending = prepareVideoH3ReferenceDraft(project, waiting, { backend: 'api', api, previousTailIndex: 0 }).draft;
    assert.equal(pending.prompt, fromTail.prompt);
    const single = `integrated_multimodal_description:\n${input.action}\n\noverall_soundscape: N/A\nnon_diegetic_music: N/A`;
    const legacy = { ...draft, prompt: single, references: [draft.references[0]], h3ReferenceBinding: {
      version: 1 as const, projectId: project.id, sourceLanguage: language, basePrompt: single, renderedPrompt: single,
      identities: { version: 1 as const, characters: [] },
    } };
    const unmarked = prepare(input, legacy).draft;
    assert.ok(unmarked.prompt.startsWith(`integrated_multimodal_description:\n${opening.split('\n')[1]}`));
    assert.ok(unmarked.prompt.endsWith(single.slice(single.indexOf(input.action))));
    assert.equal(prepare(input, unmarked).draft.prompt, unmarked.prompt);
    assert.equal(prepare(input, { ...draft, reuseTaskId: 'frozen' }).draft.prompt, draft.prompt);
    tail.sourceVideoAssetId = 'unrelated-video';
    assert.equal(prepare(input).draft.prompt.includes(opening), false);
    assert.match(prepare(input, general).draft.prompt, /appearance only|只参考外观/u);
  }
});

console.log(`${groups} H3 reference-use groups passed (synthetic fixtures and local request serialization only).`);
