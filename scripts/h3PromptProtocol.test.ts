import assert from 'node:assert/strict';
import { assertH3DescriptionLanguage } from './fixtures/h3LanguageContract';
import { DIALOGUE_VOICE_IDENTITY_RULE, NO_DIALOGUE_PERFORMANCE_RULE, VISUAL_IDENTITY_SPEECH_SCOPE_RULE } from '../src/audioPromptPolicy';
import { SPOKEN_CUE_CONTENT_RULE } from '../src/videoInteractionRules';
import { VIDEO_WARDROBE_SCOPE_RULE } from '../src/videoConversionRules';
import {
  MALE_LEAD_POV_GENERATION_RULE,
  MALE_LEAD_POV_PROSE_RULE,
  MOSE_JIANGHU_NSFW_VIDEO_ACTION_PRESERVATION_RULE,
  MOSE_JIANGHU_NSFW_VIDEO_ACTION_RULE,
  MOSE_JIANGHU_NSFW_VIDEO_ACTION_TRANSLATION_RULE,
  NSFW_PROSE_JOINED_MOTION_RULE,
} from '../src/nsfwPromptRules';
import {
  H3_DIALOGUE_FORMAT_RULE,
  H3_FINAL_BODY_FORMAT_RULE,
  h3DescriptionLanguageRule,
  omitCopiedEnglishExamples,
  getH3PromptProtocolIssue,
  getExistingH3PromptProtocolIssue,
  readH3PromptProtocol,
  readExistingH3PromptProtocol,
  repairH3PromptProtocolWithAi,
} from '../src/h3PromptProtocol';

assert.equal(
  omitCopiedEnglishExamples('双膝留在支撑面上。英文写成 She remains kneeling bent over. Both knees remain on the platform。特写或下移只改摄影机。英文写成 The torso remains below the bed board, knees bent. He does not stand upright in the gap.完整保留每项行动。英文写成 She says: <d>[Chinese] 三哥……</d>。下一个人换编号。'),
  '双膝留在支撑面上。特写或下移只改摄影机。完整保留每项行动。下一个人换编号。',
);
assert.ok(H3_DIALOGUE_FORMAT_RULE.includes(DIALOGUE_VOICE_IDENTITY_RULE),
  'the concise dialogue contract retains source-grounded voice ownership');
assert.ok(H3_DIALOGUE_FORMAT_RULE.includes(SPOKEN_CUE_CONTENT_RULE),
  'source-authored speech topics still use their confirmed facts');
assert.match(H3_DIALOGUE_FORMAT_RULE, /稳定的\(S1\)、\(S2\)声源ID.*首次发声顺序/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /静默人物不分配ID/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /Picture、Subject与S编号职责独立/u);
for (const tag of ['<d>[Chinese]', '<d>[English]']) assert.ok(H3_DIALOGUE_FORMAT_RULE.includes(tag));
assert.doesNotMatch(H3_DIALOGUE_FORMAT_RULE, /<d>\[中文\]|不改成\[Chinese\]|语言标签写成\[中文\]/u,
  'new dialogue instructions cannot reintroduce the translated language label');
assert.match(H3_DIALOGUE_FORMAT_RULE, /保留原话、标点、说话人和顺序，不翻译台词/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /不把原话改成他说了什么这种叙述/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /<d>\[Chinese\]逐字中文原话<\/d>/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /清楚、自然、可辨识的普通话/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /已确认时间窗.*自然语速逐字说完/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /不得用喘息、呻吟、临时音节或含混发声代替台词/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /只有原剧情或用户明确要求耳语、哭腔或喘息时才保留/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /voiceDescription写这一镜的声线，同一句里同时包含这一句自己的发声方式、外观声龄和已知性别/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /同一声音特征不在voiceDescription、delivery、speakerAction和overall_soundscape重复/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /原剧情明确的笑、哭、咳嗽或喘息写在这一拍的声线上，只保留在对应事件及其时间内/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /听者不代说、不做说话口型.*表情和动作/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /没有说出口的小说叙述不写入镜头正文/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /心声、系统音和脑海回应仍归原说话人/u);
assert.match(H3_FINAL_BODY_FORMAT_RULE, /小说原句不留在这段叙述里/u);
assert.match(H3_DIALOGUE_FORMAT_RULE, /跨越已确认切镜.*<scenetrans>.*同一声源ID.*不重复.*不漏字.*不新增切点/u);
assert.equal(omitCopiedEnglishExamples(H3_DIALOGUE_FORMAT_RULE), H3_DIALOGUE_FORMAT_RULE,
  'the concise contract contains no copyable English example paragraphs');
