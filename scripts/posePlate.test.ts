import assert from 'node:assert/strict';
import test from 'node:test';
import { poseStoryConverterSystemPrompt } from '../src/customImagePrompt';
import { POSE_LIBRARY, poseLibraryFor, posePlotForStory, poseProseFromStory, renderPosePrompt, storyPoseConversionSource } from '../src/posePlate';
import { POSE_CATEGORY_PRESETS, POSE_NSFW_RULE_ID, POSE_ORDINARY_RULE_ID, POSE_PRESET_IDS, POSE_RULE_SETS, POSE_SOURCE_SPACE_SENTENCE, PREVIOUS_POSE_PLATE_SENTENCE } from '../src/posePromptRules';
import { IMAGE_PROMPT_RULE_CATALOG_VERSION, migrateImagePromptRulesState, normalizeImagePromptRulesState } from '../src/imagePromptRules';

test('library pose plates stay mannequins and keep one contact for the riding pose', () => {
  const kneel = renderPosePrompt({ audience: 'ordinary', format: 'zh', source: 'library', libraryId: 'kneel-open', sexes: ['female'] });
  assert.match(kneel, /浅灰哑光人模/);
  assert.match(kneel, /两膝分开/);
  assert.doesNotMatch(kneel, /衣服|头发|房间/);
  const ride = renderPosePrompt({ audience: 'nsfw', format: 'en', source: 'library', libraryId: 'ride-open', sexes: ['male', 'female'] });
  assert.match(ride, /straddles his hips/);
  assert.match(ride, /single point of contact/);
  const tags = renderPosePrompt({ audience: 'nsfw', format: 'nai-tags', source: 'library', libraryId: 'ride-open', sexes: ['male', 'female'] });
  assert.equal(tags.split('|').length, 3);
  assert.match(tags, /cowgirl position/);
});

test('story pose conversion source keeps the selected people and the segment', () => {
  const source = storyPoseConversionSource(
    [{ name: '小舞', sex: 'female' }, { name: '玉小刚', sex: 'male' }],
    '她跪着，两手撑在身前。',
  );
  assert.match(source, /小舞，女性人模/);
  assert.match(source, /玉小刚，男性人模/);
  assert.match(source, /人数：2/);
  assert.match(source, /提示词原文：\n她跪着，两手撑在身前。/);
  assert.doesNotMatch(source, /这一段要画的姿势/);
  assert.doesNotMatch(source, /纯黑背景|浅灰哑光人模|姿势是/);
  assert.equal(storyPoseConversionSource([], '  只留这一拍。  '), '只留这一拍。');
  assert.equal(storyPoseConversionSource([{ name: '  ', sex: 'female' }], '她跪着。'), '她跪着。');
  assert.equal(storyPoseConversionSource([{ name: '小舞', sex: 'female' }], '   '), '');
  assert.equal(renderPosePrompt({ audience: 'ordinary', format: 'zh', source: 'custom', sexes: [], poseText: '站着' }), '');
  const three = renderPosePrompt({
    audience: 'ordinary', format: 'zh', source: 'custom', sexes: ['male', 'female', 'male'], poseText: '三人站成一排。',
  });
  assert.match(three, /三名人模/);
  assert.match(three, /第一名是成年男性人模/);
  assert.match(three, /第三名是成年男性人模/);
  assert.match(three, /三人站成一排/);
  const tags = renderPosePrompt({
    audience: 'ordinary', format: 'nai-tags', source: 'custom', sexes: ['male', 'female', 'female'], poseText: '站成一排',
  });
  assert.equal(tags.split('|').length, 4);
});

test('story pose conversion asks the text API with the selected rule set and category preset', () => {
  const system = poseStoryConverterSystemPrompt({
    rule: { name: 'OpenAI / GPT Image 生图规则', format: 'natural-language', systemPrompt: '规则正文', outputRules: '规则输出' },
    preset: { name: '姿势 · 剧情双人', systemPrompt: '预设正文', outputRules: '预设输出' },
    width: 1024,
    height: 1536,
  });
  assert.match(system, /<image_prompt_rule_set>[\s\S]*规则正文[\s\S]*规则输出[\s\S]*<\/image_prompt_rule_set>/u);
  assert.match(system, /<image_prompt_category_preset>[\s\S]*预设正文[\s\S]*预设输出[\s\S]*<\/image_prompt_category_preset>/u);
  assert.match(system, /1024 × 1536/);
  assert.doesNotMatch(system, /纯黑背景|浅灰哑光人模|保留用户本次要求/);
});

