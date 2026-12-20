import assert from 'node:assert/strict';
import { h3PerformanceSpeakerTokens, normalizeH3DialogueLanguageTags, normalizeH3PerformancePlan, omitIdentityAlreadyWritten, parseH3PerformancePlan, renderH3PerformancePlan } from '../src/h3PerformancePlan';
import { H3_EXISTING_SOUND_SUMMARY_ZH } from '../src/h3DeliverySections';
import { H3_IDENTITY_BINDINGS_RULE, H3_PERFORMANCE_DELIVERY_RULE } from '../src/h3IdentityBindings';
import { DIALOGUE_PERFORMANCE_TIMING_RULE } from '../src/audioPromptPolicy';
import { readH3PromptProtocol } from '../src/h3PromptProtocol';
import type { H3IdentityBindings, H3PerformancePlan } from '../src/types';

const savedDialogue = '<d>[中文] 原话 [中文] 与标点……<scenetrans></d>';
assert.equal(normalizeH3DialogueLanguageTags(savedDialogue), '<d>[Chinese] 原话 [中文] 与标点……<scenetrans></d>');
assert.equal(savedDialogue, '<d>[中文] 原话 [中文] 与标点……<scenetrans></d>', 'new output formatting does not mutate the saved source');
assert.equal(normalizeH3DialogueLanguageTags('<d>[zh-cn] 原话</d> <d>[英语] Hello.</d> <d>[Japanese] はい。</d>'),
  '<d>[Chinese] 原话</d> <d>[English] Hello.</d> <d>[Japanese] はい。</d>');
for (const rule of [DIALOGUE_PERFORMANCE_TIMING_RULE, H3_PERFORMANCE_DELIVERY_RULE]) {
  assert.match(rule, /不靠强制加速朗读塞词/u, 'existing planning calls protect intelligible speech instead of forcing a faster reading');
  assert.match(rule, /不删原话、不删动作、不把后一句留到窗外/u, 'speech clarity cannot discard the rest of the assigned story');
  assert.doesNotMatch(rule, /固定时长装不下时按先后加快/u);
}

const characters: H3IdentityBindings['characters'] = [
  { characterId: 'wolf', name: '贝里尤洛', speakerToken: '(S1)', referenceAnchor: '旧贝里尤洛 (S1)' },
  { characterId: 'shalltear', name: '夏提雅', speakerToken: '(S2)', referenceAnchor: '旧夏提雅 (S2)' },
  { characterId: 'aura', name: '亚乌拉', speakerToken: '(S3)', referenceAnchor: '旧亚乌拉 (S3)' },
];
const segment4: H3PerformancePlan = {
  version: 1, timeBase: 'shot', descriptionLanguage: 'zh',
  characters: [
    { characterId: 'wolf', visualDescription: '兽人氏族王', voiceDescription: '已确认的成年男性声线' },
    { characterId: 'shalltear', visualDescription: '身穿红铠的女性' },
    { characterId: 'aura', visualDescription: '穿白衣的黑暗精灵女性', voiceDescription: '已确认的女性声线' },
  ],
  shots: [
    { shotIndex: 1, startSec: 0, visualDescription: '贝里尤洛走到两人面前。', events: [
      { eventId: 'greeting', kind: 'speech', dialogueId: 'b1-d7', speakerCharacterIds: ['wolf'], listenerCharacterIds: ['shalltear', 'aura'],
        startSec: 3, endSec: 4.6, channel: 'on-screen', language: 'Chinese', text: '让你们久等了。' },
    ] },
    { shotIndex: 2, startSec: 6.5, visualDescription: '三人保持面对面的站位。', events: [
      { eventId: 'look', kind: 'visual', startSec: 0, endSec: 4.5,
        sourceFact: '没有看见与龙僵持不下的矮人和戴着骷髅头盔的家伙。',
        description: '贝里尤洛沉默地环视王都方向，目光回到红铠，眉头微锁。', silentCharacterIds: ['wolf', 'shalltear', 'aura'],
        soundDescription: '环视动作期间保留衣料的轻微摩擦声。' },
      { eventId: 'question', kind: 'speech', dialogueId: 'b1-d8', speakerCharacterIds: ['aura'], listenerCharacterIds: ['wolf', 'shalltear'],
        startSec: 5, endSec: 6.6, channel: 'on-screen', language: 'Chinese', text: '是喔，你谁啊？', delivery: '随意而不屑',
        reactions: [{ characterId: 'wolf', description: '保持审视', presence: 'visible' }] },
    ] },
  ], overallSoundscape: '', nonDiegeticMusic: 'N/A',
};

let groups = 0;
const test = (name: string, run: () => void): void => { run(); console.log(`PASS ${++groups} ${name}`); };

assert.match(H3_PERFORMANCE_DELIVERY_RULE, /后出现于本段的事件继续写在后镜/u);
assert.match(H3_PERFORMANCE_DELIVERY_RULE, /最后一镜在本段已确认的事件窗口内写出最后一个已分配事件的当前结果/u);
assert.match(H3_PERFORMANCE_DELIVERY_RULE, /人已经靠着家具时，第一句用身体写出接触高度：后腰抵着的边留在腰的高度/u);
assert.match(H3_PERFORMANCE_DELIVERY_RULE, /手里的衣领是这一套的衣领/u);
assert.match(H3_IDENTITY_BINDINGS_RULE, /写上的是这一镜开场时还在身上的那一套/u);

test('a model written line is kept and not followed by a wordless stamp', () => {
  const line = '这道第三题，先看这一步。';
  const rendered = renderH3PerformancePlan({
    plan: {
      version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
      characters: [{ characterId: 'lead', name: '主角' }, { characterId: 'sister', name: '妹妹' }],
      shots: [{
        shotIndex: 1, startSec: 0, visualDescription: '书桌侧面。',
        events: [{
          eventId: 'explain', kind: 'visual', startSec: 0.5, endSec: 3,
          description: `主角一边把左手从桌面收下。主角说：<d>[Chinese] ${line}</d>`,
          silentCharacterIds: ['lead', 'sister'],
          soundDescription: '瓶盖发出很轻的一声嘶。',
        }],
      }],
      overallSoundscape: '', nonDiegeticMusic: 'N/A',
    },
    characters: [
      { characterId: 'lead', name: '主角', referenceAnchor: '主角' },
      { characterId: 'sister', name: '妹妹', referenceAnchor: '妹妹' },
    ],
    language: 'zh',
  });
  assert.match(rendered.body, /<d>\[Chinese\] 这道第三题，先看这一步。<\/d>/u);
  assert.doesNotMatch(rendered.body, /你看这道题|你看这道第三题|保持无言/u);
  assert.match(rendered.body, /瓶盖发出很轻的一声嘶/u);
});