assert.match(H3_FINAL_BODY_FORMAT_RULE, /全部\[Shot N\]写在同一个integrated_multimodal_description或detailed_description里/u,
  'every shot stays inside one description before the single soundscape');

assert.doesNotMatch(H3_FINAL_BODY_FORMAT_RULE, /最终英文正文|英文风格|中文正文可作为/u,
  'the shared format contract does not select a delivery language');
for (const language of ['中文', '英文'] as const) {
  const rule = h3DescriptionLanguageRule(language);
  assert.match(rule, /描述语言与人物发话语言分开/u);
  if (language === '中文') {
    assert.match(rule, /candidatePrompt中的英文描述只作为剧情、动作、时间和身份证据/u);
  } else {
    assert.match(rule, /完整翻译其中所有可译描述，包括已有英文和中英混写的单元/u);
  }
  assert.match(rule, /对白和歌词保留原稿指定语种及逐字内容/u);
  assert.match(rule, /语言标签使用英文语种名.*\[Chinese\]/u);
  assert.match(rule, /人物姓名、代号及其身份映射保持原样/u);
  assert.match(rule, /出现在标牌、屏幕等画面中的文字保持原字/u);
  assert.match(rule, /不修改加载、导出或未被本次操作触及的已保存正文/u);
  assert.match(rule, /H3字段名、\[Shot N\]、At切点/u);
}

const fullReferenceWithStylePreamble = [
  'subject_definitions:',
  '<Subject 1> is the baker from <Picture 1>.',
  '',
  'summary:',
  '[generation] A baker opens a shop before sunrise.',
  '',
  'retention_analysis:',
  '<Subject 1> appears in [Shot 1] and [Shot 2]: fully_preserved.',
  '',
  'detailed_description:',
  'The target video uses a cinematic live-action style with soft dawn light.',
  'The composition remains intimate and grounded in the bakery interior.',
  '[Shot 1] <Subject 1> opens the wooden shutters while the street is quiet.',
  '[Shot2] At 00:05.000, the camera cuts to a close view of the warm bread.',
  '',
  'overall_soundscape: Wooden shutters scrape open; trays clink softly.',
  '',
  'non_diegetic_music: N/A',
].join('\n');

const integratedSingleLine = [
  'integrated_multimodal_description: [Shot 1] A baker opens the shutters. The director quotes "[Shot 9]" and "subject_definitions: <Picture 9>" as literal text.',
  '[Shot2] At 00:05.000, the camera cuts to the bread while the baker listens.',
  'overall_soundscape: N/A',
  'non_diegetic_music: N/A',
].join('\n');

const dialogueLiteralPrompt = [
  'integrated_multimodal_description:',
  '[Shot 1] The speaker says <d>[Chinese] 原台词里写着 [Shot 9]、section: 和 <Picture 99>。</d> The camera stays still.',
  '[Shot 2] At 00:03.000, the camera cuts to the listener.',
  'overall_soundscape: N/A',
  'non_diegetic_music: N/A',
].join('\n');
const quotedLiteralPrompt = integratedSingleLine.replace(
  '"[Shot 9]"',
  '「[Shot 9]」',
);

const firstShotTimestamp = integratedSingleLine.replace('[Shot 1] A baker', '[Shot 1] At 00:00.500, a baker');
const nonIncreasingCuts = integratedSingleLine.replace(
  '[Shot2] At 00:05.000',
  '[Shot2] At 00:05.000',
).replace(
  'overall_soundscape: N/A',
  '[Shot 3] At 00:05.000, the camera cuts again.\noverall_soundscape: N/A',
);

const fullReferenceProtocol = readH3PromptProtocol(fullReferenceWithStylePreamble);
assert.ok(fullReferenceProtocol, 'full-reference style preface before Shot 1 is legal');
assert.deepEqual(fullReferenceProtocol?.sections, [
  'subject_definitions', 'summary', 'retention_analysis', 'detailed_description',
  'overall_soundscape', 'non_diegetic_music',
]);
assert.deepEqual(fullReferenceProtocol?.shots, [
  { marker: '[Shot 1]', cut: null },
  { marker: '[Shot2]', cut: 'At 00:05.000' },
]);
assert.equal(getH3PromptProtocolIssue(fullReferenceWithStylePreamble), undefined);

