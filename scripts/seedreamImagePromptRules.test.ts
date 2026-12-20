import assert from 'node:assert/strict';
import {
  BUILT_IN_IMAGE_PROMPT_CATEGORY_PRESETS,
  BUILT_IN_IMAGE_PROMPT_RULE_SETS,
  buildImagePromptConverterSystemPrompt,
  IMAGE_PROMPT_RULE_CATALOG_VERSION,
  imagePromptNarrativeContract,
  migrateImagePromptRulesState,
  normalizeImagePromptRulesState,
  resolveImagePromptSelection,
  type ImagePromptRulesState,
} from '../src/imagePromptRules';
import {
  LEGACY_SEEDREAM_SPATIAL_CLAUSE,
  SEEDREAM_CATEGORY_PRESETS,
  SEEDREAM_FIVE_VIEW_PRESET_ID,
  SEEDREAM_PRIVATE_PRESET_ID,
  SEEDREAM_PRIVATE_RULE_ID,
  SEEDREAM_RULE_ID,
  SEEDREAM_RULE_SETS,
  isSeedreamImageModel,
} from '../src/seedreamImagePromptRules';
import { buildStoryboardImagePromptWithReferences } from '../src/storyboardImageReferences';
import { IMAGE_STORY_SPATIAL_STATE_RULE } from '../src/spatialContinuityRules';

const tests: Array<{ name: string; run: () => void }> = [];
const test = (name: string, run: () => void): void => {
  tests.push({ name, run });
};

const savedFactoryState = (): ImagePromptRulesState => normalizeImagePromptRulesState(
  JSON.parse(JSON.stringify(normalizeImagePromptRulesState(undefined))),
);

const ordinaryPresetIds = SEEDREAM_CATEGORY_PRESETS
  .filter((preset) => preset.id !== SEEDREAM_PRIVATE_PRESET_ID)
  .map((preset) => preset.id);

test('Seedream registers one ordinary rule, one private rule and ten category presets', () => {
  assert.equal(SEEDREAM_RULE_SETS.length, 2);
  assert.equal(SEEDREAM_CATEGORY_PRESETS.length, 10);
  const ordinary = BUILT_IN_IMAGE_PROMPT_RULE_SETS.find((rule) => rule.id === SEEDREAM_RULE_ID)!;
  const privateRule = BUILT_IN_IMAGE_PROMPT_RULE_SETS.find((rule) => rule.id === SEEDREAM_PRIVATE_RULE_ID)!;
  assert.equal(ordinary.format, 'natural-language');
  assert.equal(ordinary.backend, 'openai');
  assert.deepEqual(ordinary.categoryPresetIds, ordinaryPresetIds);
  assert.equal(ordinary.defaultPresetByAssetKind['character-private'], undefined);
  assert.equal(ordinary.categoryPresetIds.includes(SEEDREAM_FIVE_VIEW_PRESET_ID), true);
  assert.deepEqual(privateRule.categoryPresetIds, [SEEDREAM_PRIVATE_PRESET_ID]);
  assert.equal(privateRule.defaultPresetByAssetKind['character-private'], SEEDREAM_PRIVATE_PRESET_ID);
  assert.match(ordinary.systemPrompt, /图1/);
  assert.match(ordinary.systemPrompt, /一张图内部的区域/);
  assert.match(ordinary.systemPrompt, /不写一组/);
  assert.match(ordinary.systemPrompt, /画面风格/);
  assert.match(ordinary.systemPrompt, /只取该人的脸和头发/);
  assert.equal(ordinary.systemPrompt.includes('距离端点'), false);
  assert.match(ordinary.outputRules, /画面风格原词/);
  assert.match(privateRule.description, /不自动改词/);
  assert.equal(privateRule.systemPrompt.includes('距离端点'), false);
  for (const preset of SEEDREAM_CATEGORY_PRESETS) {
    assert.equal(BUILT_IN_IMAGE_PROMPT_CATEGORY_PRESETS.some((item) => item.id === preset.id), true);
    assert.equal(preset.format, 'natural-language');
    assert.equal(preset.systemPrompt.includes(IMAGE_STORY_SPATIAL_STATE_RULE), false, preset.id);
  }
  const storyboard = SEEDREAM_CATEGORY_PRESETS.find((preset) => preset.id === 'image-preset-seedream-storyboard')!;
  assert.match(storyboard.systemPrompt, /画面风格/);
  assert.match(storyboard.systemPrompt, /规则原句抄进正文/);
  assert.match(storyboard.outputRules, /画面风格原词/);
});

