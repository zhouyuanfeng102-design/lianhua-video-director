import assert from 'node:assert/strict';
import test from 'node:test';
import { poseStoryConverterSystemPrompt } from '../src/customImagePrompt';
import { POSE_LIBRARY, poseLibraryFor, poseProseFromStory, renderPosePrompt, storyPoseConversionSource } from '../src/posePlate';
import { POSE_NSFW_RULE_ID, POSE_ORDINARY_RULE_ID, POSE_RULE_SETS } from '../src/posePromptRules';
import { migrateImagePromptRulesState, normalizeImagePromptRulesState } from '../src/imagePromptRules';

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
  assert.match(source, /她跪着，两手撑在身前。/);
  assert.doesNotMatch(source, /纯黑背景|浅灰哑光人模|姿势是/);
  assert.equal(storyPoseConversionSource([], '  只留这一拍。  '), '只留这一拍。');
  assert.equal(storyPoseConversionSource([{ name: '  ', sex: 'female' }], '她跪着。'), '她跪着。');
  assert.equal(storyPoseConversionSource([{ name: '小舞', sex: 'female' }], '   '), '');
  assert.equal(renderPosePrompt({ audience: 'ordinary', format: 'zh', source: 'custom', sexes: [], poseText: '站着' }), '');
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
  assert.equal(migrated.catalogVersion, 28);
  assert.ok(migrated.ruleSets.some((rule) => rule.id === POSE_NSFW_RULE_ID));
  const empty = migrateImagePromptRulesState({ ...installed, ruleSets: [], categoryPresets: [] });
  assert.equal(empty.ruleSets.length, 0);
  assert.equal(POSE_LIBRARY.filter((entry) => entry.audience === 'ordinary' && entry.sexes.length === 1).length >= 1, true);
});