const integratedProtocol = readH3PromptProtocol(integratedSingleLine);
assert.ok(integratedProtocol, 'official base form permits a subsequent [Shot2] on the same line');
assert.equal(integratedProtocol?.shots.length, 2);
assert.deepEqual(integratedProtocol?.shots.map((shot) => shot.cut), [null, 'At 00:05.000']);
assert.equal(readH3PromptProtocol(dialogueLiteralPrompt)?.shots.length, 2,
  'Shot/section/Picture text inside a dialogue tag stays literal');
assert.equal(readH3PromptProtocol(quotedLiteralPrompt)?.shots.length, 2,
  'Shot text inside paired Chinese quotes stays literal');
assert.equal(readH3PromptProtocol(firstShotTimestamp), undefined,
  'the first shot must not have an At timestamp');
assert.equal(readH3PromptProtocol(nonIncreasingCuts), undefined,
  'later At timestamps must be strictly increasing');

const savedWithoutCuts = integratedSingleLine.replace('At 00:05.000, ', '')
  .replace('overall_soundscape:', '[Shot 3] From 12.20 to 12.90 seconds, the baker lowers a tray.\noverall_soundscape:');
const savedMixedCuts = savedWithoutCuts.replace('[Shot 3] From', '[Shot 3] At 00:12.000 From');
assert.equal(readH3PromptProtocol(savedWithoutCuts), undefined, 'new-delivery validation still requires later cuts');
assert.match(getH3PromptProtocolIssue(savedWithoutCuts)!, /缺少有效切点/u);
assert.deepEqual(readExistingH3PromptProtocol(savedWithoutCuts)?.shots, [
  { marker: '[Shot 1]', cut: null }, { marker: '[Shot2]', cut: null }, { marker: '[Shot 3]', cut: null },
], 'saved prose can retain missing cut headers without deriving cuts from action intervals');
assert.equal(getExistingH3PromptProtocolIssue(savedWithoutCuts, savedWithoutCuts), undefined);
assert.deepEqual(readExistingH3PromptProtocol(savedMixedCuts)?.shots.map((shot) => shot.cut), [null, null, 'At 00:12.000']);
for (const malformedAt of ['At 00:05.0', 'At 00:60.000', 'At\t00:05.000', 'at 00:05.000', 'At 00:05.000x']) {
  const malformed = integratedSingleLine.replace('At 00:05.000', malformedAt);
  assert.equal(readExistingH3PromptProtocol(malformed), undefined, 'invalid explicit numeric cuts remain invalid for saved prose');
  assert.match(getExistingH3PromptProtocolIssue(malformed)!, /At切点格式无效/u);
}
for (const invalid of [firstShotTimestamp, nonIncreasingCuts,
  savedWithoutCuts.replace('[Shot 3]', '[Shot2]'),
  savedWithoutCuts.replace('[Shot 3]', '[Shot 4]'),
  savedWithoutCuts.replace('non_diegetic_music:', 'background_music:'),
  savedMixedCuts.replace('overall_soundscape:', '[Shot 4] At 00:11.000 The tray rests.\noverall_soundscape:'),
]) assert.equal(readExistingH3PromptProtocol(invalid), undefined, 'existing prose retains section, numbering, first-cut and cut-order guards');
for (const [source, changed] of [
  [savedWithoutCuts, savedWithoutCuts.replace('[Shot2]', '[Shot 2]')],
  [savedWithoutCuts, savedWithoutCuts.replace('[Shot2] ', '[Shot2] At 00:05.000, ')],
  [savedMixedCuts, savedMixedCuts.replace('At 00:12.000 ', '')],
  [savedMixedCuts, savedMixedCuts.replace('At 00:12.000', 'At 00:13.000')],
]) assert.ok(getExistingH3PromptProtocolIssue(changed, source),
  'preservation operations cannot change literal markers or add, remove or alter actual cuts');