test('story pose prose keeps the segment body and drops the dialogue appendix', () => {
  assert.equal(poseProseFromStory('她跪着，两手撑在身前。\n【本段实际对白记录】\n[{"speaker":"甲"}]\n【正文与对白记录的关系】\n说明'), '她跪着，两手撑在身前。');
  assert.equal(poseProseFromStory('  只留这一拍的姿势。  '), '只留这一拍的姿势。');
});

test('story pose keeps the saved prompt text unchanged', () => {
  const prompt = '[Shot 2] At 00:07.000\n嘴唇含住。overall_soundscape:\n室内。';
  assert.equal(posePlotForStory(`  ${prompt}  `), prompt);
  assert.equal(posePlotForStory(''), '');
  assert.equal(posePlotForStory('   '), '');
});

test('nsfw pose library has fifty distinct pair templates', () => {
  const nsfw = POSE_LIBRARY.filter((entry) => entry.audience === 'nsfw' && entry.sexes.length === 2);
  assert.ok(nsfw.length >= 51);
  assert.equal(new Set(nsfw.map((entry) => entry.id)).size, nsfw.length);
  assert.equal(new Set(nsfw.map((entry) => entry.name)).size, nsfw.length);
  assert.equal(new Set(nsfw.map((entry) => entry.zh)).size, nsfw.length);
  assert.equal(nsfw.filter((entry) => entry.id === 'ride-open').length, 1);
  assert.equal(poseLibraryFor('nsfw', 2).length, nsfw.length);
  assert.equal(poseLibraryFor('nsfw', 1).length, 0);
  assert.ok(POSE_LIBRARY.every((entry) => entry.name.includes('-')));
  assert.ok(POSE_LIBRARY.filter((entry) => entry.name.startsWith('口交-')).length >= 30);
});

test('pose rules join an installed catalog and stay out of an empty library', () => {
  assert.equal(POSE_RULE_SETS.length, 2);
  const current = normalizeImagePromptRulesState(undefined);
  assert.ok(current.ruleSets.some((rule) => rule.id === POSE_ORDINARY_RULE_ID));
  assert.ok(current.ruleSets.some((rule) => rule.id === POSE_NSFW_RULE_ID));
  const installed = {
    ...current,
    catalogVersion: 27,
    ruleSets: current.ruleSets.filter((rule) => rule.id !== POSE_ORDINARY_RULE_ID && rule.id !== POSE_NSFW_RULE_ID),
    categoryPresets: current.categoryPresets.filter((preset) => !preset.id.startsWith('image-preset-pose-')),
  };
  const migrated = migrateImagePromptRulesState(installed);
  assert.equal(migrated.catalogVersion, IMAGE_PROMPT_RULE_CATALOG_VERSION);
  assert.ok(migrated.ruleSets.some((rule) => rule.id === POSE_NSFW_RULE_ID));
  const empty = migrateImagePromptRulesState({ ...installed, ruleSets: [], categoryPresets: [] });
  assert.equal(empty.ruleSets.length, 0);
  assert.equal(POSE_LIBRARY.filter((entry) => entry.audience === 'ordinary' && entry.sexes.length === 1).length >= 1, true);
});