test('segment 4 converts the declared shot clock once and never voices the source observation', () => {
  const untouched = JSON.stringify(segment4);
  const rendered = renderH3PerformancePlan({ plan: segment4, characters, language: 'zh' });
  assert.equal(rendered.plan.timeBase, 'clip');
  assert.equal(rendered.plan.shots[1].events[1].startSec, 11.5);
  assert.equal(rendered.plan.shots[1].events[1].endSec, 13.1);
  assert.deepEqual(normalizeH3PerformancePlan(rendered.plan), rendered.plan);
  assert.equal(JSON.stringify(segment4), untouched);
  assert.match(rendered.prompt, /本段11\.50–13\.10秒，亚乌拉 \(S2\)，已确认的女性声线，说：/u);
  assert.doesNotMatch(rendered.prompt, /人物身份: 贝里尤洛 \(S1\)|人物身份: 亚乌拉 \(S2\)/u);
  assert.match(rendered.prompt, /贝里尤洛走到两人面前/u);
  assert.doesNotMatch(rendered.prompt, /亚乌拉的胸口和眼睛留在贝里尤洛与夏提雅身上/u);
  assert.match(rendered.prompt, /沉默地环视王都方向/u);
  const quietAction = rendered.events.find((event) => event.eventId === 'look')!.referenceAnchor!;
  assert.match(quietAction, /贝里尤洛与夏提雅与亚乌拉在这个动作中保持无言/u);
  const englishVisual = renderH3PerformancePlan({ plan: { version: 1, timeBase: 'clip', shots: [{
    shotIndex: 1, startSec: 0, visualDescription: 'The two walk beside each other.', events: [{
      kind: 'visual', eventId: 'walk', startSec: 0, endSec: 3, silentCharacterIds: ['wolf', 'aura'],
      description: 'They exchange a quiet laugh.', soundDescription: 'Soft footsteps brush the floor.',
    }],
  }], overallSoundscape: '', nonDiegeticMusic: 'N/A' }, characters, language: 'en' });
  assert.match(englishVisual.body, /quiet laugh\. 贝里尤洛 and 亚乌拉 remain wordless during this action\. Soft footsteps/u);
  assert.doesNotMatch(englishVisual.body, /<d>|\(S\d+\)/u);
  assert.doesNotMatch(rendered.prompt, /矮人|骷髅|与龙僵持/u);
  assert.match(rendered.prompt, /衣料的轻微摩擦声/u);
  assert.ok(rendered.prompt.includes(`overall_soundscape:\n${H3_EXISTING_SOUND_SUMMARY_ZH}`));
  assert.equal(rendered.characters.find((entry) => entry.characterId === 'shalltear')?.speakerToken, undefined);
  assert.doesNotMatch(rendered.prompt, /夏提雅 \(S2\)|旧夏提雅|旧贝里尤洛/u);
  assert.deepEqual(readH3PromptProtocol(rendered.prompt)?.sections,
    ['integrated_multimodal_description', 'overall_soundscape', 'non_diegetic_music']);
});

const segment5: H3PerformancePlan = {
  ...segment4, timeBase: 'clip', descriptionLanguage: 'en', characters: segment4.characters?.map((entry) => ({ ...entry, visualDescription: entry.characterId === 'shalltear' ? 'a woman in red armor' : 'the established visual identity', voiceDescription: 'the established voice' })),
  shots: [
    { shotIndex: 1, startSec: 0, visualDescription: 'The three characters face each other.', events: [
      { eventId: 'intro', kind: 'speech', dialogueId: 'b1-d9', speakerCharacterIds: ['wolf'], startSec: 0.5, endSec: 4.1, channel: 'on-screen', language: 'Chinese', text: '请问二位是？' },
      { eventId: 'declaration', kind: 'speech', dialogueId: 'b1-d10', speakerCharacterIds: ['shalltear'], listenerCharacterIds: ['wolf'], startSec: 4.6, endSec: 7.8, channel: 'on-screen', language: 'Chinese', text: '我们是受共同前来此地的伟大君王命令，来此支配你们的。' },
    ] },
    { shotIndex: 2, startSec: 8.2, visualDescription: 'The red armor remains in view.', events: [
      { eventId: 'repeat', kind: 'speech', dialogueId: 'b1-d11', speakerCharacterIds: ['wolf'], listenerCharacterIds: ['shalltear'], startSec: 9, endSec: 10.2, channel: 'on-screen', language: 'Chinese', text: '支配？' },
      { eventId: 'command', kind: 'speech', dialogueId: 'b1-d12', speakerCharacterIds: ['shalltear'], listenerCharacterIds: ['wolf'], startSec: 10.6, endSec: 14.4, channel: 'on-screen', language: 'Chinese', text: '没错，我们的君王是为了支配你们而来的，下跪低头吧。', delivery: 'calm and commanding',
        reactions: [{ characterId: 'wolf', description: 'keeps an attentive gaze', presence: 'visible' }, { characterId: 'aura', description: 'watches the exchange', presence: 'visible' }] },
    ] },
  ],
};

