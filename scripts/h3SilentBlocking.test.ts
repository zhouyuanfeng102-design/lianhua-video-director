import assert from 'node:assert/strict';
import { regenerateSequenceReferencePrompt } from '../src/sequenceReferencePrompt';
import { createInitialState } from '../src/storage';
import { buildVideoApiBody } from '../src/videoGenerationApi';
import { prepareVideoH3ReferenceDraft } from '../src/videoH3ReferenceBinding';
import type { Character, ConverterPreset, ReferenceAsset, Storyboard, VideoTaskApiConfig } from '../src/types';

const distance = '周舟停在门槛内侧，林安站在房内，地砖在两人之间留出数步距离。';
const compressedDistance = '两人一开始就并肩挨在门口。';
const eyes = '周舟注视林安的脸，林安注视周舟。';
const savedSpace = `${distance}周舟停在门内。房内地砖延伸到门槛，两人之间相隔好几步。`;
const priorCamera = '摄影机缓慢推近林安上半身，周舟在画面纵深，双瞳清晰可辨。';
const priorLighting = '正面补光照亮周舟的两只瞳孔。';
const requestedFraming = '反应发生时从门槛方向取林安。';
const adoptedCamera = {
  position: '摄影机在周舟肩后偏侧',
  framing: '中景',
  motion: '固定',
  composition: '近侧只见周舟的肩背，林安在数步外面朝周舟，两人之间的地砖同框',
};
const adoptedLighting = '门外日光斜落在林安的面颊和两人之间的地砖上。';
const cameraEn = 'Only the back of 周舟’s shoulder is in the foreground. Several paces away Lin An faces 周舟 across the tiled floor';
const lightingEn = 'Daylight falls across Lin An’s cheek and the tiles between them.';
const distanceEn = '周舟 remains at the threshold. Several paces of tiled floor separate them.';
const eyesEn = '周舟 keeps her eyes on Lin An. Lin An looks at 周舟.';
const identity = '左眼绿、右眼蓝';
const identityEn = 'green left eye and blue right eye';
const referenceAnchor = `人物身份: 周舟：${identity}。`;
const firstFrame: ReferenceAsset = {
  id: 'blocking-opening', name: '开场构图', role: 'first-frame', type: 'first-frame',
  dataUrl: 'data:image/png;base64,AAAA', tags: [], createdAt: 1, updatedAt: 1,
};
const portrait: ReferenceAsset = {
  id: 'zhou-portrait', name: '周舟正脸参考', role: 'character', type: 'character',
  sourceEntityId: 'zhou', sourceEntityKind: 'character',
  dataUrl: 'data:image/png;base64,AAAB', tags: [], createdAt: 1, updatedAt: 1,
};
const character: Character = {
  id: 'zhou', name: '周舟', apparentAge: '成年', gender: '', race: '人类',
  appearance: identity, outfit: '绿衣', signatureProps: '', personality: '', motionHabits: '',
  anchor: '', negativeContinuity: '', assetIds: [portrait.id],
};
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const translateWithProtectedName = (text: string, chinese: string, english: string): string => {
  const pattern = chinese.split(character.name).map(escapeRegExp).join('(__H3_KEEP_\\d+__)');
  const replacement = english.split(character.name).map((part, index) => index ? `$${index}${part}` : part).join('');
  return text.replace(new RegExp(pattern, 'gu'), replacement);
};
const converter: ConverterPreset = {
  id: 'blocking-converter', name: '测试', workflow: 'all', inputMode: 'all', scope: 'video',
  enabled: true, version: 'test', systemPrompt: '保持源排程', outputRules: '普通六字段', updatedAt: 1,
};
const api: VideoTaskApiConfig = {
  enabled: true, provider: 'runninghub', endpoint: 'https://offline.test.invalid/run',
  statusEndpointTemplate: 'https://offline.test.invalid/status/{id}', apiKey: '', authHeader: 'Authorization',
  authScheme: 'Bearer', taskIdPath: 'id', statusPath: 'status', resultUrlPath: 'url',
  runningHubMappedFields: [
    { nodeId: 'text', fieldName: 'value', kind: 'prompt' },
    { nodeId: 'image', fieldName: 'image', kind: 'image', imageIndex: 0 },
    { nodeId: 'portrait', fieldName: 'image', kind: 'image', imageIndex: 1 },
  ],
  requestTemplate: JSON.stringify({ nodeInfoList: [
    { nodeId: 'text', fieldName: 'value', fieldValue: '' },
    { nodeId: 'image', fieldName: 'image', fieldValue: '' },
    { nodeId: 'portrait', fieldName: 'image', fieldValue: '' },
  ] }),
};