test('Seedream image ids select the ordinary or private rule and ignore chat models', () => {
  for (const model of [
    'seedream-4.5',
    'seedream-4-0-250828',
    'doubao-seedream-5-5-261028',
    'dola-seedream-5-0-pro-260628',
    'seedream-5-0-lite-260128',
    'bytedance/seedream-4.5',
    ' Seedream 4.5 ',
  ]) {
    assert.equal(isSeedreamImageModel(model), true, model);
    const ordinary = resolveImagePromptSelection({ backend: 'openai', model, assetKind: 'character' });
    assert.equal(ordinary.ruleSet.id, SEEDREAM_RULE_ID, model);
    assert.equal(ordinary.ruleSource, 'backend-default');
    assert.equal(ordinary.preset.id, 'image-preset-seedream-character');
    const privateImage = resolveImagePromptSelection({ backend: 'openai', model, assetKind: 'character-private' });
    assert.equal(privateImage.ruleSet.id, SEEDREAM_PRIVATE_RULE_ID, model);
    assert.equal(privateImage.preset.id, SEEDREAM_PRIVATE_PRESET_ID);
  }
  for (const model of ['', 'doubao-seed-1.6', 'doubao-pro', 'gemini-2.5-flash-image', 'grok-imagine-image', 'krea-2', '即梦']) {
    assert.equal(isSeedreamImageModel(model), false, model);
    const selected = resolveImagePromptSelection({ backend: 'openai', model, assetKind: 'character' });
    assert.notEqual(selected.ruleSet.id, SEEDREAM_RULE_ID, model);
  }
});

test('a saved rule choice and a non-five-view sheet stay on the explicit selection', () => {
  const manual = resolveImagePromptSelection({
    backend: 'openai', model: 'doubao-seedream-4-5-251128', assetKind: 'character',
    manualRuleSetId: 'image-rule-openai-gpt-image',
  });
  assert.equal(manual.ruleSet.id, 'image-rule-openai-gpt-image');
  assert.equal(manual.ruleSource, 'manual');
  const fiveView = resolveImagePromptSelection({
    backend: 'openai', model: 'seedream-4.5', assetKind: 'character-sheet', imageVariant: 'five-view',
  });
  assert.equal(fiveView.preset.id, SEEDREAM_FIVE_VIEW_PRESET_ID);
  assert.equal(fiveView.presetSource, 'variant-recommendation');
  const turnaround = resolveImagePromptSelection({
    backend: 'openai', model: 'seedream-4.5', assetKind: 'character-sheet', imageVariant: 'turnaround',
  });
  assert.equal(turnaround.preset.id, 'image-preset-seedream-character-sheet');
  assert.equal(turnaround.presetSource, 'rule-default');
});

test('Seedream storyboard conversion uses one still pose and one adult scale', () => {
  const seedream = resolveImagePromptSelection({ backend: 'openai', model: 'dola-seedream-5.5-i2i', assetKind: 'storyboard' });
  const system = buildImagePromptConverterSystemPrompt(seedream, '', 'first-frame');
  assert.equal(seedream.ruleSet.id, SEEDREAM_RULE_ID);
  assert.match(system, /画面风格/);
  assert.match(system, /不把规则口号写进正文/);
  assert.equal(system.includes('最终正文要写出'), false);
  assert.equal(system.includes(IMAGE_STORY_SPATIAL_STATE_RULE), false);
  assert.equal(system.includes('禁止多余肢体'), false);
  assert.equal(imagePromptNarrativeContract('storyboard', 'first-frame', true).includes('距离端点'), false);
  const other = resolveImagePromptSelection({ backend: 'openai', model: 'gpt-image-1', assetKind: 'storyboard' });
  assert.match(buildImagePromptConverterSystemPrompt(other, '', 'first-frame'), /距离端点/);
  const prompt = buildStoryboardImagePromptWithReferences('伊卡洛斯坐在沙发边缘。', [{
    id: 'icaros', name: '伊卡洛斯', type: 'image', dataUrl: 'data:image/png;base64,aa',
    referenceEntityBinding: { kind: 'character', entityId: 'c1' },
  }], {
    seedream: true,
    characters: [{ id: 'c1', name: '伊卡洛斯', assetIds: ['icaros'] }],
  });
  assert.match(prompt, /图1只取伊卡洛斯的脸和头发/);
  assert.equal(prompt.includes('不增加手、腿'), false);
  const privatePrompt = buildStoryboardImagePromptWithReferences('伊卡洛斯坐在沙发边缘，两腿分开。', [{
    id: 'skin', name: '伊卡洛斯私密', type: 'image', dataUrl: 'data:image/png;base64,aa',
    referenceScope: 'nsfw-private-profile', imageVariant: 'private-close-up',
    referenceEntityBinding: { kind: 'character', entityId: 'c1' },
  }], {
    seedream: true,
    characters: [{ id: 'c1', name: '伊卡洛斯', assetIds: ['skin'] }],
  });
  assert.match(privatePrompt, /两条腿仍按正文从髋连到脚/);
  assert.equal(privatePrompt.includes('不增加手、腿'), false);
  const kept = buildStoryboardImagePromptWithReferences(
    `${privatePrompt}图9只给伊卡洛斯这一下姿势里已经接触的那一处皮肤的样子，不增加手、腿或另一个身体。`,
    [{
      id: 'skin', name: '伊卡洛斯私密', type: 'image', dataUrl: 'data:image/png;base64,aa',
      referenceScope: 'nsfw-private-profile', imageVariant: 'private-close-up',
      referenceEntityBinding: { kind: 'character', entityId: 'c1' },
    }],
    {
      seedream: true,
      characters: [{ id: 'c1', name: '伊卡洛斯', assetIds: ['skin'] }],
    },
  );
  assert.equal(kept.includes('不增加手、腿'), false);
  assert.match(system, /两只脚留在地面上/);
  assert.equal(prompt.includes('头一样大'), false);
  assert.equal(prompt.includes('身体结构'), false);
  assert.equal(prompt.includes('角色 ID'), false);
});