test('segment 5 renders the complete command with its owner, lip action and silent listeners', () => {
  const rendered = renderH3PerformancePlan({ plan: segment5, characters, language: 'en' });
  const command = rendered.events.find((event) => event.dialogueId === 'b1-d12')!.referenceAnchor!;
  assert.doesNotMatch(command, /贝里尤洛 keeps their mouth closed/u);
  assert.doesNotMatch(command, /The camera shows a readable view of 夏提雅's mouth|This torso remains connected from these shoulders to these hips/u);
  assert.match(command, /From 10\.60 to 14\.40 seconds of this clip, 夏提雅 \(S2\), the established voice, says:/u);
  assert.doesNotMatch(command, /lips move with the words|speaks on-screen/u);
  assert.match(command, /<d>\[Chinese\] 没错，我们的君王是为了支配你们而来的，下跪低头吧。<\/d>/u);
  assert.doesNotMatch(command, /夏提雅 keeps the chest and eyes toward 贝里尤洛/u);
  assert.match(command, /贝里尤洛 listens without speaking, with no speaking lip movement/u);
  assert.match(command, /The mouth shapes of this line remain on the mouth of 夏提雅\./u);
  assert.match(command, /贝里尤洛's mouth remains closed\./u);
  assert.match(command, /亚乌拉's mouth remains closed\./u);
  assert.doesNotMatch(command, /夏提雅's mouth remains closed/u);
  assert.match(command, /亚乌拉 remains silent: watches the exchange/u);
  assert.doesNotMatch(command, /贝里尤洛 \(S1\) speaks on-screen|夏提雅 remains silent|to 夏提雅 \(S2\) seconds/u);
  assert.equal(rendered.characters.find((entry) => entry.characterId === 'aura')?.speakerToken, undefined);
});

test('reference image order changes pictures only; subjects, voices, exact dialogue and anchors remain paired', () => {
  const input = { plan: segment5, characters, language: 'en' as const, mode: 'full-reference' as const,
    subjectTokens: new Map([['wolf', '<Subject 9>'], ['shalltear', '<Subject 2>'], ['aura', '<Subject 6>']]) };
  const first = renderH3PerformancePlan({ ...input, characterPictures: new Map([['wolf', [5]], ['shalltear', [3]], ['aura', [4]]]), pictureUses: [{ number: 1, role: 'first-frame' }] });
  const second = renderH3PerformancePlan({ ...input, characterPictures: new Map([['wolf', [3]], ['shalltear', [5]], ['aura', [4]]]) });
  assert.deepEqual(first.speakerTokens, second.speakerTokens);
  assert.match(first.prompt, /<Subject 2> is 夏提雅, whose face and clothes come from <Picture 3>/u);
  assert.match(second.prompt, /<Subject 2> is 夏提雅, whose face and clothes come from <Picture 5>/u);
  assert.doesNotMatch(first.prompt, /<Subject 2> is 夏提雅 \(S2\)/u);
  assert.match(first.prompt, /<Subject 2> 夏提雅 \(S2\), the established voice, says:/u);
  assert.deepEqual(readH3PromptProtocol(first.prompt)?.sections,
    ['subject_definitions', 'summary', 'retention_analysis', 'detailed_description', 'overall_soundscape', 'non_diegetic_music']);
  for (const entry of first.characters) assert.equal(first.prompt.split(entry.referenceAnchor).length - 1, 1);
  assert.deepEqual(first.prompt.match(/<d>[\s\S]*?<\/d>/gu), second.prompt.match(/<d>[\s\S]*?<\/d>/gu));
  const withOtherSubject = renderH3PerformancePlan({ plan: segment5, characters, language: 'en', mode: 'full-reference',
    subjectTokens: new Map([['wolf', '<Subject 2>']]), characterAudio: new Map([['shalltear', [7]]]),
    subjectDefinitions: '<Subject 1> is the authored castle.\n<Picture 8> is the opening composition reference.',
    pictureUses: [{ number: 8, role: 'first-frame' }] });
  assert.equal(withOtherSubject.characters.find((entry) => entry.characterId === 'shalltear')?.subjectToken, '<Subject 3>');
  assert.match(withOtherSubject.prompt, /夏提雅 \(S2\), the established voice, with the voice referenced from <Audio 7>, says:/u);
  assert.doesNotMatch(withOtherSubject.prompt, /is 夏提雅 \(S2\), with the voice referenced from <Audio 7>/u);
  assert.equal(withOtherSubject.prompt.match(/<Picture 8> is the opening composition reference/gu)?.length, 1);

  const duplicateAnchor = first.characters[0].referenceAnchor;
  const duplicateDefinitions = renderH3PerformancePlan({ ...input, characters: first.characters,
    characterPictures: new Map([['wolf', [5]], ['shalltear', [3]], ['aura', [4]]]),
    subjectDefinitions: `${duplicateAnchor}\n${duplicateAnchor}` });
  assert.equal(duplicateDefinitions.prompt.split(duplicateAnchor).length - 1, 1,
    'identity anchors remain unique when an older definitions block repeats them');
});

test('explicit voiceover, internal voice, non-verbal voice and simultaneous speech retain their channels', () => {
  const plan: H3PerformancePlan = { version: 1, timeBase: 'clip', characters: [{ characterId: 'narrator', name: '叙述者', presence: 'offscreen', visualDescription: '', voiceDescription: 'the established narration voice' }],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: 'The existing scene remains visible.', events: [
      { eventId: 'n', kind: 'speech', dialogueId: 'n1', speakerCharacterIds: ['narrator'], startSec: 0, endSec: 1, channel: 'voiceover', language: 'Chinese', text: '夜幕降临。' },
      { eventId: 'g', kind: 'vocal', speakerCharacterIds: ['wolf'], startSec: 1, endSec: 2, channel: 'off-screen', vocalDescription: 'a short authored gasp' },
      { eventId: 'i', kind: 'speech', dialogueId: 'i1', speakerCharacterIds: ['aura'], startSec: 2, endSec: 3, channel: 'inner-voice', language: 'Chinese', text: '原来如此。' },
      { eventId: 'u', kind: 'speech', dialogueId: 'u1', speakerCharacterIds: ['wolf', 'aura'], startSec: 4, endSec: 5, channel: 'on-screen', language: 'Chinese', text: '好。' },
    ] }], overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A' };
  const rendered = renderH3PerformancePlan({ plan, characters, language: 'en', mode: 'full-reference',
    characterAudio: new Map([['narrator', [4]]]) });
  assert.match(rendered.prompt, /Voice identity: 叙述者, referenced from <Audio 4>/u);
  assert.doesNotMatch(rendered.prompt, /Voice identity: 叙述者 \(S1\)/u);
  assert.match(rendered.prompt, /叙述者 \(S1\), the established narration voice, with the voice referenced from <Audio 4>, says in an off-screen voiceover/u);
  assert.equal(rendered.prompt.match(/says in an off-screen voiceover/gu)?.length, 2);
  assert.match(rendered.prompt, /亚乌拉 \(S3\) says in an off-screen voiceover: <d>\[Chinese\] 原来如此。<\/d>/u);
  assert.match(rendered.prompt, /On screen, 亚乌拉 and 贝里尤洛's lips remain completely closed\./u);
  assert.doesNotMatch(rendered.prompt, /The mouths already in the picture stay closed|remains outside this shot/u);
  assert.doesNotMatch(rendered.prompt, /speaks from off-screen|speaks on-screen|is heard in an explicitly authored inner voice/u);
  assert.doesNotMatch(rendered.prompt, /<Subject \d+> (?:is )?叙述者/u);
  assert.match(rendered.prompt, /\(S2\) makes the authored off-screen non-verbal vocal sound: a short authored gasp/u);
  assert.match(rendered.prompt, /\(S2,S3\) says:/u);
  assert.equal(rendered.prompt.match(/<d>/gu)?.length, 3);
});

test('authored cross-cut dialogue keeps one voice and only the authored word split', () => {
  const plan: H3PerformancePlan = { version: 1, timeBase: 'shot', shots: [
    { shotIndex: 1, startSec: 0, visualDescription: 'First view.', events: [{ eventId: 'd-a', kind: 'speech', dialogueId: 'd', speakerCharacterIds: ['shalltear'], channel: 'on-screen', language: 'Chinese', text: '没错，', startSec: 1, endSec: 2, continuesInNextShot: true }] },
    { shotIndex: 2, startSec: 2, visualDescription: 'The authored reverse angle.', events: [{ eventId: 'd-b', kind: 'speech', dialogueId: 'd', speakerCharacterIds: ['shalltear'], channel: 'off-screen', language: 'Chinese', text: '下跪低头吧。', startSec: 0, endSec: 1.5, continuesFromPreviousShot: true }] },
  ], overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A' };
  const rendered = renderH3PerformancePlan({ plan, characters, language: 'en' });
  assert.match(rendered.prompt, /<d>\[Chinese\] 没错，<scenetrans><\/d>/u);
  assert.match(rendered.prompt, /<d>\[Chinese\] <scenetrans>下跪低头吧。<\/d>/u);
  assert.equal(rendered.prompt.match(/<scenetrans>/gu)?.length, 2);
  assert.doesNotMatch(rendered.prompt, /<cutoff>/u);
  assert.equal(rendered.speakerTokens.get('shalltear'), '(S1)');
  assert.equal(rendered.plan.shots[1].events[0].startSec, 2);
  assert.equal(rendered.plan.shots[1].events[0].endSec, 3.5);
});

test('metadata parsing is optional and unknown legacy shapes do not fabricate a performance', () => {
  assert.equal(parseH3PerformancePlan(undefined), undefined);
  assert.equal(parseH3PerformancePlan({ version: 1, characters: [] }), undefined);
  assert.equal(parseH3PerformancePlan({ ...segment4, timeBase: undefined }), undefined);
  assert.deepEqual(parseH3PerformancePlan(segment4), normalizeH3PerformancePlan(segment4));
  assert.deepEqual([...h3PerformanceSpeakerTokens(segment5)], [['wolf', '(S1)'], ['shalltear', '(S2)']]);
});

test('a later shot keeps shot-local lines in order and keeps an inner voice off the visible mouth', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [
      { characterId: 'hero', name: '杨过', visualDescription: '盘坐树下的青年', voiceDescription: '青年男性发声身份' },
      { characterId: 'system', name: '系统', presence: 'offscreen', visualDescription: '', voiceDescription: '冰冷刻板的机械音' },
    ],
    shots: [
      { shotIndex: 1, startSec: 0, visualDescription: '杨过盘坐树下。', events: [
        { eventId: 'ask', kind: 'speech', dialogueId: 'q', speakerCharacterIds: ['hero'], listenerCharacterIds: ['system'], startSec: 0.3, endSec: 2.1, channel: 'on-screen', language: 'Chinese', text: '系统双修有系统加成吗？' },
      ] },
      { shotIndex: 2, startSec: 6.5, visualDescription: '杨过仍看着面板。本段0.20–1.00秒，面板悬停。本段6.90–7.60秒，杨过开口。', events: [
        { eventId: 'notice', kind: 'speech', dialogueId: 'n1', speakerCharacterIds: ['system'], listenerCharacterIds: ['hero'], startSec: 0.2, endSec: 1, channel: 'inner-voice', language: 'Chinese', text: '请宿主注意，' },
        { eventId: 'terms', kind: 'speech', dialogueId: 'n2', speakerCharacterIds: ['system'], listenerCharacterIds: ['hero'], startSec: 1.2, endSec: 6.4, channel: 'inner-voice', language: 'Chinese', text: '双修需双方心意相通。' },
        { eventId: 'reply', kind: 'speech', dialogueId: 'r', speakerCharacterIds: ['hero'], listenerCharacterIds: ['system'], startSec: 6.9, endSec: 7.6, channel: 'on-screen', language: 'Chinese', text: '我明白了，' },
      ] },
    ],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [
      { characterId: 'hero', name: '杨过', referenceAnchor: '杨过' },
      { characterId: 'system', name: '系统', referenceAnchor: '系统' },
    ],
    language: 'zh',
    durationSec: 15,
  });
  const shot = rendered.plan.shots[1];
  assert.equal(shot.events[0].startSec, 6.7);
  assert.equal(shot.events[1].startSec, 7.7);
  assert.equal(shot.events[2].startSec, 13.4);
  assert.ok((shot.events[2].startSec ?? 0) > (shot.events[1].endSec ?? 0));
  assert.match(rendered.prompt, /本段6\.70–7\.50秒，系统 \(S2\)，冰冷刻板的机械音，在脑海中说：<d>\[Chinese\] 请宿主注意，<\/d>/u);
  assert.match(rendered.prompt, /画面里杨过的嘴唇保持闭合。/u);
  assert.match(rendered.prompt, /本段13\.40–14\.10秒，杨过 \(S1\)，青年男性发声身份，说：<d>\[Chinese\] 我明白了，<\/d>/u);
  assert.match(rendered.prompt, /本段6\.70–7\.50秒，面板悬停。本段13\.40–14\.10秒，杨过开口。/u);
  const english = renderH3PerformancePlan({ ...rendered, plan, characters: [
    { characterId: 'hero', name: '杨过', referenceAnchor: '杨过' },
    { characterId: 'system', name: '系统', referenceAnchor: '系统' },
  ], language: 'en', durationSec: 15 });
  assert.match(english.prompt, /系统 \(S2\), 冰冷刻板的机械音, says in an off-screen voiceover: <d>\[Chinese\] 请宿主注意，<\/d>/u);
  assert.match(english.prompt, /On screen, 杨过's lips remain completely closed\./u);
});

test('a hidden mouth is closed on everyone else before the line reaches the speaker', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [
      { characterId: 'qian', visualDescription: '白发女子' },
      { characterId: 'yu', visualDescription: '站着的男子' },
    ],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: '中景从千仞雪侧后方拍摄，她跪趴，脸朝下，后脑朝向镜头。玉小刚正对镜头站着。', events: [
      { eventId: 'line', kind: 'speech', dialogueId: 'q1', speakerCharacterIds: ['qian'], listenerCharacterIds: ['yu'], startSec: 10.7, endSec: 14.7, channel: 'on-screen', language: 'Chinese', text: '唐三，你还要让我等多久？' },
    ] }],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [
      { characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' },
      { characterId: 'yu', name: '玉小刚', referenceAnchor: '玉小刚' },
    ],
    language: 'zh',
  });
  const line = rendered.events.find((event) => event.dialogueId === 'q1')!.referenceAnchor!;
  const speechAt = line.indexOf('说：');
  assert.ok(speechAt >= 0);
  assert.doesNotMatch(line, /玉小刚的嘴保持闭合|能看清千仞雪的嘴/u);
  assert.match(line, /<d>\[Chinese\] 唐三，你还要让我等多久？<\/d>/u);
  assert.doesNotMatch(line, /玉小刚 says:|玉小刚的嘴张开|lips move with the words/u);
});

