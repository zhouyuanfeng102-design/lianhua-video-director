import type { ImagePromptCategoryPreset, ImagePromptRuleSet } from './imagePromptRules';

export const POSE_ORDINARY_RULE_ID = 'image-rule-pose-ordinary';
export const POSE_NSFW_RULE_ID = 'image-rule-pose-nsfw';

export const POSE_PRESET_IDS = {
  storySolo: 'image-preset-pose-story-solo',
  storyPair: 'image-preset-pose-story-pair',
  customSolo: 'image-preset-pose-custom-solo',
  customPair: 'image-preset-pose-custom-pair',
} as const;

const posePreset = (
  value: Pick<ImagePromptCategoryPreset, 'id' | 'name' | 'description' | 'systemPrompt' | 'outputRules'>,
): ImagePromptCategoryPreset => ({
  ...value,
  assetKind: 'character',
  format: 'natural-language',
  enabled: true,
  version: '1.0.0',
  updatedAt: 0,
});

/** Previous plate sentence. Untouched pose rules still carrying it get the support-surface wording. */
export const PREVIOUS_POSE_PLATE_SENTENCE = '成品是一张姿势参考图：纯黑背景，浅灰哑光人模，脸是空白的，一个机位，从头到脚入画。不画姓名、五官、头发、衣服、房间和文字。';

const plateLook = '成品是一张姿势参考图：纯黑背景，浅灰哑光人模，脸是空白的，一个机位，从头到脚入画。不画姓名、五官、头发、衣服、墙壁、门窗和文字。';

/** Story pose presets keep the source support. A desk stays a table-height platform. */
export const POSE_SOURCE_SPACE_SENTENCE = '提示词原文里的基本空间留在成稿里。案桌、桌子和平台写成一块桌面高度的素色平台，英文写成 a plain platform at table height。床写成同样素色的床台，英文写成 a plain platform at bed height。椅子写成椅面。躺或跪在那一块面上的人，身体留在那一块面上。站在桌旁或台旁的人，脚留在平台旁边更低的地面，人留在平台外侧，英文写成 feet on the lower floor beside the platform。原文写在地面上的姿势留在地面。墙壁、门窗和房间陈设留在画面外。';

export const POSE_PLATE_TEXT = `${plateLook}\n${POSE_SOURCE_SPACE_SENTENCE}`;

const plate = POSE_PLATE_TEXT;

const storySpaceOutput = '原文的案桌、桌子、平台、床和椅子留成对应高度的素色承重面。站在旁边的人，脚留在更低的地面。';

export const POSE_CATEGORY_PRESETS: readonly ImagePromptCategoryPreset[] = [
  posePreset({
    id: POSE_PRESET_IDS.storySolo,
    name: '姿势 · 剧情单人',
    description: '把当前剧情里已经写明的单人姿势画成一张人模参考图。',
    systemPrompt: `${plate}\n只使用剧情里这一拍已经写明的一个人的姿势、承重和手脚。`,
    outputRules: `一段话写完人数、底板、姿势、承重面和机位。不另请模型补动作。${storySpaceOutput}`,
  }),
  posePreset({
    id: POSE_PRESET_IDS.storyPair,
    name: '姿势 · 剧情多人',
    description: '把当前剧情里已经列出的人物姿势画成一张人模参考图。',
    systemPrompt: `${plate}\n先写每个人自己的姿势和所在的承重面，再写谁在上、谁在下、谁在左、谁在右。`,
    outputRules: `每个人各自一条身体。接触只留在剧情已经写明的那一处。人数以列出的对应人物为准，不增删人。${storySpaceOutput}`,
  }),
  posePreset({
    id: POSE_PRESET_IDS.customSolo,
    name: '姿势 · 自定义单人',
    description: '按用户选定或写下的单人姿势画人模。',
    systemPrompt: `${plate}\n姿势来自用户选定的姿势或写下的句子。`,
    outputRules: '不把自定义句子改成另一个姿势。',
  }),
  posePreset({
    id: POSE_PRESET_IDS.customPair,
    name: '姿势 · 自定义多人',
    description: '按用户选定或写下的多人姿势画人模。',
    systemPrompt: `${plate}\n先写每个人自己的姿势和位置，再写这一处接触。`,
    outputRules: '一个人一条身体，接触只写一次。',
  }),
];

const ordinaryRule = [
  plate,
  '顺序是人数、基本姿势、承重、腿、手臂、躯干、头的朝向、一个机位。',
  '左右写成这个人自己的左侧，或全篇只用画面左侧。',
  '普通姿势写到站、坐、跪、手脚和朝向。',
].join('\n');

const nsfwRule = [
  plate,
  '沿用普通姿势的顺序。多于一人时先写各自的姿势和位置，再写这一处接触属于谁。',
  '接触写成已经停住的这一下，不写成一段动作过程。',
].join('\n');

const poseRule = (
  id: string,
  name: string,
  description: string,
  systemPrompt: string,
): ImagePromptRuleSet => ({
  id,
  name,
  backend: 'all',
  format: 'natural-language',
  description,
  systemPrompt,
  outputRules: '成稿由姿势页按所选格式直接写成。自然语言是一段话。标签用逗号分隔，双人可用 BREAK 或角色段分开。不输出规则说明。',
  negativePrompt: 'clothes, face, hair, room, text, extra limbs, multiple panels',
  categoryPresetIds: Object.values(POSE_PRESET_IDS),
  defaultPresetByAssetKind: {},
  enabled: true,
  version: '1.0.0',
  updatedAt: 0,
});

export const POSE_RULE_SETS: readonly ImagePromptRuleSet[] = [
  poseRule(POSE_ORDINARY_RULE_ID, '普通姿势生图规则', '把站、坐、跪和相对位置画成浅灰无脸人模。', ordinaryRule),
  poseRule(POSE_NSFW_RULE_ID, 'NSFW姿势生图规则', '在同一块人模底板上，保留剧情或自定义已经写明的那一处接触。', nsfwRule),
];