const longMaster = [
  'integrated_multimodal_description:',
  ...Array.from({ length: 10 }, (_, index) => {
    const seconds = index * 15;
    const timestamp = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}.000`;
    return index === 0 ? '[Shot 1] The giant faces the monster.'
      : `[Shot ${index + 1}] At ${timestamp}, the battle continues at the same scale.`;
  }),
  'overall_soundscape: Diegetic battle sounds only.',
  'non_diegetic_music: N/A',
].join('\n');
assert.equal(readH3PromptProtocol(longMaster)?.shots.length, 10,
  'a 150-second master with ten complete 15-second segments is ordinary H3 transport');
assert.equal(getH3PromptProtocolIssue(longMaster, longMaster), undefined);

for (const marker of ['[Shot2]', '[Shot 2]', '[Shot\t2]', '[Shot   2]']) {
  const equivalent = fullReferenceWithStylePreamble.replace('[Shot2]', marker);
  assert.equal(getH3PromptProtocolIssue(equivalent, fullReferenceWithStylePreamble), undefined,
    'legal marker whitespace compares by logical number and cut, not raw typography');
  let equivalentCalls = 0;
  const preserved = await repairH3PromptProtocolWithAi({
    formatReferencePrompt: fullReferenceWithStylePreamble,
    candidatePrompt: equivalent,
    language: '英文',
    request: async () => { equivalentCalls += 1; return fullReferenceWithStylePreamble; },
  });
  assert.equal(equivalentCalls, 0, 'equivalent marker whitespace must not spend an AI repair request');
  assert.equal(preserved, equivalent, 'accepted AI-authored marker and prose remain unchanged');
}

const noMusicSection = integratedSingleLine.replace('non_diegetic_music: N/A', '');
assert.equal(getH3PromptProtocolIssue(noMusicSection),
  'H3缺少必需章节：“non_diegetic_music”；章节标题必须使用正式字段名和半角冒号。');
const referenceAudioOnly = 'overall_soundscape: N/A\nnon_diegetic_music: N/A';
const referenceMarkdownHeadings = fullReferenceWithStylePreamble.replace(
  /^(subject_definitions|summary|retention_analysis|detailed_description|overall_soundscape|non_diegetic_music):/gmu,
  '### $1:',
);
assert.equal(getH3PromptProtocolIssue(referenceAudioOnly, fullReferenceWithStylePreamble),
  'H3缺少必需章节：“subject_definitions”、“summary”、“retention_analysis”、“detailed_description”；章节标题必须使用正式字段名和半角冒号。');
assert.equal(getH3PromptProtocolIssue(referenceMarkdownHeadings, fullReferenceWithStylePreamble),
  'H3缺少必需章节：“subject_definitions”、“summary”、“retention_analysis”、“detailed_description”、“overall_soundscape”、“non_diegetic_music”；章节标题必须使用正式字段名和半角冒号。');
assert.match(getH3PromptProtocolIssue(referenceAudioOnly)!, /integrated_multimodal_description/u,
  'reading without a valid baseline preserves the existing mode inference');
assert.equal(getH3PromptProtocolIssue(integratedSingleLine, fullReferenceWithStylePreamble),
  'H3官方章节名称或顺序与格式基准不一致。',
  'a valid three-field candidate is still incompatible with a six-field baseline');
for (const candidate of [referenceAudioOnly, referenceMarkdownHeadings]) {
  assert.equal(readH3PromptProtocol(candidate), undefined,
    'missing or Markdown-wrapped full-reference headings remain invalid');
  let requests = 0;
  const aiBody = fullReferenceWithStylePreamble.replace('[Shot2]', '[Shot\t2]');
  const result = await repairH3PromptProtocolWithAi({
    formatReferencePrompt: fullReferenceWithStylePreamble, candidatePrompt: candidate, language: '中文',
    request: async (_system, user) => {
      requests += 1;
      const match = user.match(/<h3_format_repair_data>\n([\s\S]*?)\n<\/h3_format_repair_data>/u);
      assert.ok(match);
      const data = JSON.parse(match[1]) as { candidatePrompt: string; formatIssue: string; requiredProtocol: { sections: string[] } };
      assert.equal(data.candidatePrompt, candidate, 'the damaged candidate is sent intact to AI');
      assert.deepEqual(data.requiredProtocol.sections, fullReferenceProtocol!.sections);
      for (const name of ['subject_definitions', 'summary', 'retention_analysis', 'detailed_description']) {
        assert.ok(data.formatIssue.includes(`“${name}”`), 'the diagnosis requests the actual full-reference mode');
      }
      assert.doesNotMatch(data.formatIssue, /integrated_multimodal_description/u,
        'AI feedback must not contradict the valid six-field required protocol');
      return aiBody;
    },
  });
  assert.equal(requests, 1);
  assert.equal(result, aiBody, 'the complete AI repaired body is returned without local normalization');
}
assert.equal(getH3PromptProtocolIssue(`${integratedSingleLine}\noverall_soundscape: N/A`),
  'H3章节“overall_soundscape”重复出现2次。');
assert.equal(getH3PromptProtocolIssue(integratedSingleLine.replace(
  'overall_soundscape: N/A\nnon_diegetic_music: N/A',
  'non_diegetic_music: N/A\noverall_soundscape: N/A',
)), 'H3章节顺序错误；正式顺序应为“integrated_multimodal_description”、“overall_soundscape”、“non_diegetic_music”。');
assert.match(getH3PromptProtocolIssue(`\u0060\u0060\u0060text\n${integratedSingleLine}\n\u0060\u0060\u0060`)!, /代码围栏/u);
assert.equal(getH3PromptProtocolIssue(firstShotTimestamp),
  'H3首镜不应带切点；“[Shot 1]”之后应直接书写镜头正文。');
assert.equal(getH3PromptProtocolIssue(integratedSingleLine.replace('[Shot2]', '[Shot 4]')),
  'H3第2处镜头标记编号不连续；应为“[Shot 2]”。');
assert.equal(getH3PromptProtocolIssue(integratedSingleLine.replace('At 00:05.000, ', '')),
  'H3第2镜缺少有效切点，要求“[Shot 2] At MM:SS.mmm”。');
assert.equal(getH3PromptProtocolIssue(nonIncreasingCuts),
  'H3第3镜的切点“00:05.000”不晚于上一切点“00:05.000”；后续镜头的切点必须严格递增。');
assert.equal(getH3PromptProtocolIssue(integratedSingleLine.replace(
  '[Shot2] At 00:05.000, the camera cuts to the bread while the baker listens.', '[Shot2]',
)), 'H3第2镜缺少镜头正文。');
assert.equal(getH3PromptProtocolIssue(integratedSingleLine.replace(
  '[Shot2] At 00:05.000, the camera cuts to the bread while the baker listens.', '[Shot2] At 00:05.000,',
)), 'H3第2镜在切点“00:05.000”后缺少镜头正文。');
assert.equal(getH3PromptProtocolIssue(integratedSingleLine.replace('[Shot 1]', '- [Shot 1]')),
  'H3章节“integrated_multimodal_description”必须直接以首镜标记“[Shot 1]”开始。');
assert.match(getH3PromptProtocolIssue([
  'integrated_multimodal_description: 剧情隐私内容不能出现在错误提示里。',
  'overall_soundscape: N/A', 'non_diegetic_music: N/A',
].join('\n'))!, /未找到镜头标记/u);
assert.doesNotMatch(getH3PromptProtocolIssue('供应商返回的私密长正文与未知字段 totally_custom_field')!, /私密|totally_custom_field|供应商/u,
  'diagnostics contain only known labels and numeric positions, never source or vendor prose');
for (const nonOfficial of [
  integratedSingleLine.replace(/^(integrated_multimodal_description|overall_soundscape|non_diegetic_music):/gmu, '### $1:'),
  integratedSingleLine.replace('non_diegetic_music:', 'background_music:'),
  integratedSingleLine.replace('integrated_multimodal_description:', 'integrated_multimodal_description：'),
  integratedSingleLine.replace('00:05.000', '00:05.0'),
]) {
  assert.equal(readH3PromptProtocol(nonOfficial), undefined,
    'Markdown, field aliases, missing formal sections and non-official timestamps still need AI repair');
  assert.ok(getH3PromptProtocolIssue(nonOfficial));
}
assert.equal(getH3PromptProtocolIssue(integratedSingleLine.replace('00:05.000', '00:06.000'), integratedSingleLine),
  'H3第2镜的切点与格式基准不一致；请保留该镜原定切点。');
assert.match(getH3PromptProtocolIssue(longMaster, integratedSingleLine)!, /应为2镜，实际10镜/u);
assert.match(getH3PromptProtocolIssue(
  fullReferenceWithStylePreamble.replaceAll('<Picture 1>', '<Picture 2>'), fullReferenceWithStylePreamble,
)!, /参考标签集合/u);

let validRepairCalls = 0;
const untouched = await repairH3PromptProtocolWithAi({
  formatReferencePrompt: fullReferenceWithStylePreamble,
  candidatePrompt: fullReferenceWithStylePreamble,
  language: '英文',
  request: async () => {
    validRepairCalls += 1;
    return fullReferenceWithStylePreamble;
  },
});
assert.equal(validRepairCalls, 0, 'a legal full-reference style preface must not trigger AI repair');
assert.equal(untouched, fullReferenceWithStylePreamble);

let repairCalls = 0;
const repaired = await repairH3PromptProtocolWithAi({
  formatReferencePrompt: fullReferenceWithStylePreamble,
  candidatePrompt: 'integrated_multimodal_description: [Shot 1] At 00:00.500, malformed.',
  language: '英文',
  request: async (system) => {
    repairCalls += 1;
    assert.match(system, /H3_FINAL_BODY_FORMAT_RULE|官方H3|full-reference/u);
    return fullReferenceWithStylePreamble;
  },
});
assert.equal(repairCalls, 1, 'an invalid protocol is sent once to the AI repair stage');
assert.equal(repaired, fullReferenceWithStylePreamble);

// Format repair receives the same identity/no-speech guidance as generation
// and review. It still owns no local interpretation or rewriting of names.
const noSpeechSource = [
  'integrated_multimodal_description:',
  '[Shot 1] 15秒镜头。<Picture 1>提供尾帧构图，<Picture 2>对应林沐，<Picture 3>对应祈凌霜，<Picture 4>对应叶清碧。三人安静抬眼微笑；林沐在第2s按原剧情轻咳一声。台词：无，0秒到15秒全程不说话。',
  'overall_soundscape: 第2s轻咳，其余无声；无对白、无旁白。',
  'non_diegetic_music: N/A',
].join('\n');
const noSpeechFinal = [
  'integrated_multimodal_description:',
  '[Shot 1] A 15-second shot. <Picture 1> fixes the tail-frame composition; <Picture 2> identifies 林沐, <Picture 3> identifies 祈凌霜, and <Picture 4> identifies 叶清碧. These are visual identities, not spoken names. All three glance up and smile naturally. 林沐 gives the authored brief cough at 2s. From 0s through 15s there is no speech, name-calling, chatter, narration or speech articulation; the cough and smiles remain.',
  'overall_soundscape: Only the brief cough at 2s; no speech or narration throughout.',
  'non_diegetic_music: N/A',
].join('\n');
for (const language of ['中文', '英文'] as const) {
  let requests = 0;
  const sourceContext = { sourcePrompt: noSpeechSource, segmentIndex: 10 };
  const invalid = noSpeechFinal.replace('non_diegetic_music: N/A', '');
  const result = await repairH3PromptProtocolWithAi({
    formatReferencePrompt: noSpeechSource,
    candidatePrompt: invalid,
    language,
    sourceContext,
    request: async (system, user) => {
      requests += 1;
      assertH3DescriptionLanguage(system, language);
      assert.ok(system.includes(VISUAL_IDENTITY_SPEECH_SCOPE_RULE));
      assert.ok(system.includes(NO_DIALOGUE_PERFORMANCE_RULE));
      assert.ok(system.includes(H3_DIALOGUE_FORMAT_RULE));
      assert.match(system, /<d>\[Chinese\]/u);
      assert.doesNotMatch(system, /<d>\[中文\]|语言标签写成\[中文\]/u,
        'the existing format-repair request uses the same official language-label contract');
      assert.match(system, /无对白区间不增加闲聊、旁白或即兴音节/u);
      const data = JSON.parse(user.match(/<h3_format_repair_data>\n([\s\S]*?)\n<\/h3_format_repair_data>/u)![1]);
      assert.deepEqual(data.sourceContext, sourceContext);
      assert.equal(data.candidatePrompt, invalid.trim());
      return language === '中文' ? noSpeechSource : noSpeechFinal;
    },
  });
  assert.equal(requests, 1, 'the rules use the existing single format repair, without another review');
  assert.equal(result, language === '中文' ? noSpeechSource : noSpeechFinal,
    'the complete AI response, including identities, cough and expressions, is returned untouched');
  assert.deepEqual(readH3PromptProtocol(result), readH3PromptProtocol(noSpeechSource));
}

const structurallyValidSpeechCandidate = noSpeechFinal.replace(
  'From 0s through 15s there is no speech, name-calling, chatter, narration or speech articulation; the cough and smiles remain.',
  'At 13s, an invented voice calls the three visual names aloud.',
);
assert.equal(getH3PromptProtocolIssue(structurallyValidSpeechCandidate, noSpeechSource), undefined,
  'semantic speech errors belong to the existing AI review, not a local name or content gate');
let semanticGateCalls = 0;
assert.equal(await repairH3PromptProtocolWithAi({
  formatReferencePrompt: noSpeechSource, candidatePrompt: structurallyValidSpeechCandidate, language: '英文',
  request: async () => { semanticGateCalls += 1; return noSpeechFinal; },
}), structurallyValidSpeechCandidate);
assert.equal(semanticGateCalls, 0, 'the protocol helper must not add a hidden paid semantic-review stage');

let boundedRepairCalls = 0;
const recoveredOnThirdAttempt = await repairH3PromptProtocolWithAi({
  formatReferencePrompt: fullReferenceWithStylePreamble,
  candidatePrompt: 'ordinary timeline without H3 sections',
  language: '英文',
  request: async () => {
    boundedRepairCalls += 1;
    return boundedRepairCalls < 3
      ? 'still malformed'
      : fullReferenceWithStylePreamble;
  },
});
assert.equal(boundedRepairCalls, 3, 'the same AI gets bounded additional repair attempts before failing');
assert.equal(recoveredOnThirdAttempt, fullReferenceWithStylePreamble);

const roundCandidates = [
  `${integratedSingleLine}\noverall_soundscape: N/A`,
  nonIncreasingCuts,
  integratedSingleLine,
];
const roundIssues: string[] = [];
const repairedWithFeedback = await repairH3PromptProtocolWithAi({
  formatReferencePrompt: integratedSingleLine,
  candidatePrompt: noMusicSection,
  language: '中文',
  request: async (_system, user) => {
    const match = user.match(/<h3_format_repair_data>\n([\s\S]*?)\n<\/h3_format_repair_data>/u);
    assert.ok(match);
    const data = JSON.parse(match[1]) as { formatIssue: string; candidatePrompt: string; repairAttempt: number };
    roundIssues.push(data.formatIssue);
    assert.equal(data.repairAttempt, roundIssues.length);
    assert.equal(data.candidatePrompt, (roundIssues.length === 1 ? noMusicSection : roundCandidates[roundIssues.length - 2]).trim(),
      'every repair receives the previous complete AI response with only the existing outer trim');
    return roundCandidates[roundIssues.length - 1];
  },
});
assert.equal(repairedWithFeedback, integratedSingleLine);
assert.match(roundIssues[0], /缺少必需章节.*non_diegetic_music/u);
assert.match(roundIssues[1], /overall_soundscape.*重复出现2次/u);
assert.match(roundIssues[2], /第3镜.*不晚于上一切点/u,
  'each AI repair receives the current precise failure, not the stale first failure');

for (const changed of [
  integratedSingleLine.replace('00:05.000', '00:06.000'),
  `${integratedSingleLine}\n<Picture 2>`,
]) {
  let changedCalls = 0;
  assert.equal(await repairH3PromptProtocolWithAi({
    formatReferencePrompt: integratedSingleLine, candidatePrompt: changed, language: '中文',
    request: async () => { changedCalls += 1; return integratedSingleLine; },
  }), integratedSingleLine);
  assert.equal(changedCalls, 1, 'genuine cut or reference changes still go to AI for repair');
}

for (const language of ['中文', '英文'] as const) {
  let failedCalls = 0;
  await assert.rejects(repairH3PromptProtocolWithAi({
    formatReferencePrompt: integratedSingleLine, candidatePrompt: noMusicSection, language,
    request: async () => { failedCalls += 1; return noMusicSection; },
  }), (error: unknown) => error instanceof Error
    && error.message.includes(`AI已自动重试修复H3格式3次（${language}阶段）`)
    && error.message.includes('“non_diegetic_music”')
    && error.message.includes('原有结果保持不变'));
  assert.equal(failedCalls, 3, 'the existing three-repair ceiling remains unchanged');
}

for (const originalError of [
  Object.assign(new Error('Cancelled by caller'), { name: 'AbortError' }),
  Object.assign(new Error('Synthetic transport failure'), { status: 503 }),
]) {
  let failedCalls = 0;
  await assert.rejects(repairH3PromptProtocolWithAi({
    formatReferencePrompt: integratedSingleLine, candidatePrompt: noMusicSection, language: '中文',
    request: async () => { failedCalls += 1; throw originalError; },
  }), (error: unknown) => error === originalError,
  'cancellation and transport failures propagate unchanged, never mislabeled as format exhaustion');
  assert.equal(failedCalls, 1, 'transport/cancellation failures do not consume three format retries');
}

for (const required of [
  'integrated_multimodal_description', 'subject_definitions', 'detailed_description',
  'full-reference', '[Shot N]', 'At MM:SS.mmm', 'Subject/Picture/Video/Audio',
  '主体/空间/光影/镜头/台词/音效', 'AI负责语义与格式改写',
  'overall_soundscape只写整段简短的全局声学概括',
  '具体对白原字、说话人/声源ID、某一镜无对白',
  '不得新增negative_prompt、negative、反向提示词或其它section',
  '后腰抵着的边留在腰的高度',
  '迈出的鞋底落在可走的那一层表面上',
  '腰和髋留在栏杆内侧的空处',
  '每一步的鞋底落在这条路上的下一点',
  '同一个姓名在这一镜只有一个身体',
  'A platform edge against the lower back remains about waist high',
  'A mark on a wall or base remains smaller than the head of that person',
  '同一时刻每人只占一处',
  '合拢、裹住或挡住另一个人时，根仍留在拥有者身上',
  'The wings remain rooted on the owner\'s back',
  '上一镜已经在这一处空间里、这一段没有写离开的人，仍用各自的姓名留在原来的那一处',
  '走来、下楼、进门、见面或把东西交到对方面前已经在前面的镜头发生过',
  '转头、移开目光和低头看脚下只写在做这个动作的人身上',
  '眼睛、手掌、胸口、指向或递出有剧情对象时',
  '手里的衣领是这一套的衣领',
  '这件布移到该部位下面',
  '衣服名称写在解开后面',
  'The collar in his hand remains the collar of the garment already on her',
]) {
  assert.equal(H3_FINAL_BODY_FORMAT_RULE.includes(required), true,
    `final H3 body rule mentions ${required}`);
}
const chineseBodyRule = omitCopiedEnglishExamples(H3_FINAL_BODY_FORMAT_RULE);
assert.match(chineseBodyRule, /手里的衣领是这一套的衣领/u);
assert.match(chineseBodyRule, /场景、服装、道具和风格图写进对应 Subject/u);
assert.match(chineseBodyRule, /后腰抵着的边留在腰的高度/u);
assert.doesNotMatch(chineseBodyRule, /The collar in his hand/u);
assert.match(chineseBodyRule, /根仍留在拥有者身上/u);
assert.doesNotMatch(chineseBodyRule, /The wings remain rooted/u);
assert.doesNotMatch(chineseBodyRule, /waist high/u);
assert.match(H3_FINAL_BODY_FORMAT_RULE, /正文已经把这一拍写成他的主观镜头时/u);
assert.match(MOSE_JIANGHU_NSFW_VIDEO_ACTION_RULE, /侧入、她在他身上/u);
assert.match(MOSE_JIANGHU_NSFW_VIDEO_ACTION_RULE, /他留在她身后时，这一拍从他的眼睛看见她的背/u);
assert.match(MALE_LEAD_POV_GENERATION_RULE, /The camera holds a POV from his eyes with small amplitude at slow speed/u);
assert.equal(omitCopiedEnglishExamples(MALE_LEAD_POV_GENERATION_RULE).includes('The camera holds'), false);
assert.match(NSFW_PROSE_JOINED_MOTION_RULE, /他亲眼看见/u);
assert.match(MALE_LEAD_POV_PROSE_RULE, /正面、后入、侧入、她在他身上/u);
assert.match(MOSE_JIANGHU_NSFW_VIDEO_ACTION_PRESERVATION_RULE, /原稿没有这一拍时保持原机位/u);
assert.equal(
  MOSE_JIANGHU_NSFW_VIDEO_ACTION_PRESERVATION_RULE.includes('每个这样的动作写一次。自动镜数时这一拍单独成一镜'),
  false,
);
assert.match(MOSE_JIANGHU_NSFW_VIDEO_ACTION_TRANSLATION_RULE, /The camera holds a POV from his eyes/u);
assert.match(VIDEO_WARDROBE_SCOPE_RULE, /脱、扯、解、滑落作用在这个人此刻已经穿着的那一件上/u);
assert.match(VIDEO_WARDROBE_SCOPE_RULE, /原文明确先穿上、披上某件资料里没有的衣服时，那件从穿上的动作出现，之后才能被脱掉/u);

console.log('H3 prompt protocol parser and final-body contract checks passed');