test('a bent-over kneel keeps both palms on the support in front', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'en',
    characters: [{ characterId: 'qian', visualDescription: 'a woman in white' }],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: 'She remains kneeling bent over. Her chest and face remain down toward the platform, her back toward the ceiling.', events: [] }],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }],
    language: 'en',
  });
  assert.match(rendered.prompt, /She remains kneeling bent over/u);
  assert.doesNotMatch(rendered.prompt, /Both palms remain on the support on the side this face points/u);
  const placed: H3PerformancePlan = {
   ...plan,
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: 'She remains kneeling bent over with both hands behind her back.', events: [] }],
  };
  const kept = renderH3PerformancePlan({
    plan: placed,
    characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }],
    language: 'en',
  });
  assert.doesNotMatch(kept.prompt, /Both palms remain on the support on the side this face points/u);
  assert.doesNotMatch(kept.prompt, /back side of that line/u);
  const namedHands: H3PerformancePlan = {
   ...plan, descriptionLanguage: 'zh',
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: '千仞雪的双手留在背后。', events: [] }],
  };
  const hands = renderH3PerformancePlan({ plan: namedHands, characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }], language: 'zh' });
  assert.match(hands.prompt, /千仞雪的双手留在背后/u);
  assert.doesNotMatch(hands.prompt, /千仞雪的脸朝向一个方向/u);
});

