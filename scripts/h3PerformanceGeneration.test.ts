import assert from 'node:assert/strict';
import { generateSingleSegmentPrompt, renderDeliveredH3Performance, savedH3TranslationFacts } from '../src/singleSegmentPrompt';
import { apparentVoiceIdentity, combineSpokenVoice, groundedVoiceDescription, translatedSpokenVoice } from '../src/spokenVoiceIdentity';
import { readH3DeliveryEnvelope, normalizeH3IdentityBindings } from '../src/h3IdentityBindings';
import { hasCurrentOfficialH3Prompt, hasCurrentOfficialH3EnglishPrompt } from '../src/officialPrompt';
import { createInitialState, normalizeState, serializeStateForStorage } from '../src/storage';
import { createStoryboardRevision, restoreStoryboardRevisionSnapshot } from '../src/storyboardVersions';
import { frameNsfwTextRequest } from '../src/nsfwPromptRules';
import { mergeH3VisualSources } from '../src/h3SharedVisualTimeline';
import type { Character, ConverterPreset, H3IdentityBindings, H3PerformancePlan, Storyboard } from '../src/types';

// Offline synthetic fixtures. No user library, video provider or real model call.
const characters: Character[] = [['wolf', '贝里尤洛'], ['vampire', '夏提雅'], ['elf', '亚乌拉']].map(([id, name]) => ({
  id, name, gender: id === 'wolf' ? '男' : '女', apparentAge: '成年', race: '原有身份', appearance: '原有外貌',
  outfit: '原有服装', signatureProps: '', personality: '', motionHabits: '', anchor: name, negativeContinuity: '', assetIds: [],
}));
const narrative = '确认与龙僵持不下的矮人和戴着骷髅头盔的家伙不在';
const spoken = '是喔，你谁啊？';
const performance: H3PerformancePlan = { version: 1, timeBase: 'shot', descriptionLanguage: 'zh',
  characters: characters.map((person) => ({ characterId: person.id, visualDescription: person.outfit })),
  shots: [{ shotIndex: 1, startSec: 0, visualDescription: '三人在城门前对面站立，中景，日光。', events: [
    { kind: 'speech', eventId: 'e1', dialogueId: 'd1', speakerCharacterIds: ['wolf'], listenerCharacterIds: ['vampire', 'elf'],
      channel: 'on-screen', startSec: 3, endSec: 4.6, text: '让你们久等了。', language: 'Chinese' },
  ] }, { shotIndex: 2, startSec: 6.5, visualDescription: '中近景，沿用三人站位和日光。', events: [
    { kind: 'visual', eventId: 'observe', sourceFact: narrative, description: '贝里尤洛环视场地，随后看回红铠，眉头微锁。', silentCharacterIds: ['wolf'], soundDescription: '原定脚步声。' },
    { kind: 'speech', eventId: 'e2', dialogueId: 'd2', speakerCharacterIds: ['elf'], listenerCharacterIds: ['wolf'],
      channel: 'on-screen', startSec: 5, endSec: 6.6, text: spoken, language: 'Chinese',
      reactions: [{ characterId: 'wolf', description: '注视亚乌拉。', presence: 'visible' }, { characterId: 'vampire', description: '在旁观察。', presence: 'visible' }] },
  ] }], overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A' };
const identityBindings: H3IdentityBindings = { version: 1, characters: characters.map((person, index) => ({
  characterId: person.id, name: person.name, referenceAnchor: `Identity: ${person.name}, 原有服装。`,
  speakerToken: `(S${index + 1})`,
})), performance };
const oldBody = `integrated_multimodal_description: [Shot 1] Identity: 贝里尤洛, 原有服装。\n[Shot 2] At 00:06.500 ${narrative}。\noverall_soundscape: N/A\nnon_diegetic_music: N/A`;
const envelope = { h3Prompt: oldBody, identityBindings, characterParticipation: { version: 1, characters: [
  { characterId: 'wolf', name: '贝里尤洛', presence: 'visible', shotIndex: 2, evidence: narrative, speaking: false },
] } };
const delivery = readH3DeliveryEnvelope(JSON.stringify(envelope), { acceptAiAuthoredContent: true });
const rendered = renderDeliveredH3Performance(delivery, 'integrated');
assert.ok(!rendered.h3Prompt.includes(narrative), 'source-only cognition never becomes executable prose');
assert.ok(rendered.h3Prompt.includes('贝里尤洛环视场地'));
assert.ok(rendered.h3Prompt.includes('原定脚步声'));
assert.ok(rendered.h3Prompt.includes('11.50'));
assert.ok(rendered.h3Prompt.includes('13.10'));
assert.equal(rendered.identityBindings?.characters.find((person) => person.characterId === 'vampire')?.speakerToken, undefined);
assert.equal(rendered.identityBindings?.characters.find((person) => person.characterId === 'elf')?.speakerToken, '(S2)');
assert.equal(rendered.identityBindings?.performance?.shots[1].events[0].sourceFact, narrative);
assert.ok(rendered.h3Prompt.includes(rendered.characterParticipation!.characters[0].evidence));
assert.ok(!rendered.characterParticipation!.characters[0].evidence.includes(narrative));
assert.deepEqual(normalizeH3IdentityBindings(rendered.identityBindings), rendered.identityBindings);
assert.deepEqual(renderDeliveredH3Performance(rendered, 'integrated').identityBindings?.performance,
  rendered.identityBindings?.performance, 'normalization does not add the shot offset twice');

const sourceVoicePlan = structuredClone(performance);
sourceVoicePlan.characters = sourceVoicePlan.characters?.map(({ voiceDescription: _voiceDescription,...entry }) => entry);
const sourceVoiceDelivery = renderDeliveredH3Performance({
  h3Prompt: oldBody, envelope: true,
  identityBindings: {...identityBindings, performance: sourceVoicePlan },
}, 'integrated', {}, [], undefined, characters, false, undefined, new Map([
  ['wolf', '青年男性发声身份，清晰'],
  ['elf', '年轻女性发声身份，清亮'],
]));
assert.match(sourceVoiceDelivery.h3Prompt, /贝里尤洛 \(S1\)，青年男性发声身份，清晰，说：/u,
  'source-grounded voice facts survive a visual delivery that omitted voiceDescription');
assert.match(sourceVoiceDelivery.h3Prompt, /亚乌拉 \(S2\)，年轻女性发声身份，清亮，说：/u);

const sourceVoiceMissingCharactersPlan = structuredClone(sourceVoicePlan);
delete sourceVoiceMissingCharactersPlan.characters;
const sourceVoiceMissingCharacters = renderDeliveredH3Performance({
  h3Prompt: oldBody, envelope: true,
  identityBindings: {...identityBindings, performance: sourceVoiceMissingCharactersPlan },
}, 'integrated', {}, [], undefined, characters, false, undefined, new Map([
  ['wolf', '青年男性发声身份，清晰'],
]));
assert.match(sourceVoiceMissingCharacters.h3Prompt, /贝里尤洛 \(S1\)，青年男性发声身份，清晰，说：/u,
  'source voice facts also hydrate a missing performance character entry');

const authoredVoicePlan = structuredClone(sourceVoicePlan);
authoredVoicePlan.characters![0].voiceDescription = '原稿确认的低沉男声';
const authoredVoiceDelivery = renderDeliveredH3Performance({
  h3Prompt: oldBody, envelope: true,
  identityBindings: {...identityBindings, performance: authoredVoicePlan },
}, 'integrated', {}, [], undefined, characters, false, undefined, new Map([
  ['wolf', '不应覆盖原稿的候选声音'],
]));
assert.match(authoredVoiceDelivery.h3Prompt, /贝里尤洛 \(S1\)，原稿确认的低沉男声，说：/u,
  'model-authored voiceDescription remains authoritative when present');
assert.doesNotMatch(authoredVoiceDelivery.h3Prompt, /不应覆盖原稿的候选声音/u);

const ageSexPlan = structuredClone(sourceVoicePlan);
ageSexPlan.characters = [
  { characterId: 'wolf', visualDescription: '原有服装', voiceDescription: '这一拍低声催促' },
  { characterId: 'elf', visualDescription: '原有服装' },
];
const ageSexDelivery = renderDeliveredH3Performance({
  h3Prompt: oldBody, envelope: true,
  identityBindings: {...identityBindings, performance: ageSexPlan },
}, 'integrated', {}, [], undefined, characters, false, undefined, new Map([
  ['wolf', '青年男性发声身份'],
  ['elf', '青年女性发声身份'],
]));
assert.match(ageSexDelivery.h3Prompt, /贝里尤洛 \(S1\)，青年男性发声身份，这一拍低声催促，说：/u,
  'known age and sex stay beside the line together with this beat');
assert.match(ageSexDelivery.h3Prompt, /亚乌拉 \(S2\)，青年女性发声身份，说：/u,
  'a line with no manner still carries the known female voice');
assert.equal(apparentVoiceIdentity('女', '约二十岁'), '青年女性发声身份');
assert.equal(apparentVoiceIdentity('男', '外观约二十六岁'), '青年男性发声身份');
assert.equal(apparentVoiceIdentity('女', '三百岁'), '女性发声身份');
assert.equal(apparentVoiceIdentity('', '约二十岁'), '');
assert.equal(groundedVoiceDescription('', '女', '约二十岁', '这一拍带着喘'), '青年女性发声身份，这一拍带着喘');
assert.equal(groundedVoiceDescription('', '女', '约二十岁', '低沉男声'), '低沉男声');
assert.equal(combineSpokenVoice('青年女性发声身份', '女性发声身份，这一拍带着喘'), '青年女性发声身份，这一拍带着喘');
assert.equal(combineSpokenVoice('男性发声身份，青年，音色清亮', '高龄沙哑'), '男性发声身份，青年，音色清亮');
const namedSpeakerPlan = structuredClone(sourceVoicePlan);
namedSpeakerPlan.characters = [{ characterId: 'wolf', visualDescription: '原有服装' }];
namedSpeakerPlan.shots[0].events = [{ kind: 'speech', eventId: 'named', dialogueId: 'named', speakerCharacterIds: ['贝里尤洛'],
  listenerCharacterIds: ['亚乌拉'], channel: 'on-screen', startSec: 3, endSec: 4.6, text: '让你们久等了。', language: 'Chinese' }];
namedSpeakerPlan.shots[1].events = namedSpeakerPlan.shots[1].events.filter((event) => event.kind !== 'speech');
const namedSpeakerDelivery = renderDeliveredH3Performance({
  h3Prompt: oldBody, envelope: true,
  identityBindings: {...identityBindings, performance: namedSpeakerPlan },
}, 'integrated', {}, [], undefined, characters, false, undefined, new Map([['wolf', '青年男性发声身份']]));
assert.match(namedSpeakerDelivery.h3Prompt, /贝里尤洛 \(S1\)，青年男性发声身份，说：/u,
  'a line whose speaker id is the character name still carries that character voice');
assert.equal(translatedSpokenVoice('青年女性发声身份，这一拍带着喘', 'breathless, urging'), 'a young woman, breathless, urging');
assert.equal(translatedSpokenVoice('青年男性发声身份', 'a young woman'), 'a young man');

const legacy = readH3DeliveryEnvelope(JSON.stringify({ h3Prompt: oldBody, identityBindings: { version: 1, characters: [] } }), { acceptAiAuthoredContent: true });
assert.equal(renderDeliveredH3Performance(legacy, 'integrated').h3Prompt, oldBody);
const malformedSidecar = readH3DeliveryEnvelope(JSON.stringify({ ...envelope, identityBindings: { version: 1, characters: [], performance: { old: true } } }), { acceptAiAuthoredContent: true });
assert.equal(renderDeliveredH3Performance(malformedSidecar, 'integrated').h3Prompt, oldBody, 'unreadable optional sidecar does not block old prose');
const exactLines = ['唐三……', '是你吗？', '是我。'];
const repeatedFreeText = 'integrated_multimodal_description:\n[Shot 1] 她呼唤“唐三……”，随后问“是你吗？”。'
  + '<d>[Chinese]唐三……</d><d>[Chinese]是你吗？</d>\n'
  + '[Shot 2] At 00:05.500, Then he answers in a low voice “是我。” <d>[Chinese]是我。</d>\n'
  + '[Shot 3] At 00:10.500, 两人在原地等待。\n\noverall_soundscape:\n殿内安静。\n\nnon_diegetic_music:\nN/A';
const replyPlan: H3PerformancePlan = { version: 1, timeBase: 'clip', descriptionLanguage: 'zh',
  characters: [{ characterId: 'woman', visualDescription: '女子。' }, { characterId: 'man', visualDescription: '男子。' }],
  shots: [
    { shotIndex: 1, startSec: 0, visualDescription: '女子转头望向门口。', events: [
      { kind: 'speech', eventId: 'call', dialogueId: 'call', speakerCharacterIds: ['woman'], listenerCharacterIds: ['man'], channel: 'on-screen',
        startSec: 0.5, endSec: 2.2, text: exactLines[0], language: 'Chinese' },
      { kind: 'speech', eventId: 'question', dialogueId: 'question', speakerCharacterIds: ['woman'], listenerCharacterIds: ['man'], channel: 'on-screen',
        startSec: 3, endSec: 4.4, text: exactLines[1], language: 'Chinese' },
    ] },
    { shotIndex: 2, startSec: 5.5, visualDescription: '男子抬起眼睛，衣袖轻轻移动。', events: [
      { kind: 'speech', eventId: 'reply', dialogueId: 'reply', speakerCharacterIds: ['man'], listenerCharacterIds: ['woman'], channel: 'on-screen',
        startSec: 8.7, endSec: 9.7, text: exactLines[2], language: 'Chinese', speakerAction: '说完后男子的嘴唇闭合。' },
    ] },
    { shotIndex: 3, startSec: 10.5, visualDescription: '两人的嘴唇保持闭合，继续原有动作。', events: [] },
  ], overallSoundscape: '原有同期声随对应动作发生和结束。', nonDiegeticMusic: 'N/A' };
const singleSource = renderDeliveredH3Performance({ h3Prompt: repeatedFreeText, envelope: true, identityBindings: { version: 1,
  characters: [{ characterId: 'woman', name: '女子', referenceAnchor: '女子。' }, { characterId: 'man', name: '男子', referenceAnchor: '男子。' }],
  performance: replyPlan } }, 'integrated');
for (const line of exactLines) assert.equal(singleSource.h3Prompt.split(line).length - 1, 1,
  'the final performance is rendered from one event source, not merged with duplicate free-text dialogue');
assert.deepEqual(singleSource.identityBindings?.performance?.shots.map((shot) => shot.startSec), [0, 5.5, 10.5]);
assert.match(singleSource.h3Prompt, /本段8\.70–9\.70秒，男子 \(S2\)说：<d>\[Chinese\] 是我。<\/d>/u);
assert.match(singleSource.h3Prompt, /男子抬起眼睛，衣袖轻轻移动/u);
assert.match(singleSource.h3Prompt, /说完后男子的嘴唇闭合/u);
assert.doesNotMatch(singleSource.h3Prompt, /Then he answers|From|says:/u);
assert.equal(renderDeliveredH3Performance({ h3Prompt: repeatedFreeText, envelope: true }, 'integrated').h3Prompt, repeatedFreeText,
  'reading an old body does not silently rewrite or deduplicate its saved dialogue');
const referenceBindings: H3IdentityBindings = { ...identityBindings, characters: identityBindings.characters.map((entry, index) => ({
  ...entry, subjectToken: `<Subject ${index + 1}>`, referenceAnchor: `<Subject ${index + 1}> ${entry.name} ${entry.speakerToken}, <Picture ${index + 3}>${index === 0 ? ', <Audio 1>' : ''}, 原有服装。`,
})) };
const attendants = ['<Subject 10> 是门左的迎客侍者，穿深色短袍。', '<Subject 11> 是门右的迎客侍者，穿浅色短袍。'];
const referencePerformance = structuredClone(performance);
referencePerformance.shots[0].visualDescription += '<Subject 10> 站在门左，<Subject 11> 站在门右。';
referencePerformance.shots[0].events.push({
  kind: 'visual', eventId: 'welcome', description: '<Subject 10> 握住门环，<Subject 11> 侧身让出入口。',
});
const referenceDelivery = renderDeliveredH3Performance(readH3DeliveryEnvelope(JSON.stringify({
  h3Prompt: `subject_definitions:\n${[...referenceBindings.characters.map((entry) => entry.referenceAnchor),...attendants].join('\n')}\n<Subject 9> is the gate, referenced from <Picture 1>.\nsummary: 三人在城门前交谈。\nretention_analysis: 保留城门与原有服装。\ndetailed_description: [Shot 1] 旧执行句。\noverall_soundscape: N/A\nnon_diegetic_music: N/A`,
  identityBindings: {...referenceBindings, performance: referencePerformance },
}), { acceptAiAuthoredContent: true }), 'full-reference');
assert.ok(referenceDelivery.h3Prompt.includes('<Subject 9> is the gate, referenced from <Picture 1>.'));
for (const definition of attendants) assert.ok(referenceDelivery.h3Prompt.includes(definition));
assert.match(referenceDelivery.h3Prompt, /<Subject 10> 站在门左，<Subject 11> 站在门右/u);
assert.match(referenceDelivery.h3Prompt, /<Subject 10> 握住门环，<Subject 11> 侧身让出入口/u);
assert.deepEqual(referenceDelivery.identityBindings?.characters.map((entry) => entry.characterId),
  referenceBindings.characters.map((entry) => entry.characterId));
assert.ok(referenceDelivery.h3Prompt.includes('<Audio 1>'));
assert.ok(referenceDelivery.identityBindings?.characters[2].referenceAnchor.includes('<Picture 5>'));
assert.ok(!referenceDelivery.h3Prompt.includes('夏提雅 (S2)'));
const narratorPlan: H3PerformancePlan = { ...structuredClone(performance),
  characters: [...performance.characters!, { characterId: 'narration-event', name: '原定旁白', presence: 'offscreen', visualDescription: '' }],
};
narratorPlan.shots[1].events.push({ kind: 'speech', eventId: 'narration-event', dialogueId: 'narration-dialogue',
  channel: 'voiceover', speakerCharacterIds: ['narration-event'], text: '原有旁白内容。', language: 'Chinese' });
const narratorEnvelope = readH3DeliveryEnvelope(JSON.stringify({
  h3Prompt: 'subject_definitions:\nVoice identity: 原定旁白 (S8), referenced from <Audio 2>.\n<Subject 9> is the gate, referenced from <Picture 1>.\nsummary: 保留原表演。\nretention_analysis: 保留场地。\ndetailed_description: [Shot 1] 原表演。\noverall_soundscape: N/A\nnon_diegetic_music: N/A',
  identityBindings: { ...identityBindings, performance: narratorPlan },
}), { acceptAiAuthoredContent: true });
const narratorDelivery = renderDeliveredH3Performance(narratorEnvelope, 'full-reference');
const narratorDefinitions = narratorDelivery.h3Prompt.split('\n\nsummary:')[0];
assert.equal((narratorDefinitions.match(/(?:Voice identity|声音身份): 原定旁白/gu) || []).length, 1,
  'the same declared voice-only source receives exactly one fresh definition');
assert.ok(narratorDefinitions.includes('<Audio 2>'), 'the declared voice reference survives fresh rendering');
assert.ok(!narratorDefinitions.includes('(S8)'), 'old voice token cannot survive in an extra definition');
const narratorRerendered = renderDeliveredH3Performance(narratorDelivery, 'full-reference');
assert.equal((narratorRerendered.h3Prompt.split('\n\nsummary:')[0].match(/(?:Voice identity|声音身份): 原定旁白/gu) || []).length, 1,
  'the Chinese generated voice-definition form is also replaced without duplication');
assert.ok(narratorRerendered.h3Prompt.includes('<Audio 2>'));

const canonical = '【0s-6.5s】主体：贝里尤洛；空间：城门；光影：日光；镜头：中景；台词：让你们久等了。；音效：脚步。\n'
  + '【6.5s-15s】主体：三人；空间：城门；光影：日光；镜头：中近景；台词：亚乌拉：是喔，你谁啊？；音效：脚步。';
const board: Storyboard = { id: 'performance-offline', sceneId: 'scene', workflow: 'drama', inputMode: 'text',
  sourceStoryContent: narrative, durationSec: 15, durationPreset: '15s', shotMode: 'exact', shotCount: 2,
  pace: 'standard', aspectRatio: '16:9', resolution: '2K', audioMode: 'stereo', stylePresetId: '', ruleSetId: '',
  converterPresetId: 'converter', globalLock: '', globalReferenceAssetIds: [], finalPrompt: canonical,
  shots: [0, 1].map((index) => ({ id: `shot-${index}`, index: index + 1, startSec: index ? 6.5 : 0, endSec: index ? 15 : 6.5,
    subject: '三人', action: '交谈', camera: '中景', lighting: '日光', sound: '脚步', referenceAssetIds: [], locked: false,
    sourceExcerpt: narrative, prompt: canonical.split('\n')[index] })), createdAt: 1, updatedAt: 1 };
const converter: ConverterPreset = { id: 'converter', name: '测试', workflow: 'all', inputMode: 'all', scope: 'video', enabled: true,
  version: 'test', systemPrompt: '保持源排程', outputRules: '普通六字段', updatedAt: 1 };
const calls: string[] = [];
const generated = await generateSingleSegmentPrompt({ board, context: { characters, assets: [] }, converter,
  reviewWithAi: true, clean: (text) => text,
  request: async (system, user, stage) => {
    calls.push(stage);
    if (stage === 'convert') { assert.ok(system.includes('原文依据、实际可见表演、真实声音')); return canonical; }
    if (stage === 'review') {
      assert.match(system, /为每个可独立辨认的临时出镜人物交付一条 sceneCast 记录/u);
      assert.match(system, /程序负责排版各人的外貌与 Subject 编号/u);
      assert.ok(system.includes('identityBindings内同时返回performance'));
      assert.ok(system.includes('h3Prompt按同一performance排版'), 'the final delivery example does not drop performance');
      assert.ok(system.includes('每次发话只由performance.shots[].events里对应kind:"speech"事件的text输出一次'));
      return JSON.stringify(envelope);
    }
    const data = JSON.parse(user);
    return JSON.stringify({ slots: data.slots.map((slot: { id: string; sourceText: string }) => ({ id: slot.id, text: slot.sourceText })) });
  },
});
assert.deepEqual(calls, ['convert', 'review', 'translate'], 'one existing call at each stage, no added audit or retry');
assert.equal(generated.officialPromptZh, rendered.h3Prompt
 .replace('贝里尤洛 (S1)说：', '贝里尤洛 (S1)，男性发声身份，说：')
 .replace('亚乌拉 (S2)说：', '亚乌拉 (S2)，女性发声身份，说：'));
assert.equal(hasCurrentOfficialH3Prompt(generated, { characters, assets: [] }), true);
assert.equal(hasCurrentOfficialH3EnglishPrompt(generated), true);
assert.ok(generated.h3IdentityBindingsEn?.performance);

// Regenerate an old segment whose saved shots omitted a story-grounded utterance.
const restoredLine = '接着看第三步。';
const silentEvidence = '亚乌拉低头写字。';
const attendantStaging = '门左侍者面容清瘦，束高髻，穿深色短袍，站在门左。门右侍者圆脸，低束发髻，穿浅色短袍，站在门右。';
const speechEvidence = `贝里尤洛一边向亚乌拉说明第三步，一边松开笔，用空出的手转动瓶盖，说完低笑一声。${attendantStaging}`;
const withoutDialogue = [
  '【0s-6.5s】主体：@亚乌拉正在 [低头写字]；空间：桌边；光影：日光；镜头：中景；台词：无；音效：笔尖划纸轻响。',
  '【6.5s-15s】主体：@贝里尤洛正在 [把笔放回笔盒]；空间：桌边；光影：日光；镜头：中近景；台词：无；音效：落笔轻响。',
].join('\n');
const outdatedAction = '贝里尤洛一直在继续低声讲第三步。';
const restoredSpeech = {
  kind: 'speech' as const, eventId: 'explain-step', dialogueId: 'step-three',
  speakerCharacterIds: ['wolf'], listenerCharacterIds: ['elf'], channel: 'on-screen' as const,
  startSec: 8, endSec: 10, text: restoredLine, language: 'Chinese',
};
const restoredVocal = {
  kind: 'vocal' as const, eventId: 'short-laugh', speakerCharacterIds: ['wolf'],
  channel: 'on-screen' as const, vocalDescription: '短促低笑', startSec: 10, endSec: 10.6,
};
const stagedExpression = '贝里尤洛的下颌放松，视线移向亚乌拉';
const skinContinuity = '贝里尤洛可见的耳部、脸和颈部保持原有肤色。';
const sourceVoice = { version: 1, perceivedAge: '青年', timbre: '音色清亮' };
const handRelease = {
  eventId: 'release-pen', actor: '贝里尤洛', movement: '松开右手里的笔', visibleResult: '笔停在草稿纸上', speechEventId: restoredSpeech.eventId,
};
const capTurn = {
  eventId: 'turn-cap', actor: '贝里尤洛', movement: '左手稳住瓶身，右手旋开瓶盖',
  visibleResult: '瓶盖留在右手里', expression: stagedExpression, sound: '开盖轻响。', startSec: 8.5, endSec: 9.5, speechEventId: restoredSpeech.eventId,
};
const keptStaging = `笔盒在桌角，贝里尤洛左手稳住可乐瓶。${skinContinuity}${attendantStaging}`;
const fabricatedStaging = '贝里尤洛切入时已经重新执笔。';
const restoredCalls: string[] = [];
const regenerateOldSegment = (scheduleDialogue: boolean) => generateSingleSegmentPrompt({
  board: {
   ...board,
    finalPrompt: withoutDialogue.replace('低头写字', outdatedAction),
    shots: board.shots.map((shot, index) => ({
     ...shot,
      dialogue: '无',
      action: outdatedAction,
      performance: outdatedAction,
      camera: `中景。${outdatedAction}`,
      prompt: shot.prompt.replace(/台词：[^；]+/gu, '台词：无') + outdatedAction,
      sourceExcerpt: index === 0 ? silentEvidence : speechEvidence,
    })),
  },
  purpose: 'segment-regenerate', sourceStoryContent: `${silentEvidence}${speechEvidence}`,
  context: { characters, assets: [], currentCharacterVoiceFacts: [{ id: 'wolf', name: '贝里尤洛', voiceProfile: sourceVoice }] },
  converter, reviewWithAi: true, clean: (text) => text,
  request: async (system, user, stage, transport) => {
    restoredCalls.push(stage);
    if (stage === 'convert') {
      assert.match(system, /分别交付实际发话与完整可拍内容/u);
      assert.match(system, /staging、镜头切入和各自的动作继续使用原有称呼与站位/u);
      assert.match(system, /actions\.actor 使用相同称呼/u);
      assert.match(system, /speechByShot/u);
      assert.match(system, /"expression":"眉眼保持专注/u);
      assert.match(system, /仅有情绪或用力时，耳部、脸和颈部延续原有肤色/u);
      assert.equal(transport?.jsonObject, true);
      assert.equal(transport?.textOnly, true);
      assert.equal(transport?.usageStage, 'h3-speech-schedule');
      assert.match(system, /分别写清基本外貌，采用取景可见的年龄感、脸部、发型、肤色、身形及衣着/u);
      assert.match(system, /使各人的长相可辨并区别于已建档人物/u);
      const frame = { stage: transport.usageStage, systemLayers: [system], userPrompt: user, finalInstruction: '' };
      assert.deepEqual(frameNsfwTextRequest(frame), frame, 'dialogue scheduling receives only its own task rules');
      const data = JSON.parse(user);
      assert.equal(data.sourceStoryContent, `${silentEvidence}${speechEvidence}`);
      assert.deepEqual(data.shots, board.shots.map(({ id, index, startSec, endSec, subject, sound }) =>
        ({ id, shotIndex: index, startSec, endSec, subject, sound,
          sourceExcerpt: index === 1 ? silentEvidence : speechEvidence })));
      assert.equal(data.canonicalPrompt, undefined);
      return JSON.stringify(scheduleDialogue ? {
        speechByShot: [{ shotIndex: 2, events: [restoredSpeech, restoredVocal] }],
        visualByShot: [
          { shotIndex: 1, actions: [{ actor: '亚乌拉', movement: '低头写字。' }], camera: { framing: '中景' } },
          { shotIndex: 2, staging: keptStaging, actions: [handRelease, capTurn],
            camera: { framing: '中景', composition: '桌沿遮住笔盒下半部。' }, lighting: '右侧台灯照亮笔盒。' },
        ],
      } : { speechByShot: [] });
    }
    if (stage === 'review') {
      assert.match(system, /保持源排程/u);
      assert.match(system, /人物固有肤色或体表颜色、服装和道具配色、当镜照明、临时可见反应各按自己的来源写/u);
      assert.match(system, /原文及已确认画面有外貌就沿用，缺少时按当段时代、场地与职务拟定特征/u);
      assert.match(system, /使各人的长相可辨并区别于已建档人物/u);
      const reviewData = JSON.parse(user.match(/<video_staging_review_data>\s*([\s\S]*?)\s*<\/video_staging_review_data>/u)![1]);
      assert.deepEqual(reviewData.scheduledDialogueByShot, scheduleDialogue ? undefined
        : board.shots.map(({ id, index, startSec }) => ({ shotId: id, shotIndex: index, startSec, speech: [] })));
      assert.equal(reviewData.canonicalPrompt, undefined);
      assert.ok(!user.includes(`"action":"${outdatedAction}"`));
      assert.ok(!user.includes('<video_conversion_data>'));
      assert.deepEqual(reviewData.shots.map(({ sourceExcerpt }: { sourceExcerpt: string }) => sourceExcerpt),
        scheduleDialogue ? [undefined, undefined] : [silentEvidence, speechEvidence]);
      if (scheduleDialogue) {
        assert.match(system, /程序只把 sceneCast 里临时人物的外貌写入镜头正文/u);
        const deliveredActions = reviewData.shots[1].actions;
        assert.deepEqual(deliveredActions.map(({ eventId }: { eventId: string }) => eventId), ['release-pen', 'turn-cap']);
        assert.deepEqual(deliveredActions[1].overlapWindow, { startSec: 8, endSec: 10 });
        assert.equal(deliveredActions[1].startSec, capTurn.startSec);
        assert.equal(deliveredActions[1].endSec, capTurn.endSec);
        assert.equal(reviewData.shots[1].staging, keptStaging);
        assert.equal(reviewData.shots[1].camera.composition, '桌沿遮住笔盒下半部。');
        assert.equal(reviewData.shots[1].lighting, '右侧台灯照亮笔盒。');
        assert.ok(!user.includes(speechEvidence));
        assert.ok(!user.includes(outdatedAction));
        assert.ok(!user.includes(restoredLine));
      }
      const recovered = structuredClone(identityBindings);
      recovered.performance!.shots[0].visualDescription = '桌边固定中景，亚乌拉坐着。';
      recovered.performance!.shots[0].events = [
        { kind: 'visual', eventId: 'writing', startSec: 0, endSec: 6.5, description: '亚乌拉低头写字。' },
      ];
      recovered.performance!.shots[1].events = [
        { kind: 'visual', eventId: 'put-pen', startSec: 1.5, endSec: 3.5,
          description: '贝里尤洛把笔放回笔盒。贝里尤洛与亚乌拉在这个动作中保持无言。',
          silentCharacterIds: ['wolf', 'elf'], soundDescription: '落笔轻响。' },
        { kind: 'visual', eventId: 'look', startSec: 3.5, endSec: 5, description: '贝里尤洛看向桌面。', silentCharacterIds: ['wolf'] },
      ];
      if (scheduleDialogue) {
        recovered.performance!.characters = [{ characterId: 'wolf', visualDescription: '原有外貌', voiceDescription: '高龄沙哑' }];
        recovered.performance!.shots[0].events.push({
          kind: 'visual', eventId: capTurn.eventId, startSec: 3, endSec: 4, description: '首镜提前拧开瓶盖。',
        });
        recovered.performance!.shots[1].visualDescription = fabricatedStaging;
        const alteredCap = {
          kind: 'visual' as const, eventId: capTurn.eventId, startSec: 4, endSec: 5,
          description: '用握着笔的手开盖。', silentCharacterIds: ['wolf', 'elf'], soundDescription: '瓶身碰桌。',
        };
        recovered.performance!.shots[1].events = [
          alteredCap, {...alteredCap },
          { kind: 'visual', eventId: 'invented-writing', description: '重新拿笔继续写字。' },
        ];
        recovered.performance!.shots[0].events.push({...restoredSpeech, eventId: 'extra-speech',
          dialogueId: 'extra-line', text: '多出来的一句。', startSec: 1, endSec: 2 });
        recovered.performance!.shots[1].events.push({...restoredSpeech, startSec: 1.5, endSec: 3.5,
          speakerAction: outdatedAction,
          reactions: [{ characterId: 'elf', description: '亚乌拉眉眼保持专注。', presence: 'visible' }] });
      } else {
        recovered.performance!.shots[1].events.push({...restoredSpeech, startSec: 1.5, endSec: 3.5 });
      }
      return JSON.stringify({
        canonicalPrompt: scheduleDialogue ? withoutDialogue
         .replace('把笔放回笔盒', '把笔放到桌边').replace('落笔轻响。', '撞击桌面。')
         .replace('空间：桌边；光影：日光；镜头：中近景',
            '空间：亚乌拉面对桌面；光影：右侧台灯照亮笔盒。；镜头：中景，桌沿遮住笔盒下半部。') : withoutDialogue,
        h3Prompt: oldBody,
        identityBindings: recovered,
        characterParticipation: { version: 1, characters: [
         ...envelope.characterParticipation.characters,
          { characterId: 'elf', name: '亚乌拉', presence: 'visible', shotIndex: 1, evidence: '亚乌拉低头写字。', speaking: false },
        ] },
      });
    }
    const data = JSON.parse(user);
    assert.match(system, /脸红、耳根红、涨红、面红耳赤、热色、脸色发白、面色铁青留在 gaze、breath、jaw 和 pause/u);
    assert.match(system, /逐一保留本段每个人物的称呼、脸型、发型、身形、衣着颜色和站位/u);
    return JSON.stringify({ slots: data.slots.map((slot: { id: string; sourceText: string }) => ({ id: slot.id, text: slot.sourceText })) });
  },
});
const restoredBoard = await regenerateOldSegment(true);
assert.deepEqual(restoredCalls, ['convert', 'review', 'translate']);
assert.deepEqual(restoredBoard.shots.map(({ id, startSec, endSec }) => ({ id, startSec, endSec })),
  board.shots.map(({ id, startSec, endSec }) => ({ id, startSec, endSec })));
assert.equal(restoredBoard.shots[0].dialogue, '无');
assert.match(restoredBoard.shots[1].dialogue || '', /贝里尤洛.*接着看第三步。/u);
const restoredTag = `<d>[Chinese] ${restoredLine}</d>`;
for (const [prompt, bindings] of [
  [restoredBoard.officialPromptZh, restoredBoard.h3IdentityBindings],
  [restoredBoard.officialPromptEn, restoredBoard.h3IdentityBindingsEn],
] as const) {
  assert.equal(prompt?.split(restoredTag).length, 2, 'the scheduled line appears exactly once in each language draft');
  assert.match(prompt || '', /贝里尤洛左手稳住可乐瓶。[\s\S]*桌沿遮住笔盒下半部。[\s\S]*右侧台灯照亮笔盒/u);
  assert.doesNotMatch(prompt || '', /亚乌拉面对桌面/u, 'the delivery draft cannot replace the scheduled opening');
  assert.equal(bindings?.performance?.shots[0].events.some((event) => event.kind === 'speech'), false);
  const events = bindings?.performance?.shots[1].events.filter((event) => event.kind === 'speech');
  assert.deepEqual(events?.map(({ kind, eventId, dialogueId, speakerCharacterIds, listenerCharacterIds, channel, startSec, endSec, text, language }) =>
    ({ kind, eventId, dialogueId, speakerCharacterIds, listenerCharacterIds, channel, startSec, endSec, text, language })), [restoredSpeech]);
  const visualEvents = bindings?.performance?.shots[1].events.filter((event) => event.kind === 'visual') || [];
  assert.deepEqual(visualEvents.map(({ eventId, startSec, endSec }) => ({ eventId, startSec, endSec })), [
    { eventId: handRelease.eventId, startSec: restoredSpeech.startSec, endSec: restoredSpeech.endSec },
    { eventId: capTurn.eventId, startSec: capTurn.startSec, endSec: capTurn.endSec },
  ]);
  assert.ok(bindings?.performance?.shots[0].events.every(({ eventId }) => eventId && eventId !== capTurn.eventId));
  assert.match(prompt || '', /8\.00(?:–| to )10\.00.*松开右手里的笔.*笔停在草稿纸上/u);
  assert.match(prompt || '', /8\.50(?:–| to )9\.50.*左手稳住瓶身，右手旋开瓶盖.*瓶盖留在右手里/u);
  assert.match(prompt || '', /开盖轻响/u);
  assert.match(prompt || '', /亚乌拉眉眼保持专注/u);
  assert.ok(prompt?.includes(skinContinuity));
  assert.ok(prompt?.includes(attendantStaging));
  assert.ok(prompt?.includes(stagedExpression));
  assert.match(prompt || '', /青年，音色清亮/u);
  assert.doesNotMatch(prompt || '', /高龄沙哑/u);
  assert.deepEqual(bindings?.performance?.shots[1].events.find((event) => event.kind === 'vocal')?.startSec, restoredVocal.startSec);
  assert.match(prompt || '', /短促低笑/u);
  assert.doesNotMatch(prompt || '', /已经重新执笔|提前拧开|握着笔的手开盖|瓶身碰桌|重新拿笔继续写字/u);
}
assert.match(restoredBoard.officialPromptZh || '', /亚乌拉在这个动作中保持无言。开盖轻响。/u);
assert.doesNotMatch(restoredBoard.officialPromptZh || '', /贝里尤洛与亚乌拉在这个动作中保持无言/u);
assert.ok(!restoredBoard.officialPromptZh?.includes(outdatedAction));
assert.match(restoredBoard.shots[1].action, /第1\.5s–3\.5s，.*松开右手里的笔/u);
assert.match(restoredBoard.shots[1].action, /第2s–3s，.*右手旋开瓶盖.*瓶盖留在右手里/u);
assert.equal(restoredBoard.shots[1].lighting, '右侧台灯照亮笔盒。');
assert.ok(restoredBoard.finalPrompt.includes(skinContinuity));
assert.ok(restoredBoard.finalPrompt.includes(stagedExpression));
assert.match(restoredBoard.shots[1].sound, /短促低笑/u);
assert.match(restoredBoard.shots[1].sound, /第2s–3s，开盖轻响/u);
assert.ok(restoredBoard.shots[1].prompt.includes(keptStaging));
assert.ok(restoredBoard.shots[1].prompt.includes('桌沿遮住笔盒下半部。'));
assert.doesNotMatch(restoredBoard.finalPrompt, /把笔放到桌边|撞击桌面|已经重新执笔|提前拧开|握着笔的手开盖|瓶身碰桌|重新拿笔继续写字/u);
assert.match(restoredBoard.officialPromptZh || '', /人物身份: 贝里尤洛：原有外貌/u);
assert.match(restoredBoard.officialPromptZh || '', /人物身份: 亚乌拉。/u);
assert.ok(!restoredBoard.h3IdentityBindings?.performance?.characters?.some(({ characterId }) => characterId === 'vampire'));

restoredCalls.length = 0;
const restoredFromDelivery = await regenerateOldSegment(false);
assert.deepEqual(restoredCalls, ['convert', 'review', 'translate']);
assert.equal(restoredFromDelivery.shots[1].dialogue, restoredBoard.shots[1].dialogue);
assert.equal(restoredFromDelivery.officialPromptZh?.split(restoredTag).length, 2);
assert.equal(restoredFromDelivery.officialPromptEn?.split(restoredTag).length, 2);

const doorSource = [
  '贝里尤洛走到门前。左侧侍者双手交叠，右侧侍者略微颔首。',
  '两名侍者分别向门两边让开。他心中认定来者与旧事有关。',
];
const doorCanonical = [
  '【0s-6.5s】主体：@贝里尤洛正在 [走到门前]；空间：门厅；光影：日光；镜头：中景；台词：无；音效：脚步声。',
  '【6.5s-15s】主体：@两名侍者正在 [分别向门两边让开]；空间：门厅；光影：日光；镜头：中近景；台词：无；音效：衣料轻响。',
].join('\n');
const doorCast = [
  {
    name: '左侧侍者', appearance: '青年，窄脸，束高髻，身形高瘦，穿深绿色短袍',
    shots: [{ shotIndex: 1, position: '站在门左' }, { shotIndex: 2, position: '守在门槛左前方' }],
  },
  {
    name: '右侧侍者', appearance: '中年，圆脸，留短发，身形宽厚，穿米色短袍',
    shots: [{ shotIndex: 1, position: '站在门右' }, { shotIndex: 2, position: '守在门槛右前方' }],
  },
];
const doorCalls: string[] = [];
const silentDoor = await generateSingleSegmentPrompt({
  board: {
   ...board, sourceStoryContent: doorSource.join(''), finalPrompt: doorCanonical,
    shots: board.shots.map((shot, index) => ({
     ...shot, dialogue: '无', prompt: doorCanonical.split('\n')[index], sourceExcerpt: doorSource[index],
    })),
  },
  purpose: 'segment-regenerate', context: { characters, assets: [] },
  converter, reviewWithAi: true, clean: (text) => text,
  request: async (_system, user, stage) => {
    doorCalls.push(stage);
    if (stage === 'convert') {
      assert.equal(JSON.parse(user).sourceStoryContent, doorSource.join(''));
      for (const { appearance } of doorCast) assert.ok(!user.includes(appearance));
      return JSON.stringify({
        speechByShot: [],
        sceneCast: doorCast,
        visualByShot: [
          { shotIndex: 1, staging: '贝里尤洛走到门前。', actions: [] },
          { shotIndex: 2, staging: '两名侍者分列门侧。', actions: [
            { eventId: 'attendants-step-aside', actor: '两名侍者', movement: '分别向两边让开。', sound: '衣料轻响。',
              sourceFact: '他心中认定来者与旧事有关。', result: '他心中认定来者与旧事有关。', startSec: 7, endSec: 9 },
          ] },
        ],
      });
    }
    if (stage === 'review') {
      const reviewData = JSON.parse(user.match(/<video_staging_review_data>\s*([\s\S]*?)\s*<\/video_staging_review_data>/u)![1]);
      assert.deepEqual(reviewData.sceneCast, doorCast);
      assert.equal(reviewData.sourceStoryContent, undefined);
      assert.ok(reviewData.shots.every((shot: { sourceExcerpt?: string }) => shot.sourceExcerpt === undefined));
      assert.ok(!user.includes('他心中认定来者与旧事有关'));
      const plan: H3PerformancePlan = {
        version: 1, timeBase: 'clip', overallSoundscape: '脚步和衣料轻响。', nonDiegeticMusic: 'N/A',
        shots: [
          { shotIndex: 1, startSec: 0, visualDescription: '两名侍者站在门边。', events: [] },
          { shotIndex: 2, startSec: 6.5, visualDescription: '两名侍者分列门侧。', events: [
            { kind: 'visual', eventId: 'attendants-step-aside', startSec: 7, endSec: 9,
              description: '两名侍者分别向两边让开。', soundDescription: '衣料轻响。' },
          ] },
        ],
      };
      return JSON.stringify({
        canonicalPrompt: doorCanonical, h3Prompt: oldBody,
        identityBindings: { version: 1, characters: [], performance: plan },
        characterParticipation: { version: 1, characters: [] },
      });
    }
    const data = JSON.parse(user) as { slots: Array<{ id: string; sourceText: string }> };
    for (const { name, appearance } of doorCast) {
      assert.ok(data.slots.some(({ sourceText }) => sourceText.includes(name) && sourceText.includes(appearance)));
    }
    return JSON.stringify({ slots: data.slots.map(({ id, sourceText }) => ({ id, text: sourceText })) });
  },
});
assert.deepEqual(doorCalls, ['convert', 'review', 'translate']);
for (const prompt of [silentDoor.officialPromptZh, silentDoor.officialPromptEn]) {
  const shots = (prompt || '').split(/\[Shot \d+\]/u).slice(1);
  assert.equal(shots.length, 2);
  for (const { name, appearance, shots: positions } of doorCast) {
    assert.ok(shots[0].includes(`${name}，${appearance}，${positions[0].position}`));
    assert.ok(shots[1].includes(`${name}，${positions[1].position}`));
  }
  assert.doesNotMatch(prompt || '', /<Picture |<Subject |<d>/u);
  assert.ok(!prompt?.includes('他心中认定来者与旧事有关'));
  assert.match(prompt || '', /两名侍者分别向两边让开。\s*衣料轻响。/u);
}
assert.deepEqual(silentDoor.h3IdentityBindings?.characters, []);
assert.ok(!silentDoor.finalPrompt.includes('他心中认定来者与旧事有关'));
assert.equal(silentDoor.h3IdentityBindings?.performance?.shots[1].events[0]?.sourceFact, '他心中认定来者与旧事有关。');

const doorReference = renderDeliveredH3Performance(readH3DeliveryEnvelope(JSON.stringify({
  h3Prompt: 'subject_definitions:\n<Subject 1> 是门厅，视觉参考为<Picture 1>。\n<Subject 3> 是贝里尤洛，视觉参考为<Picture 2>。\n'
    + 'summary: 门厅迎客。\nretention_analysis: 保留门厅和角色。\ndetailed_description: [Shot 1] 贝里尤洛走到门前。\n'
    + 'overall_soundscape: N/A\nnon_diegetic_music: N/A',
  sceneCast: doorCast,
  identityBindings: {...silentDoor.h3IdentityBindings, characters: [{
    characterId: 'wolf', name: '贝里尤洛', subjectToken: '<Subject 3>', referenceAnchor: '<Subject 3> 是贝里尤洛，视觉参考为<Picture 2>。',
  }] },
}), { acceptAiAuthoredContent: true }), 'full-reference');
const doorDefinitions = doorReference.h3Prompt.split(/\nsummary:/u)[0].split('\n');
assert.match(doorDefinitions.find((line) => line.includes('门厅')) || '', /^<Subject 1>.*<Picture 1>/u);
assert.match(doorDefinitions.find((line) => line.includes('贝里尤洛')) || '', /^<Subject 3>.*<Picture 2>/u);
for (const { name, appearance } of doorCast) {
  const definition = doorDefinitions.find((line) => line.includes(name)) || '';
  const subject = definition.match(/^<Subject \d+>/u)?.[0];
  assert.ok(subject && definition.includes(appearance));
  assert.doesNotMatch(definition, /<Picture /u);
  assert.ok(doorReference.h3Prompt.includes(`${subject} ${name}，守在门槛`));
}
assert.equal(doorDefinitions.filter((line) => /^<Subject \d+>/u.test(line)).length, 4);
assert.deepEqual(doorReference.identityBindings?.characters.map(({ characterId }) => characterId), ['wolf']);

const overflowBindings = structuredClone(restoredBoard.h3IdentityBindings!);
overflowBindings.performance!.shots[1].events.push({
  kind: 'visual', eventId: 'overflowing-visual', startSec: 14, endSec: 24, description: '贝里尤洛放下笔。',
});
const overflowDelivery = renderDeliveredH3Performance({
  h3Prompt: restoredBoard.officialPromptZh!, identityBindings: overflowBindings, envelope: true,
}, 'integrated', { durationSec: 15 }, restoredBoard.shots, new Map([[2, [restoredSpeech]]]), characters, true);
assert.match(overflowDelivery.h3Prompt, /本段8\.00–10\.00秒，贝里尤洛.*<d>\[Chinese\] 接着看第三步。<\/d>/u,
  'legacy visual-time normalization cannot move scheduled speech before the fixed cut');

const proseOnlyPlan = renderDeliveredH3Performance({
  h3Prompt: `integrated_multimodal_description:\n[Shot 1] 亚乌拉低头写字。\n[Shot 2] At 00:06.500 贝里尤洛把笔放回笔盒。\n\noverall_soundscape:\n落笔轻响。\n\nnon_diegetic_music:\nN/A`,
  envelope: true,
}, 'integrated', { durationSec: 15 }, restoredBoard.shots,
new Map([[2, [restoredSpeech]]]), characters);
assert.match(proseOnlyPlan.h3Prompt, /\[Shot 2\] At 00:06\.500\n贝里尤洛把笔放回笔盒。/u);
assert.match(proseOnlyPlan.h3Prompt, /本段8\.00–10\.00秒，贝里尤洛 \(S1\)说：<d>\[Chinese\] 接着看第三步。<\/d>/u);

const savedFacts = savedH3TranslationFacts(generated.h3IdentityBindings);
assert.equal(savedFacts.sourceDialogues.find((entry) => entry.id === 'd2')?.speakerCharacterId, 'elf');
assert.equal(savedFacts.sourceEvents.find((entry) => entry.id === 'observe')?.description, narrative);
let refreshCalls = 0;
const refreshed = await generateSingleSegmentPrompt({ board: generated, mode: 'translate-english', reviewWithAi: true,
  context: { characters: [{ ...characters[0], name: '不应读取的当前项目新姓名' }], assets: [] }, clean: (text) => text,
  request: async (_system, user, stage) => {
    refreshCalls++;
    assert.equal(stage, 'translate');
    assert.ok(!user.includes('不应读取的当前项目新姓名'));
    const data = JSON.parse(user);
    assert.ok(data.characters.some((person: { name: string }) => person.name === '亚乌拉'));
    assert.equal(data.performanceContext.shots[1].events[1].speakerCharacterIds[0], 'elf');
    return JSON.stringify({ slots: data.slots.map((slot: { id: string; sourceText: string }) => ({ id: slot.id, text: slot.sourceText })) });
  },
});
assert.equal(refreshCalls, 1);
assert.equal(refreshed.officialPromptZh, generated.officialPromptZh);
assert.equal(refreshed.officialPromptEnError, '');

const revision = createStoryboardRevision(refreshed, [], { id: 'performance-snapshot' });
const restored = restoreStoryboardRevisionSnapshot(refreshed, revision);
const state = createInitialState();
state.project = { ...state.project, id: 'offline-performance-project', storyboards: [restored] };
state.projects = [state.project]; state.activeProjectId = state.project.id;
const reloaded = normalizeState(JSON.parse(serializeStateForStorage(state).serialized)).project.storyboards[0];
assert.deepEqual(reloaded.h3IdentityBindings?.performance, refreshed.h3IdentityBindings?.performance);
assert.deepEqual(reloaded.h3IdentityBindingsEn?.performance, refreshed.h3IdentityBindingsEn?.performance);
assert.equal(reloaded.officialPromptZh, refreshed.officialPromptZh);

const expressionMerge = mergeH3VisualSources({
  version: 1, timeBase: 'clip', overallSoundscape: 'N/A', nonDiegeticMusic: 'N/A',
  shots: [{ shotIndex: 1, startSec: 0, visualDescription: '小舞侧脸近景。', events: [
    { kind: 'visual', eventId: 'face-action', startSec: 0, endSec: 4, description: '小舞抬眼。' },
  ] }],
}, new Map([[1, {
  shotIndex: 1,
  actions: [{
    eventId: 'face-action', actor: '小舞', movement: '抬眼',
    expression: '眉眼微弯，嘴角轻轻上扬',
  }],
}]]), [{
  id: 'expression-shot', index: 1, startSec: 0, endSec: 5, purpose: '', subject: '小舞',
  action: '', camera: '近景', transition: '', lighting: '', sound: '', result: '',
  referenceAssetIds: [], prompt: '', locked: false,
}]);
assert.match(expressionMerge.shots[0].events[0]?.kind === 'visual'
  ? expressionMerge.shots[0].events[0].description : '', /眉眼微弯，嘴角轻轻上扬/u);

const vocalEvent = {
  kind: 'vocal' as const, eventId: 'vocal-laugh', speakerCharacterIds: ['wolf'],
  channel: 'on-screen' as const, vocalDescription: '短促低笑',
  startSec: 4, endSec: 4.6,
};
const vocalPlan = structuredClone(performance);
vocalPlan.shots = [{ shotIndex: 1, startSec: 0, visualDescription: '贝里尤洛抬眼。', events: [] }];
const vocalDelivery = renderDeliveredH3Performance({
  h3Prompt: oldBody, envelope: true,
  identityBindings: {...identityBindings, performance: vocalPlan },
}, 'integrated', {}, [], undefined, characters, true, undefined, new Map(), new Map([[1, [vocalEvent]]]));
assert.match(vocalDelivery.h3Prompt, /贝里尤洛.*发出原定画内非语言人声[:：]\s*短促低笑/u,
  'non-verbal vocal events survive the structured segment handoff');
assert.equal(vocalDelivery.identityBindings?.performance?.shots[0].events.some((event) =>
  event.kind === 'vocal' && event.eventId === vocalEvent.eventId), true);
console.log('PASS H3 authored performance generation, old-body compatibility, saved-only refresh and storage/revision round trip');