const cases = [
  {
    name: '无对白镜头继续相隔数步',
    sourceMovement: `抬眼看清周舟的异色瞳（${identity}），轻轻叹气，随后垂眼看地砖，再抬眼看回周舟`,
    movement: '抬眼认出周舟，轻轻叹气，随后垂眼看地砖，再抬眼看回周舟',
    result: '林安仍与周舟相隔数步',
    english: 'Lin An looks up, recognizes 周舟, and sighs softly. She lowers her gaze to the tiles and then looks back at 周舟. Lin An remains several paces from 周舟.',
  },
  {
    name: '靠近动作改变两人的距离',
    sourceMovement: '沿地砖向门槛走了两步，视线留在周舟脸上',
    movement: '沿地砖向门槛走了两步，视线留在周舟脸上',
    result: '林安在距周舟一步处停稳',
    english: 'Lin An crosses two tiles toward the threshold with her eyes on 周舟. Lin An stops one pace from 周舟.',
  },
];

for (const { name, sourceMovement, movement, result, english } of cases) {
  const firstShot = '【0s-7s】主体：@周舟正在 [迈进门槛停下]；空间：门厅；光影：日光；镜头：侧面中远景；台词：无；音效：无';
  const secondShot = `【7s-15s】主体：@林安正在 [${movement}]；空间：${distance}；光影：${priorLighting}；镜头：${priorCamera}；台词：无；音效：无`;
  const sourceStoryContent = `周舟迈进门槛停下。${distance}${eyes}林安${sourceMovement}。${result}。`;
  const board: Storyboard = {
    id: 'blocking-board', sceneId: 'room', workflow: 'drama', inputMode: 'text', sourceStoryContent,
    durationSec: 15, durationPreset: '15s', shotMode: 'exact', shotCount: 2, pace: 'standard', aspectRatio: '16:9',
    resolution: '2K', audioMode: 'stereo', stylePresetId: '', ruleSetId: '', converterPresetId: converter.id,
    globalLock: '', globalReferenceAssetIds: [], finalPrompt: `${firstShot}\n${secondShot}`, createdAt: 1, updatedAt: 1,
    extraRequirement: requestedFraming, cameraTerms: ['固定'], lightingTerms: ['自然侧光'],
    shots: [
      { id: 'opening', index: 1, startSec: 0, endSec: 7, subject: '周舟', action: '迈进门槛停下', camera: '侧面中远景',
        space: distance, direction: eyes, lighting: '日光', sound: '无', sourceExcerpt: '周舟迈进门槛停下。',
        referenceAssetIds: [], locked: true, prompt: firstShot },
      { id: 'reaction', index: 2, startSec: 7, endSec: 15, subject: '林安', action: movement, camera: priorCamera,
        space: savedSpace, direction: eyes, lighting: priorLighting, sound: '无', sourceExcerpt: `林安${sourceMovement}。${result}。`,
        referenceAssetIds: [], locked: false, prompt: secondShot },
    ],
  };
  const scheduled = { eventId: 'blocking-change', actor: '林安', movement, visibleResult: result, startSec: 9, endSec: 12 };
  const calls: string[] = [];
  const generated = await regenerateSequenceReferencePrompt({
    mode: 'regenerate',
    board,
    segment: {
      id: 'blocking-segment', index: 1, title: name, globalStartSec: 0, globalEndSec: 15, durationSec: 15,
      content: sourceStoryContent, summary: '', sourceSceneIds: [], sourceBeatIds: [], sourceShotIds: [],
      narrativePurpose: '', entryState: '', exitState: '', transitionHint: '', storyboardId: board.id, status: 'ready',
    },
    context: { characters: [character], assets: [portrait] }, converter,
    reviewWithAi: true, clean: (text) => text,
    request: async (system, user, stage) => {
      calls.push(stage);
      if (stage === 'convert') {
        const data = JSON.parse(user);
        assert.equal(data.shots[1].space, savedSpace);
        assert.equal(data.shots[1].direction, eyes);
        assert.equal(data.shots[1].subject, '林安');
        assert.deepEqual(data.shots[0].lockedPresentation, { camera: '侧面中远景', lighting: '日光' });
        assert.equal(data.creativeDirection.extraRequirement, requestedFraming);
        assert.deepEqual(data.creativeDirection.cameraTerms, ['固定']);
        assert.deepEqual(data.creativeDirection.lightingTerms, ['自然侧光']);
        for (const oldInstruction of [priorCamera, priorLighting]) assert.ok(!user.includes(oldInstruction));
        assert.ok(data.shots[1].sourceExcerpt.includes(sourceMovement));
        assert.match(system, /人物认出某一特征时，保留认出的对象和反应，把身份细节留在人物资料/u);
        return JSON.stringify({
          speechByShot: [], visualByShot: [
            { shotIndex: 1, staging: '周舟迈过门槛。',...(sourceMovement.includes('异色瞳') ? { actions: [] } : {}) },
            { shotIndex: 2, staging: distance + eyes, actions: [scheduled], camera: adoptedCamera, lighting: adoptedLighting },
          ],
        });
      }
      if (stage === 'review') {
        const data = JSON.parse(user.match(/<video_staging_review_data>\s*([\s\S]*?)\s*<\/video_staging_review_data>/u)![1]);
        assert.equal(data.shots[1].staging, distance + eyes);
        assert.equal(data.shots[1].space, undefined);
        assert.equal(data.shots[1].direction, undefined);
        assert.equal(data.shots[1].actions[0].actor, '林安');
        assert.equal(data.shots[1].subject, '林安');
        assert.equal(data.creativeDirection.extraRequirement, requestedFraming);
        for (const oldInstruction of [priorCamera, priorLighting]) assert.ok(!user.includes(oldInstruction));
        assert.deepEqual(data.shots[1].camera, adoptedCamera);
        assert.equal(data.shots[1].lighting, adoptedLighting);
        return JSON.stringify({
          canonicalPrompt: `${firstShot}\n${secondShot.replace(distance, compressedDistance)}`,
          h3Prompt: `integrated_multimodal_description:\n[Shot 1] ${referenceAnchor}\n周舟迈过门槛。\n[Shot 2] At 00:07.000 周舟与林安相望。\n`
            + 'overall_soundscape: 门厅安静。\nnon_diegetic_music: N/A',
          identityBindings: { version: 1, characters: [{ characterId: character.id, name: character.name, referenceAnchor }], performance: {
            version: 1, timeBase: 'clip', overallSoundscape: '门厅安静。', nonDiegeticMusic: 'N/A',
            characters: [{ characterId: character.id, name: character.name, visualDescription: identity }],
            shots: [
              { shotIndex: 1, startSec: 0, visualDescription: '周舟迈过门槛。', events: [] },
              { shotIndex: 2, startSec: 7, visualDescription: '周舟与林安相望。', events: [] },
            ],
          } },
          characterParticipation: { version: 1, characters: [
            { characterId: character.id, name: character.name, presence: 'visible', shotIndex: 1, evidence: '周舟' },
            { characterId: character.id, name: character.name, presence: 'visible', shotIndex: 2, evidence: '周舟' },
          ] },
        });
      }
      const { slots } = JSON.parse(user) as { slots: Array<{ id: string; sourceText: string }> };
      const phrases = [
        [distance, distanceEn], [eyes, eyesEn], [adoptedCamera.composition, cameraEn],
        [adoptedLighting, lightingEn], [identity, identityEn], [`林安${movement}。${result}。`, english],
        ['周舟迈过门槛。', '周舟 steps across the threshold.'], ['侧面中远景。', 'A medium-long shot from the side.'],
        ['日光。', 'Daylight.'], ['门厅安静。', 'The entry hall is quiet.'],
        ['摄影机在周舟肩后偏侧。中景。固定。', 'The camera holds a medium shot from behind and beside 周舟’s shoulder.'],
      ];
      return JSON.stringify({ slots: slots.map(({ id, sourceText }) => ({
        id, text: phrases.reduce((text, [chinese, translation]) => translateWithProtectedName(text, chinese, translation), sourceText),
      })) });
    },
  });
  assert.deepEqual(calls, ['convert', 'review', 'translate']);
  assert.ok(generated.finalPrompt.split('\n')[1].includes(distance));
  assert.ok(generated.finalPrompt.split('\n')[1].includes(result));
  assert.ok(generated.shots[1].camera.includes(adoptedCamera.composition));
  assert.equal(generated.shots[1].lighting, adoptedLighting);
  const chinese = generated.officialPromptZh!.split('[Shot 2]')[1];
  assert.ok(chinese.includes(distance));
  assert.ok(chinese.includes(eyes));
  assert.equal(generated.shots[1].space, distance + eyes);
  assert.equal(chinese.split(distance).length - 1, 1);
  assert.ok(chinese.indexOf(distance) < chinese.indexOf(result));
  assert.ok(chinese.includes(adoptedCamera.composition));
  assert.ok(chinese.includes(adoptedLighting));
  assert.match(generated.officialPromptZh!, new RegExp(identity, 'u'));
  assert.ok(!chinese.includes(identity));
  const englishBody = generated.officialPromptEn!;
  assert.ok(englishBody.includes(identityEn));
  assert.ok(englishBody.split('[Shot 2]')[1].includes(cameraEn), englishBody);
  for (const body of [generated.finalPrompt, chinese, englishBody]) {
    for (const oldInstruction of [compressedDistance, priorCamera, priorLighting]) assert.ok(!body.includes(oldInstruction));
  }
  for (const bindings of [generated.h3IdentityBindings, generated.h3IdentityBindingsEn]) {
    assert.deepEqual(bindings?.performance?.shots[1].events.map(({ eventId, startSec, endSec }) => [eventId, startSec, endSec]),
      [['blocking-change', 9, 12]]);
  }

  const project = createInitialState().project;
  project.assets = [firstFrame, portrait];
  project.characters = [character];
  project.storyboards = [generated];
  const prepared = prepareVideoH3ReferenceDraft(project, {
    name, prompt: generated.officialPromptEn!, backend: 'api', parameters: {},
    references: [{ assetId: firstFrame.id, role: 'first-frame' }, { assetId: portrait.id, role: 'character' }],
    source: { storyboardId: generated.id, language: 'en', promptFormat: 'h3' },
  }, { backend: 'api', api });
  const request = buildVideoApiBody(api, prepared.draft, ['uploaded-opening.png', 'uploaded-portrait.png']);
  const fields = request.nodeInfoList as Array<{ nodeId: string; fieldValue: string }>;
  const submitted = fields.find(({ nodeId }) => nodeId === 'text')!.fieldValue;
  const submittedSecond = submitted.split('[Shot 2]')[1];
  assert.equal(fields.find(({ nodeId }) => nodeId === 'image')?.fieldValue, 'uploaded-opening.png');
  assert.equal(fields.find(({ nodeId }) => nodeId === 'portrait')?.fieldValue, 'uploaded-portrait.png');
  assert.match(submitted, /composition from <Picture 1> applies at the start of Shot 1/u);
  assert.match(submitted, /周舟, whose face and clothes come from <Picture 2>/u);
  assert.match(submittedSecond, /Several paces of tiled floor separate them/u);
  assert.ok(submittedSecond.includes(eyesEn));
  assert.ok(submitted.includes(identityEn));
  assert.ok(submittedSecond.includes(cameraEn));
  assert.ok(submittedSecond.includes(lightingEn));
  for (const oldInstruction of [compressedDistance, priorCamera, priorLighting]) assert.ok(!submitted.includes(oldInstruction));
  assert.ok(submittedSecond.includes(english));
  assert.ok(submittedSecond.indexOf('Several paces') < submittedSecond.indexOf(english));
  assert.doesNotMatch(submittedSecond, /<d>/u);
  console.log(`PASS ${name}`);
}