test('unchanged Seedream factory text adopts the still frame and edited text stays', () => {
  const current = savedFactoryState();
  const old = {
    ...current,
    catalogVersion: 23,
    ruleSets: current.ruleSets.map((rule) => rule.id === SEEDREAM_RULE_ID
      ? { ...rule, systemPrompt: rule.systemPrompt.replace(rule.systemPrompt, `${LEGACY_SEEDREAM_SPATIAL_CLAUSE}\n旧出厂`) }
      : rule),
    categoryPresets: current.categoryPresets.map((preset) => preset.id === 'image-preset-seedream-storyboard'
      ? { ...preset, systemPrompt: `${preset.systemPrompt}\n${LEGACY_SEEDREAM_SPATIAL_CLAUSE}` }
      : preset),
  };
  const migrated = migrateImagePromptRulesState(JSON.parse(JSON.stringify(old)));
  assert.equal(migrated.catalogVersion, IMAGE_PROMPT_RULE_CATALOG_VERSION);
  assert.match(migrated.ruleSets.find((rule) => rule.id === SEEDREAM_RULE_ID)!.systemPrompt, /画面风格/);
  assert.match(migrated.categoryPresets.find((preset) => preset.id === 'image-preset-seedream-storyboard')!.systemPrompt, /画面风格/);
  const edited = {
    ...old,
    ruleSets: old.ruleSets.map((rule) => rule.id === SEEDREAM_RULE_ID
      ? { ...rule, description: '手改过的说明', systemPrompt: LEGACY_SEEDREAM_SPATIAL_CLAUSE }
      : rule),
  };
  const kept = migrateImagePromptRulesState(JSON.parse(JSON.stringify(edited)));
  assert.equal(kept.ruleSets.find((rule) => rule.id === SEEDREAM_RULE_ID)!.systemPrompt, LEGACY_SEEDREAM_SPATIAL_CLAUSE);
});

test('catalog 22 installed libraries gain Seedream once and sparse libraries do not', () => {
  const current = savedFactoryState();
  const installed = {
    ...current,
    catalogVersion: 22,
    ruleSets: current.ruleSets.filter((rule) => rule.id !== SEEDREAM_RULE_ID && rule.id !== SEEDREAM_PRIVATE_RULE_ID),
    categoryPresets: current.categoryPresets.filter((preset) => !preset.id.startsWith('image-preset-seedream')),
  };
  const migrated = migrateImagePromptRulesState(installed);
  assert.equal(migrated.catalogVersion, IMAGE_PROMPT_RULE_CATALOG_VERSION);
  assert.equal(migrated.ruleSets.filter((rule) => rule.id === SEEDREAM_RULE_ID).length, 1);
  assert.equal(migrated.ruleSets.filter((rule) => rule.id === SEEDREAM_PRIVATE_RULE_ID).length, 1);
  assert.equal(migrated.categoryPresets.filter((preset) => preset.id.startsWith('image-preset-seedream')).length, 10);
  assert.deepEqual(migrateImagePromptRulesState(migrated), migrated);

  const sparse = {
    ...installed,
    ruleSets: installed.ruleSets.slice(0, 1),
    categoryPresets: installed.categoryPresets.slice(0, 1),
  };
  const sparseMigrated = migrateImagePromptRulesState(sparse);
  assert.equal(sparseMigrated.ruleSets.some((rule) => rule.id === SEEDREAM_RULE_ID), false);
  assert.equal(sparseMigrated.categoryPresets.some((preset) => preset.id.startsWith('image-preset-seedream')), false);

  const deleted = {
    ...migrated,
    ruleSets: migrated.ruleSets.filter((rule) => rule.id !== SEEDREAM_RULE_ID),
    categoryPresets: migrated.categoryPresets.filter((preset) => preset.id !== SEEDREAM_FIVE_VIEW_PRESET_ID),
  };
  assert.deepEqual(migrateImagePromptRulesState(JSON.parse(JSON.stringify(deleted))), deleted);
});

let passed = 0;
for (const item of tests) {
  try {
    item.run();
    passed += 1;
    console.log(`PASS ${item.name}`);
  } catch (error) {
    console.error(`FAIL ${item.name}`);
    throw error;
  }
}
console.log(`seedream image prompt rules: ${passed}/${tests.length} passed`);