test('untouched pose pair wording follows the listed people and keeps an edited copy', () => {
  const current = normalizeImagePromptRulesState(undefined);
  const previousOutput = '两个人各自一条身体。接触只留在剧情已经写明的那一处。';
  const previousClause = '两人时先写各自的姿势和位置，再写这一处接触属于谁。';
  const legacy = {
    ...current,
    catalogVersion: 28,
    categoryPresets: current.categoryPresets.map((preset) => (
      preset.id === POSE_PRESET_IDS.storyPair
        ? { ...preset, name: '姿势 · 剧情双人', description: '把当前剧情里已经写明的双人姿势画成一张人模参考图。', outputRules: previousOutput, updatedAt: 0 }
        : preset.id === POSE_PRESET_IDS.customPair
          ? { ...preset, name: '姿势 · 自定义双人', description: '按用户选定或写下的双人姿势画人模。', updatedAt: 0 }
          : preset
    )),
    ruleSets: current.ruleSets.map((rule) => (
      rule.id === POSE_NSFW_RULE_ID
        ? { ...rule, systemPrompt: rule.systemPrompt.replace('多于一人时先写各自的姿势和位置，再写这一处接触属于谁。', previousClause), updatedAt: 0 }
        : rule
    )),
  };
  const migrated = migrateImagePromptRulesState(legacy);
  const pair = migrated.categoryPresets.find((preset) => preset.id === POSE_PRESET_IDS.storyPair);
  const customPair = migrated.categoryPresets.find((preset) => preset.id === POSE_PRESET_IDS.customPair);
  const nsfw = migrated.ruleSets.find((rule) => rule.id === POSE_NSFW_RULE_ID);
  assert.equal(pair?.name, '姿势 · 剧情多人');
  assert.equal(customPair?.name, '姿势 · 自定义多人');
  assert.match(pair?.outputRules || '', /每个人各自一条身体/);
  assert.match(pair?.outputRules || '', /人数以列出的对应人物为准/);
  assert.match(nsfw?.systemPrompt || '', /多于一人时先写各自的姿势和位置/);
  assert.doesNotMatch(nsfw?.systemPrompt || '', /两人时先写/);
  const edited = migrateImagePromptRulesState({
    ...legacy,
    categoryPresets: legacy.categoryPresets.map((preset) => (
      preset.id === POSE_PRESET_IDS.storyPair ? { ...preset, updatedAt: 5 } : preset
    )),
    ruleSets: legacy.ruleSets.map((rule) => (
      rule.id === POSE_NSFW_RULE_ID ? { ...rule, updatedAt: 5 } : rule
    )),
  });
  assert.equal(edited.categoryPresets.find((preset) => preset.id === POSE_PRESET_IDS.storyPair)?.name, '姿势 · 剧情双人');
  assert.equal(edited.categoryPresets.find((preset) => preset.id === POSE_PRESET_IDS.storyPair)?.outputRules, previousOutput);
  assert.match(edited.ruleSets.find((rule) => rule.id === POSE_NSFW_RULE_ID)?.systemPrompt || '', /两人时先写各自的姿势和位置/);
  assert.deepEqual(migrateImagePromptRulesState(migrated), migrated);
});

test('story pose preset keeps the source support surface', () => {
  const pair = POSE_CATEGORY_PRESETS.find((preset) => preset.id === POSE_PRESET_IDS.storyPair);
  assert.match(pair?.systemPrompt || '', /桌面高度的素色平台/);
  assert.match(pair?.systemPrompt || '', /feet on the lower floor beside the platform/);
  assert.match(pair?.outputRules || '', /对应高度的素色承重面/);
  assert.doesNotMatch(pair?.systemPrompt || '', /不画姓名、五官、头发、衣服、房间和文字/);
  assert.equal(pair?.name, '姿势 · 剧情多人');
  const current = normalizeImagePromptRulesState(undefined);
  const oldPrompt = `${PREVIOUS_POSE_PLATE_SENTENCE}先写每个人自己的姿势，再写谁在上、谁在下、谁在左、谁在右。`;
  const oldOutput = '每个人各自一条身体。接触只留在剧情已经写明的那一处。人数以列出的对应人物为准，不增删人。';
  const installed = {
    ...current,
    catalogVersion: 29,
    categoryPresets: current.categoryPresets.map((preset) => (
      preset.id === POSE_PRESET_IDS.storyPair
        ? { ...preset, systemPrompt: oldPrompt, outputRules: oldOutput, updatedAt: 0 }
        : preset
    )),
  };
  const migrated = migrateImagePromptRulesState(installed);
  const updated = migrated.categoryPresets.find((preset) => preset.id === POSE_PRESET_IDS.storyPair);
  assert.ok((updated?.systemPrompt || '').includes(POSE_SOURCE_SPACE_SENTENCE));
  assert.match(updated?.outputRules || '', /素色承重面/);
  assert.doesNotMatch(updated?.systemPrompt || '', /衣服、房间和文字/);
  const kept = migrateImagePromptRulesState({
    ...installed,
    categoryPresets: installed.categoryPresets.map((preset) => (
      preset.id === POSE_PRESET_IDS.storyPair ? { ...preset, updatedAt: 5 } : preset
    )),
  });
  assert.equal(kept.categoryPresets.find((preset) => preset.id === POSE_PRESET_IDS.storyPair)?.systemPrompt, oldPrompt);
  assert.equal(kept.categoryPresets.find((preset) => preset.id === POSE_PRESET_IDS.storyPair)?.outputRules, oldOutput);
});
