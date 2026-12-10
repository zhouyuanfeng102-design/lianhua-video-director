import assert from 'node:assert/strict';
import { regenerateSequenceReferencePrompt } from '../src/sequenceReferencePrompt';
import type { ConverterPreset, Storyboard, VideoSegment, VideoSequencePlan, VideoShot } from '../src/types';

const currentStory = '玉小刚在老槐树下等候。小舞走在宁荣荣前面，两人沿碎石路向他走去。小舞先看见他，在数步外停下并笑开。';
const nextStory = '小舞叫住玉小刚。玉小刚闻声转身，唤两人过来。';
const shotPrompt = (index: number, camera: string, action: string, space: string, direction: string) => [
  `【${[0, 5, 11][index]}s-${[5, 11, 15][index]}s】 主体：@小舞、@宁荣荣、@玉小刚（安静）正在 [${action}]（建立相遇关系）`,
  `空间：${space}`,
  '光影：薄雾晨光',
  `镜头：${camera}`,
  '台词：无',
  '音效：环境层-[轻风] 动作层-[碎石脚步] 情绪层-[无配乐]',
  `方向：${direction}`,
].join('；');
const oldCameras = [
  '固定中景，机位在行进方向侧前方，人物面向镜头，玉小刚在画面深处',
  '固定中景，机位在行进方向侧前方，人物面向镜头，玉小刚在画面深处',
  '固定近中景，机位在两人侧前方，看见小舞的脸，玉小刚在画面深处槐树下',
];
const oldActions = [
  '玉小刚在槐树下等候',
  '小舞和宁荣荣沿碎石路走向玉小刚',
  '小舞停下并笑开',
];
const oldSpaces = [
  '槐树在路边，玉小刚在树下',
  '小舞领先，宁荣荣在她侧后半步，两人沿路走向槐树',
  '两人停在离玉小刚数步的路上，槐树与玉小刚在前方',
];
const oldDirections = [
  '玉小刚面向宿舍方向，目光看向来路',
  '小舞与宁荣荣朝槐树方向行走',
  '小舞面朝玉小刚，目光落在他身上；宁荣荣随小舞停下',
];
const canonical = (cameras: string[]) => [0, 1, 2].map((index) => shotPrompt(
  index, cameras[index], oldActions[index], oldSpaces[index], oldDirections[index],
)).join('\n');
const fixedCamera = [
  '固定中景，从小路侧面看玉小刚在槐树下等候',
  '固定中景，从路侧观察两人沿路走近，玉小刚仍在树下前方',
  '固定近中景，从玉小刚肩旁稍偏侧拍，小舞停在数步外看向他的脸，玉小刚肩缘留在画面左侧',
];
const fixedCanonical = canonical(fixedCamera)
  .replace('小舞停下并笑开', '小舞认出玉小刚后停下并笑开')
  .replace('两人停在离玉小刚数步的路上，槐树与玉小刚在前方', '小舞停在玉小刚数步外，宁荣荣仍在她侧后半步')
  .replace('小舞面朝玉小刚，目光落在他身上；宁荣荣随小舞停下',
    '小舞面朝玉小刚，目光落在他身上；宁荣荣在小舞侧后半步停下');
const shotThreeStaging = '小舞停在数步外，目光落在玉小刚脸上。宁荣荣在小舞侧后半步停下，视线留在小舞身上。';