test('rear contact stays on the hip side when a later shot moves closer', () => {
  const people = [
    { characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' },
    { characterId: 'yu', name: '玉小刚', referenceAnchor: '玉小刚' },
  ];
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [
      { characterId: 'qian', visualDescription: '白发女子' },
      { characterId: 'yu', visualDescription: '站着的男子' },
    ],
    shots: [
      { shotIndex: 1, startSec: 0, visualDescription: '玉小刚从千仞雪屁股后面缓慢滑入。', events: [
        { eventId: 'line', kind: 'speech', dialogueId: 'rear-1', speakerCharacterIds: ['qian'], listenerCharacterIds: ['yu'], startSec: 1, endSec: 3, channel: 'on-screen', language: 'Chinese', text: '继续。' },
      ] },
      { shotIndex: 2, startSec: 6, visualDescription: '髋和臀的近景。', events: [] },
    ],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({ plan, characters: people, language: 'zh' });
  assert.match(rendered.prompt, /玉小刚从千仞雪屁股后面缓慢滑入/u);
  assert.match(rendered.prompt, /髋和臀的近景/u);
  assert.doesNotMatch(rendered.prompt, /阴茎留在千仞雪的阴道里|画面里留着两个人|连线旁边|能看清/u);
  assert.doesNotMatch(rendered.prompt, /胸口和眼睛留在玉小刚身上/u);
});

test('following behind uses the back of the leader, and face-to-face speech stays face to face', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [
      { characterId: 'bi', visualDescription: '走在前面的女子' },
      { characterId: 'yu', visualDescription: '跟在后面的男子' },
    ],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: '玉小刚跟在比比东身后。', events: [] }],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [
      { characterId: 'bi', name: '比比东', referenceAnchor: '比比东' },
      { characterId: 'yu', name: '玉小刚', referenceAnchor: '玉小刚' },
    ],
    language: 'zh',
  });
  assert.match(rendered.prompt, /玉小刚跟在比比东身后/u);
  assert.doesNotMatch(rendered.prompt, /比比东的脸朝向一个方向/u);
  assert.match(H3_PERFORMANCE_DELIVERY_RULE, /头在背的这一头，髋在背的另一头/u);
  assert.match(H3_PERFORMANCE_DELIVERY_RULE, /他的头留在他自己的脖子上/u);
  assert.match(H3_PERFORMANCE_DELIVERY_RULE, /他的舌留在他的嘴里/u);
  assert.match(H3_PERFORMANCE_DELIVERY_RULE, /她的头留在她的脖子上/u);
  assert.doesNotMatch(H3_PERFORMANCE_DELIVERY_RULE, /髋朝向这头并对准|不写从肩到髋都能看见/u);
  const reversedRoster: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [
      { characterId: 'qian', visualDescription: '白发女子' },
      { characterId: 'yu', visualDescription: '站着的男子' },
    ],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: '千仞雪跪伏。玉小刚的双手扶在千仞雪的腰上，缓缓滑进千仞雪。', events: [] }],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const placed = renderH3PerformancePlan({
    plan: reversedRoster,
    characters: [
      { characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' },
      { characterId: 'yu', name: '玉小刚', referenceAnchor: '玉小刚' },
    ],
    language: 'zh',
  });
  assert.match(placed.prompt, /玉小刚的双手扶在千仞雪的腰上，缓缓滑进千仞雪/u);
  assert.doesNotMatch(placed.prompt, /玉小刚留在千仞雪髋的这一侧，从千仞雪屁股后面进入/u);
  assert.doesNotMatch(placed.prompt, /千仞雪留在玉小刚髋/u);
  const unnamed: H3PerformancePlan = {
   ...reversedRoster,
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: '千仞雪与玉小刚在殿内。从后面缓慢滑入。', events: [] }],
  };
  const skipped = renderH3PerformancePlan({
    plan: unnamed,
    characters: [
      { characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' },
      { characterId: 'yu', name: '玉小刚', referenceAnchor: '玉小刚' },
    ],
    language: 'zh',
  });
  assert.doesNotMatch(skipped.prompt, /屁股后面进入|留在千仞雪髋|留在玉小刚髋/u);
});