const shots: VideoShot[] = oldCameras.map((camera, index) => ({
  id: `meeting-shot-${index + 1}`,
  index: index + 1,
  startSec: [0, 5, 11][index],
  endSec: [5, 11, 15][index],
  subject: '小舞、宁荣荣、玉小刚',
  action: oldActions[index],
  purpose: '推进本段相遇',
  camera,
  lighting: '薄雾晨光',
  sound: '轻风和碎石脚步',
  result: '沿当前场面继续',
  transition: '同一场面切镜',
  space: oldSpaces[index],
  direction: oldDirections[index],
  dialogue: '无',
  performance: '',
  referenceAssetIds: [],
  locked: false,
  prompt: shotPrompt(index, camera, oldActions[index], oldSpaces[index], oldDirections[index]),
  sourceExcerpt: currentStory,
}));
const board: Storyboard = {
  id: 'meeting-board',
  sceneId: 'locust-tree',
  sourceStoryTitle: '槐树下的等候与走近',
  sourceStoryContent: currentStory + nextStory,
  workflow: 'drama',
  inputMode: 'text_reference',
  durationSec: 15,
  durationPreset: '15s',
  shotMode: 'exact',
  shotCount: 3,
  pace: 'standard',
  aspectRatio: '16:9',
  resolution: '2K',
  audioMode: 'stereo',
  stylePresetId: 'cinema',
  ruleSetId: '',
  converterPresetId: 'meeting-converter',
  globalLock: '',
  shots,
  finalPrompt: canonical(oldCameras),
  createdAt: 1,
  updatedAt: 1,
};
const currentSegment: VideoSegment = {
  id: 'meeting-current',
  index: 1,
  title: '槐树下的等候与走近',
  globalStartSec: 0,
  globalEndSec: 15,
  durationSec: 15,
  content: currentStory,
  summary: '小舞先认出等候的玉小刚并停步。',
  sourceSceneIds: ['locust-tree'],
  sourceBeatIds: [],
  narrativePurpose: '建立三人会面关系',
  entryState: '玉小刚在槐树下等候',
  exitState: '小舞在数步外停下并笑开',
  transitionHint: '从小舞笑开、将要开口处接续',
  status: 'ready',
};
const nextSegment: VideoSegment = {
  id: 'meeting-next',
  index: 2,
  title: '叫住与托出玉瓶',
  globalStartSec: 15,
  globalEndSec: 30,
  durationSec: 15,
  content: nextStory,
  summary: '小舞叫住玉小刚，玉小刚转身并唤两人过来。',
  sourceSceneIds: ['locust-tree'],
  sourceBeatIds: [],
  narrativePurpose: '开启交谈',
  entryState: '小舞刚停步笑开',
  exitState: '玉小刚唤两人靠近',
  transitionHint: '沿上一段停步状态开始',
  status: 'ready',
};
const plan: VideoSequencePlan = {
  id: 'meeting-plan',
  title: '槐树下相遇',
  sourceStoryTitle: '槐树下的等候与走近',
  sourceStoryContent: currentStory + nextStory,
  durationMode: 'fixed',
  totalDurationSec: 30,
  segmentDurationSec: 15,
  segmentationMode: 'fixed',
  fitStatus: 'balanced',
  segments: [currentSegment, nextSegment],
  createdAt: 1,
  updatedAt: 1,
};
const converter: ConverterPreset = {
  id: 'meeting-converter',
  name: '测试转换器',
  workflow: 'all',
  inputMode: 'all',
  scope: 'video',
  enabled: true,
  version: 'test',
  systemPrompt: '按本段原文整理已有镜头。',
  outputRules: '保持镜数、时间边界及原话归属。',
  updatedAt: 1,
};
const stages: string[] = [];
const result = await regenerateSequenceReferencePrompt({
  board: {
    ...board,
    sequencePlanId: plan.id,
    segmentId: currentSegment.id,
    segmentIndex: 1,
    segmentCount: 2,
    globalStartSec: 0,
    globalEndSec: 15,
    durationSec: currentSegment.durationSec,
    promptPlan: {
      canonicalPrompt: board.finalPrompt,
      durationSec: 15,
      aspectRatio: '16:9',
      resolution: '2K',
      audioMode: 'stereo',
      workflow: 'drama',
      inputMode: 'text_reference',
      shotIds: shots.map((shot) => shot.id),
      referenceAssetIds: [],
      constraints: [],
      trace: { ruleSetId: '', converterId: converter.id },
    },
  },
  segment: currentSegment,
  mode: 'regenerate',
  context: { assets: [], characters: [] },
  converter,
  clean: (text) => text,
  reviewWithAi: true,
  request: async (system, user, stage) => {
    stages.push(stage);
    if (stage === 'convert') {
      const data = JSON.parse(user);
      assert.equal(data.sourceStoryContent, currentStory);
      assert.ok(!user.includes('唤两人过来'));
      assert.deepEqual(data.shots.map(({ id }: { id: string }) => id), shots.map(({ id }) => id));
      assert.equal(data.shots[2].direction, oldDirections[2]);
      assert.equal(data.shots[2].result, shots[2].result);
      return JSON.stringify({ speechByShot: [], visualByShot: [{ shotIndex: 3, staging: shotThreeStaging }] });
    }
    if (stage === 'review') {
      const data = JSON.parse(user.match(/<video_staging_review_data>\s*([\s\S]*?)\s*<\/video_staging_review_data>/u)![1]);
      assert.equal(data.sourceStoryContent, currentStory);
      assert.equal(data.shots.length, 3);
      assert.match(data.shots[1].space, /小舞领先，宁荣荣在她侧后半步/u);
      assert.equal(data.shots[2].camera, oldCameras[2]);
      assert.equal(data.shots[2].staging, shotThreeStaging);
      assert.deepEqual(data.scheduledDialogueByShot.map(({ speech }: { speech: unknown[] }) => speech), [[], [], []]);
      assert.ok(!user.includes('老师？'));
      assert.ok(!user.includes('唤两人过来'));
      return JSON.stringify({
        canonicalPrompt: fixedCanonical,
        h3Prompt: [
          'integrated_multimodal_description:',
          '[Shot 1] 玉小刚在槐树下等候。',
          '[Shot 2] At 00:05.000，小舞走在前面，宁荣荣在她侧后半步，两人沿路走向玉小刚。',
          '[Shot 3] At 00:11.000\n从玉小刚肩旁稍偏侧拍。两人停下。',
          'overall_soundscape: 清晨轻风与碎石脚步声。',
          'non_diegetic_music: N/A',
        ].join('\n'),
        identityBindings: { version: 1, characters: [] },
        characterParticipation: { version: 1, characters: [] },
      });
    }
    const translation = JSON.parse(user) as { slots: Array<{ id: string; sourceText: string }> };
    assert.match(system, /逐镜原样传递每个人胸口和头部的朝向/u);
    assert.ok(translation.slots.some(({ sourceText }) => sourceText.includes('视线留在')));
    return JSON.stringify({
      slots: translation.slots.map((slot) => ({ id: slot.id, text: slot.sourceText
        .replace('从玉小刚肩旁稍偏侧拍', 'filmed slightly to the side from over Yu Xiaogang’s shoulder')
        .replace('小舞停在数步外，目光落在玉小刚脸上', 'Xiao Wu stops several steps away, looking at Yu Xiaogang’s face')
        .replace('宁荣荣在小舞侧后半步停下，视线留在小舞身上', 'Ning Rongrong stops half a step behind Xiao Wu and keeps her eyes on Xiao Wu')
        .replace('视线留在', 'keeps her eyes on ') })),
    });
  },
});

assert.deepEqual(stages, ['convert', 'review', 'translate']);
assert.deepEqual(result.shots.map(({ id, startSec, endSec }) => ({ id, startSec, endSec })),
  shots.map(({ id, startSec, endSec }) => ({ id, startSec, endSec })));
assert.deepEqual(result.shots.map(({ dialogue }) => dialogue), ['无', '无', '无']);
assert.equal(result.shots[2].camera, fixedCamera[2]);
assert.ok(result.officialPromptZh?.includes('从玉小刚肩旁稍偏侧拍'));
assert.ok(result.officialPromptEn?.includes('over Yu Xiaogang’s shoulder'));
assert.match(result.officialPromptZh || '', /\[Shot 3\] At 00:11\.000\n[\s\S]*宁荣荣在小舞侧后半步停下，视线留在小舞身上/u);
assert.match(result.officialPromptEn || '', /keeps her eyes on/u);
assert.ok(!result.officialPromptZh?.includes('老师？'));
assert.ok(!result.officialPromptEn?.includes('老师？'));
assert.doesNotMatch(result.officialPromptZh || '', /<d>/u);
assert.doesNotMatch(result.officialPromptEn || '', /<d>/u);
assert.match(result.shots[2].space || '', /宁荣荣仍在她侧后半步/u);
assert.match(result.shots[2].direction || '', /小舞面朝玉小刚，目光落在他身上/u);
console.log('H3 eyeline and blocking regression passed.');