test('a repeated line is spoken again and a late line stays inside the clip', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [{ characterId: 'qian', visualDescription: '白发女子' }],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: '殿内仍是原来的光。', events: [
      { eventId: 'a', kind: 'speech', dialogueId: 'a', speakerCharacterIds: ['qian'], startSec: 1, endSec: 2, channel: 'on-screen', language: 'Chinese', text: '还要多久。' },
      { eventId: 'b', kind: 'speech', dialogueId: 'b', speakerCharacterIds: ['qian'], startSec: 16, endSec: 18, channel: 'on-screen', language: 'Chinese', text: '还要多久。' },
    ] }],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }],
    language: 'zh',
    durationSec: 15,
  });
  assert.equal(rendered.prompt.match(/<d>\[Chinese\] 还要多久。<\/d>/gu)?.length, 2);
  assert.doesNotMatch(rendered.prompt, /这张嘴保持闭合|没有人说台词时/u);
  assert.doesNotMatch(rendered.prompt, /<\/d>。/u);
  assert.doesNotMatch(rendered.prompt, /说道：还要多久/u);
  assert.ok((rendered.plan.shots[0].events[1].endSec ?? 99) <= 15);
});

test('legacy visual prose is retained without inferring a new speaker event', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [{ characterId: 'qian', visualDescription: '白发女子' }],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: 'The camera cuts to a medium-close view from the side and behind the platform. 千仞雪 remains kneeling, her blindfold still on. Her mouth opens and her lips move with the words. 千仞雪 (S1)说: <d>[中文] 唐三，你还要让我等多久？</d> 说完后她的嘴唇闭合。', events: [] }],
    overallSoundscape: '殿内安静。', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }],
    language: 'zh',
  });
  const saysAt = rendered.prompt.indexOf('千仞雪 (S1)说: <d>[Chinese] 唐三，你还要让我等多久？</d>');
  const closedAt = rendered.prompt.indexOf('说完后她的嘴唇闭合');
  assert.ok(saysAt >= 0 && closedAt > saysAt);
  assert.doesNotMatch(rendered.prompt, /能看清千仞雪的嘴/u);
  assert.match(rendered.prompt, /Her mouth opens and her lips move with the words/u);
  assert.match(rendered.prompt, /The camera cuts to a medium-close view/u);
  assert.equal(rendered.events.length, 0, 'visual compatibility prose does not fabricate a structured dialogue event');
  assert.doesNotMatch(rendered.prompt, /已声明声源|千仞雪 \(S1\) says:/u);
});

test('legacy mixed-language visual prose stays intact without a local language rewrite', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [{ characterId: 'qian', visualDescription: '白发女子' }],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: 'The camera cuts to a medium-close view from behind her. 她仍跪在石台上。', events: [] }],
    overallSoundscape: '殿内空旷近静音。', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }],
    language: 'zh',
  });
  assert.match(rendered.prompt, /她仍跪在石台上/);
  assert.match(rendered.prompt, /殿内空旷近静音/);
  assert.match(rendered.prompt, /The camera cuts to a medium-close view from behind her/u);
});

test('a hold through the line does not cover the spoken seconds', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'en',
    characters: [{ characterId: 'qian', visualDescription: 'a woman in white' }],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: 'The camera holds a medium view of her back. It stays at this distance through her line. Qian Renxue (S1) says: <d>[中文] 唐三，你还要让我等多久？</d>', events: [] }],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }],
    language: 'en',
  });
  const saysAt = rendered.prompt.indexOf('Qian Renxue (S1) says: <d>[Chinese] 唐三，你还要让我等多久？</d>');
  assert.ok(saysAt >= 0);
  assert.doesNotMatch(rendered.prompt, /This torso remains connected from these shoulders to these hips/u);
  assert.match(rendered.prompt, /It stays at this distance through her line/u);
  assert.doesNotMatch(rendered.prompt, /Identity: 千仞雪 \(S1\)|that framing ends|This view ends before the line/u);
  const held: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'en',
    characters: [
      { characterId: 'qian', visualDescription: 'a woman in white' },
      { characterId: 'yu', visualDescription: 'a man in black' },
    ],
    shots: [
      { shotIndex: 1, startSec: 0, visualDescription: 'Identity: 千仞雪 (S1). The camera holds a medium-wide view from the side of her body. It stays at this distance and does not move. 台词：无', events: [
        { eventId: 'line', kind: 'speech', dialogueId: 'q1', speakerCharacterIds: ['qian'], listenerCharacterIds: ['yu'], startSec: 10.7, endSec: 14.7, channel: 'on-screen', language: 'Chinese', text: '唐三，你还要让我等多久？' },
      ] },
      { shotIndex: 2, startSec: 5, visualDescription: 'The camera cuts to 玉小刚.', events: [] },
    ],
    overallSoundscape: '殿内安静。唐三，你还要让我等多久？', nonDiegeticMusic: 'N/A',
  };
  const again = renderH3PerformancePlan({
    plan: held,
    characters: [
      { characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' },
      { characterId: 'yu', name: '玉小刚', referenceAnchor: '玉小刚' },
    ],
    language: 'en',
  });
  assert.match(again.prompt, /Identity: 千仞雪:/u);
  assert.match(again.prompt, /台词：无/u);
  assert.match(again.prompt, /Identity: 千仞雪 \(S1\)/u);
  assert.doesNotMatch(again.prompt, /唐三，你还要让我等多久？(?!<\/d>)/u);
  assert.match(again.prompt, /千仞雪 \(S1\) says: <d>\[Chinese\] 唐三，你还要让我等多久？<\/d>/u);
  assert.match(again.prompt, /\[Shot 2\] At 00:05\.000/u);
  assert.doesNotMatch(again.prompt, /that framing ends|玉小刚's mouth closes again/u);
  assert.doesNotMatch(again.prompt, /玉小刚 keeps their mouth closed/u);
});

test('a close view keeps the head on the neck and the ribbon on the back of the head', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'en',
    characters: [{ characterId: 'qian', visualDescription: 'a woman in white' }],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: 'The camera cuts to a close view of her side. The ribbon passes behind the brain. Her head tilts.', events: [] }],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }],
    language: 'en',
  });
  assert.match(rendered.prompt, /behind the brain/u);
  assert.doesNotMatch(rendered.prompt, /每只脚留在自己的脚踝|这一条躯干/u);
});

test('an unrequested score becomes N/A and leaves the shot and soundscape', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [{ characterId: 'qian', visualDescription: '白发女子' }],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: '她跪在白玉石台上。低沉弦乐铺满这一镜。', events: [] }],
    overallSoundscape: '殿内安静。背景音乐使用钢琴。', nonDiegeticMusic: '无背景音乐，缓慢节拍的弦乐。',
  };
  const characters = [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }];
  const rendered = renderH3PerformancePlan({ plan, characters, language: 'zh' });
  assert.match(rendered.prompt, /non_diegetic_music:\n无背景音乐，缓慢节拍的弦乐/u);
  assert.match(rendered.prompt, /殿内安静/);
  assert.match(rendered.prompt, /她跪在白玉石台上/);
  assert.match(rendered.prompt, /低沉弦乐铺满这一镜/);
  const leaked: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [{ characterId: 'qian', visualDescription: '白发女子' }],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: '她跪在台上。柔和的音乐铺在这一镜。殿内收音机还在放。', events: [
      { eventId: 'step', kind: 'visual', description: '她的手按上石台。伴奏跟着这一下。', startSec: 1, endSec: 2 },
    ] }],
    overallSoundscape: '衣料摩擦。', nonDiegeticMusic: '一段吉他旋律。',
  };
  const quiet = renderH3PerformancePlan({ plan: leaked, characters, language: 'zh', pictureStyle: '色彩：暖金；氛围：史诗浪漫；质感：细颗粒' });
  assert.match(quiet.prompt, /non_diegetic_music:\n一段吉他旋律/u);
  assert.match(quiet.prompt, /殿内收音机还在放/);
  assert.match(quiet.prompt, /色彩：暖金/);
  assert.match(quiet.prompt, /柔和的音乐铺在这一镜/);
  assert.doesNotMatch(quiet.prompt, /氛围|史诗/u);
  const kept = renderH3PerformancePlan({ plan, characters, language: 'en', keepScore: true });
  assert.match(kept.prompt, /无背景音乐，缓慢节拍的弦乐/);
  assert.match(kept.prompt, /低沉弦乐铺满这一镜/);
});

test('a line timed before its shot is played inside that shot, and the story does not end on the name', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [
      { characterId: 'qian', visualDescription: '白发女子' },
      { characterId: 'yu', visualDescription: '站着的男子' },
    ],
    shots: [
      { shotIndex: 1, startSec: 0, visualDescription: '千仞雪跪在台上。', events: [
        { eventId: 'ask', kind: 'speech', dialogueId: 'a', speakerCharacterIds: ['qian'], listenerCharacterIds: ['yu'], startSec: 0.6, endSec: 2, channel: 'on-screen', language: 'Chinese', text: '是你吗？' },
      ] },
      { shotIndex: 2, startSec: 9, visualDescription: '玉小刚按在腰侧。本段2.0-5.5秒她说完后仍跪着。', events: [
        { eventId: 'answer', kind: 'speech', dialogueId: 'b', speakerCharacterIds: ['yu'], listenerCharacterIds: ['qian'], startSec: 2, endSec: 5.5, channel: 'on-screen', language: 'Chinese', text: '你终于来了，我等你很久了。' },
      ] },
    ],
    overallSoundscape: '殿内安静。', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [
      { characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' },
      { characterId: 'yu', name: '玉小刚', referenceAnchor: '玉小刚' },
    ],
    language: 'zh',
  });
  assert.match(rendered.prompt, /<d>\[Chinese\] 是你吗？<\/d>/u);
  assert.match(rendered.prompt, /<d>\[Chinese\] 你终于来了，我等你很久了。<\/d>/u);
  assert.match(rendered.prompt, /本段9\.00–12\.50秒/u);
  assert.match(rendered.prompt, /玉小刚按在腰侧/u);
  assert.match(rendered.prompt, /From 9\.00 to 12\.50|本段9\.00–12\.50秒，玉小刚 \(S2\)/u);
  assert.doesNotMatch(rendered.prompt, /刚才的机位结束|这个画面在这句开始前结束|玉小刚的嘴重新闭合/u);
  assert.doesNotMatch(rendered.prompt, /这张嘴保持闭合/u);
});

test('a hip close-up keeps the torso, and two people keep their own hands', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [
      { characterId: 'qian', visualDescription: '白发女子' },
      { characterId: 'yu', visualDescription: '站着的男子' },
    ],
    shots: [{ shotIndex: 1, startSec: 0, visualDescription: '镜头对着腰和腿。玉小刚扶着千仞雪的腰。', events: [] }],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan,
    characters: [
      { characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' },
      { characterId: 'yu', name: '玉小刚', referenceAnchor: '玉小刚' },
    ],
    language: 'zh',
  });
  assert.match(rendered.prompt, /镜头对着腰和腿。玉小刚扶着千仞雪的腰/u);
  assert.doesNotMatch(rendered.prompt, /千仞雪的这截腰留在千仞雪的髋上|玉小刚的手留在千仞雪的腰上/u);
  assert.doesNotMatch(rendered.prompt, /这一条躯干|每只脚留在自己的脚踝|双手留在千仞雪的手腕|双手留在玉小刚的手腕/u);
});

test('a face close-up keeps one man behind her and does not add a second body', () => {
  const people = [
    { characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' },
    { characterId: 'yu', name: '玉小刚', referenceAnchor: '玉小刚' },
  ];
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [
      { characterId: 'qian', visualDescription: '白发女子' },
      { characterId: 'yu', visualDescription: '站着的男子' },
    ],
    shots: [
      { shotIndex: 1, startSec: 0, visualDescription: '玉小刚从千仞雪屁股后面缓慢滑入，手掌贴着千仞雪的后腰。', events: [] },
      { shotIndex: 2, startSec: 8.2, visualDescription: 'The camera cuts to 从千仞雪头侧的四分之三侧脸取近景。带到他低头说话的侧脸。背景虚化处保留玉小刚按在她后腰的手。玉小刚站在她身后。头微微偏向声音来处。', events: [] },
    ],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({ plan, characters: people, language: 'zh' });
  assert.match(rendered.prompt, /带到他低头说话的侧脸/u);
  assert.match(rendered.prompt, /玉小刚站在她身后/u);
  assert.doesNotMatch(rendered.prompt, /每只脚留在自己的脚踝|这一条躯干|从肩到髋都能看见|仍是上一镜/u);
  const shot2 = rendered.prompt.split('[Shot 2]')[1] || '';
  assert.doesNotMatch(shot2, /阴茎留在千仞雪的阴道里|留在千仞雪髋的这一侧/u);
});

test('a selected picture style is written once, a sign keeps its words, and a first frame uses the official alignment line', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    characters: [{ characterId: 'qian', visualDescription: '白发女子' }],
    shots: [
      { shotIndex: 1, startSec: 0, visualDescription: '门口霓虹写着「营业中」。她走进来。', events: [] },
      { shotIndex: 2, startSec: 4, visualDescription: '她停在台前。', events: [] },
    ],
    overallSoundscape: '殿内安静。', nonDiegeticMusic: 'N/A',
  };
  const rendered = renderH3PerformancePlan({
    plan, characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }], language: 'zh', durationSec: 15,
    pictureStyle: '色彩：青灰；材质：玉石；光影：冷灯；氛围：压抑；质感：细颗粒',
    pictureUses: [{ number: 1, role: 'first-frame' }],
  });
  assert.match(rendered.prompt, /^For the target video, at 0\.00 seconds into the target video, <Picture 1> \(from \[Shot 1\]\) is fully referenced\./u);
  assert.equal(rendered.prompt.match(/画面风格：/gu)?.length, 1);
  assert.match(rendered.prompt, /画面风格：色彩：青灰；材质：玉石；光影：冷灯；质感：细颗粒。/u);
  assert.doesNotMatch(rendered.prompt, /氛围/);
  assert.match(rendered.prompt, /门口霓虹写着"营业中"/u);
  const custom = renderH3PerformancePlan({
    plan, characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }], language: 'zh',
    pictureStyle: '3D电影CG写实',
  });
  assert.match(custom.prompt, /画面风格：3D电影CG写实。/u);
  assert.doesNotMatch(custom.prompt, /For the target video/u);
});

test('identity stays on the shot where the person is visible, and a location plate is not an opening composition', () => {
  const plan: H3PerformancePlan = {
    version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
    shots: [
      { shotIndex: 1, startSec: 0, visualDescription: '厚重的门保持关闭，门闩留在门槽里，有一声轻响。', events: [] },
      { shotIndex: 2, startSec: 6, visualDescription: '千仞雪站在玉台旁。', events: [] },
    ],
    overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  };
  const integrated = renderH3PerformancePlan({
    plan, characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }], language: 'zh',
  });
  const shot1 = integrated.prompt.split('[Shot 2]')[0] || '';
  assert.doesNotMatch(shot1, /人物身份: 千仞雪/u);
  assert.match(integrated.prompt, /\[Shot 2\] At 00:06\.000\n人物身份: 千仞雪/u);
  const referenced = renderH3PerformancePlan({
    plan, characters: [{ characterId: 'qian', name: '千仞雪', referenceAnchor: '千仞雪' }], language: 'en', mode: 'full-reference',
    pictureUses: [{ number: 2, role: 'scene', shotIndexes: [2] }, { number: 1, role: 'first-frame' }, { number: 3, role: 'prop' }],
  });
  assert.match(referenced.prompt, /<Picture 1> is the opening composition reference/u);
  assert.match(referenced.prompt, /<Subject \d+> is the place, referenced from <Picture 2>/u);
  assert.match(referenced.prompt, /<Subject 2> \(appears in \[Shot 2\]\): partially_preserved - architecture, fixed furnishings, and light only/u);
  assert.match(referenced.body, /\[Shot 2\] At 00:06\.000\nThe fixed layout of <Subject 2> remains in place/u);
  assert.doesNotMatch(referenced.body.split('[Shot 2]')[0], /<Subject 2>/u);
  assert.match(referenced.prompt, /<Subject \d+> is the prop, referenced from <Picture 3>/u);
  assert.match(referenced.prompt, /A mark that fills its reference picture remains only the drawing of that mark/u);
  assert.doesNotMatch(referenced.prompt, /environment layout and lighting reference/u);
});

test('a second appearance copy is left out when 人物身份 already has it', () => {
  const mubai = '约二十岁青年男性，身高约178厘米，身形清瘦挺拔，仰躺在床褥上，胸口朝上';
  const master = '女性，外观25岁，身高178cm，身姿高挑修长，跨坐在沐白髋两侧，脸朝下';
  const shot = [
    '画面风格：真人写实电影质感，通透明亮的自然主光。',
    `沐白，${mubai}，冷艳师傅跨坐其髋两侧。`,
    `冷艳师傅，${master}。`,
    '床褥上，沐白仰躺在床尾一侧。两人相接处被冷艳师傅的髋部遮住。沐白腹股沟糊满白色精液。',
    '床侧偏冷艳师傅正面方向。中景。固定。',
  ].join('');
  const kept = omitIdentityAlreadyWritten(shot, [
    { name: '沐白', visualDescription: mubai },
    { name: '冷艳师傅', visualDescription: master },
  ]);
  assert.match(kept, /画面风格：真人写实电影质感/u);
  assert.match(kept, /糊满白色精液/u);
  assert.match(kept, /中景。固定/u);
  assert.doesNotMatch(kept, /身高约178厘米|身高178cm/u);
  const onlyInShot = omitIdentityAlreadyWritten(`冷艳师傅，${master}。床褥上，两人相接。`, []);
  assert.match(onlyInShot, /身高178cm/u, 'without a printed identity the appearance sentence stays');
});

console.log(`h3PerformancePlan: ${groups} groups passed`);
