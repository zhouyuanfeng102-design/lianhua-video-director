import type { ImagePromptCategoryPreset, ImagePromptRuleSet } from './imagePromptRules';
import { withPropImageSpecificationPreset, withPropImageSpecificationRule } from './imagePropPromptRules';
import { MOSE_JIANGHU_PRIVATE_IMAGE_PROMPT_RULE } from './nsfwPromptRules';

/** Seedream 4.0–5.5 prompt shape from the Volcengine and BytePlus guides
 * updated 2026-12-16. Ratio, resolution and batch size stay API parameters.
 */
export const SEEDREAM_RULE_ID = 'image-rule-seedream';
export const SEEDREAM_PRIVATE_RULE_ID = 'image-rule-seedream-private';
export const SEEDREAM_FIVE_VIEW_PRESET_ID = 'image-preset-seedream-five-view';
export const SEEDREAM_PRIVATE_PRESET_ID = 'image-preset-seedream-character-private';

/** Previous factory sentence. Request copies drop it; saved edited rules stay. */
export const LEGACY_SEEDREAM_SPATIAL_CLAUSE = '剧情画面先写动作阶段、世界站位、距离端点、地标与通路，再写摄影机和此时可见的身份。普通身份设定图、角色私密资料图与无人环境只落实本次目标，不从背景剧情补入人物或重演事件。';
export const LEGACY_SEEDREAM_NARRATIVE_OUTPUT = '剧情画面把世界站位、距离端点、地标与通路写入最终正文；近景保留实际裁切，不把画外对象补进画面。';

export const LEGACY_SEEDREAM_STILL_PART = '动作里点到的手、腿、胸和翅膀，就是这个人这一下连在身上的那一处，只写一次。';
/** Prior still contract. It told the writer to omit knees and shins, so a
 * seated pose lost the leg chain and Seedream drew the pelvis as one mass. */
export const LEGACY_SEEDREAM_STILL_FRAME_CONTRACT_V27 = '最终正文是交给 Seedream 的画面，不是规则说明。第一句照抄资料里的视觉风格或画面风格原词，例如真人电影、写实；没有风格资料时不另造画风，也不跟着参考图改成动漫。接着写这一下的机位，以及每人一句姿势：姓名、在房间的哪一侧、正在做什么。坐着和跪着的人按同一身材理解，用他们的位置写出来，不要把「头一样大」「同一成人比例」「只取脸和头发」这些规则原句抄进正文。裸露和衣着留在姿势句里，不要把阴唇、穴口、小穴、手指、膝盖、小腿写成独立物件。整段八十到二百二十个汉字。';
export const SEEDREAM_STILL_FRAME_CONTRACT = '最终正文是交给 Seedream 的画面，不是规则说明。第一句照抄资料里的视觉风格或画面风格原词，例如真人电影、写实；没有风格资料时不另造画风，也不跟着参考图改成动漫。接着写这一下的机位，以及每人一句姿势：姓名、在房间的哪一侧、正在做什么。坐着和跪着的人按同一身材理解，用他们的位置写出来，不要把「头一样大」「同一成人比例」「只取脸和头发」这些规则原句抄进正文。裸露和衣着留在这个人的姿势句里。两条腿留在这个人身上：大腿从这人的髋连到膝，小腿从这侧膝连到这只脚。原文坐着、两腿分开、脚在地面时，姿势句写成两只脚留在地面上，臀留在坐面上、留在髋后面，大腿留在髋前面。膝和脚留在这句姿势里。字数不够时先删光影形容词，留下这条腿。整段八十到二百二十个汉字。';
/** Private-part references supply skin only. Naming “不要腿” makes Seedream
 * drop the legs already required by the pose. */
export const seedreamPrivateSkinReference = (name: string): string =>
  `只取${name}这一下已经接触的那一处皮肤的颜色和纹理。这处皮肤留在${name}自己身上。${name}的两条腿仍按正文从髋连到脚。`;
export const SEEDREAM_STORYBOARD_CONVERTER_EXTRA = '第一句是资料里的画面风格原词。后面只写这一下的姿势。不要把规则口号写进正文。';
export const SEEDREAM_VISIBLE_IDENTITY = '每名出镜人物写一次作品名和姓名。脸和头发交给人物参考图。参考图不覆盖正文第一句的画面风格。';
export const SEEDREAM_SCALE_SENTENCE = '坐着和跪着的人按同一身材理解，用位置写出来。不要把规则口号写进正文。厘米身高留在资料里。';

const SPATIAL_CLAUSE = '剧情静帧第一句是资料里的画面风格原词，接着写这一下的机位和每人一个姿势。普通身份设定图、角色私密资料图与无人环境只落实本次目标，不从背景剧情补入人物或重演事件。';
const OUTPUT_CLAUSE = '只输出一段可直接生图的连贯正向正文。单帧大约八十到二百二十个汉字；设定板和多宫格按区域展开，整段尽量停在三百个汉字以内。不写规则名、标题、字段、JSON、Markdown、权重、BREAK、角色分段或 API 参数。必要限制写成保持某项不变。画面风格原词和这一下的姿势进入最终正文。不把规则口号写进正文。';
const REFERENCE_CLAUSE = '只有本次实际附有参考图时才写图1、图2，并按上传顺序让每张图只承担一件事：人物图只取该人的脸和头发，有翅膀、兽耳或尾巴时只取长在这个人身上的那一处；场景图只取房间；道具图只取该道具外形。没有上传就不写图号。不取设定图的站姿、多视角和多出来的身体。';
const SINGLE_CANVAS_CLAUSE = '五视图和多宫格都是一张图内部的区域：写明区域数量、位置和阅读顺序。不写一组、一系列或生成多张。比例、分辨率和张数由生图参数决定，不写进正文，也不写 --ar。';

const ordinarySystemPrompt = [
  '面向 Seedream 4.0 至 5.5，把资料整理成一条中文自然语言画面。先写图像用途，再用连贯句子写主体、行为或状态、环境；需要美感时再补风格、色彩、光影和构图。专业摄影或绘画词可以保留原词。必须出现在画面里的文字放进双引号，并写位置和字体气质；没有要求文字时，画面不出现标题、编号、标签或水印。',
  REFERENCE_CLAUSE,
  SINGLE_CANVAS_CLAUSE,
  SPATIAL_CLAUSE,
].join('\n');

const privateSystemPrompt = [
  '面向 Seedream 4.0 至 5.5，把当前私密资料整理成一条中文自然语言画面。先写用途：私密全身参考，或当前指定部位的近景。再写已有姓名与身份锚点，以及资料已经写明的身体状态、衣着或未着装状态、姿态、朝向、环境与光线。全身是一张竖向单画面、一个完整主体；局部只保留指定部位。已写明的身体状态原样进入这一帧，不改成普通肖像，也不添加资料没有的人物、动作或过程。',
  '参考图只按实际上传顺序编号。图1只锁面部、头发和体型身份，不继承参考图的姿势、服装和背景。',
  '国内火山通道对裸露和性行为审核更严，海外通道相对宽，两边都可能拒绝。正文仍按资料转写。',
  SPATIAL_CLAUSE,
].join('\n');

const basePreset = (
  value: Omit<ImagePromptCategoryPreset, 'format' | 'enabled' | 'version' | 'updatedAt'>,
): ImagePromptCategoryPreset => ({
  ...value,
  format: 'natural-language',
  enabled: true,
  version: '1.0.0',
  updatedAt: 0,
});

const narrativeOutput = '剧情画面第一句是资料里的画面风格原词，接着写这一下的姿势。不把规则口号写进正文。';

const SEEDREAM_CATEGORY_PRESET_DRAFTS: readonly ImagePromptCategoryPreset[] = [
  basePreset({
    id: 'image-preset-seedream-character',
    name: 'Seedream · 角色参考图',
    assetKind: 'character',
    description: '按本次肖像、半身或全身规格，写一条可复用的 Seedream 角色参考。',
    systemPrompt: '这是一张角色参考图。先确定本次景别和可见面，再绑定同一角色的姓名、当前形态和此时看得见的轮廓、服装、姿态、材质与光线。',
    outputRules: '肖像、半身和全身分别服从本次规格。只有明确要求全身时才保持头到脚完整。横向全身用两侧连续环境留白容纳画幅，不拉宽身体，也不自动变成设定板。',
  }),
  basePreset({
    id: 'image-preset-seedream-multi-person-character',
    name: 'Seedream · 多人角色同框',
    assetKind: 'character',
    description: '逐人写身份、站位、衣着、动作和持物。',
    systemPrompt: '这是一张多人角色同框。先确定实际入画人数和共同空间，再逐人各写一句：姓名、可见服装、身体朝向、动作、视线和持物。站位来自场面关系，不来自名单或上传顺序。',
    outputRules: '只写实际出镜的人。衣着、身体部位、动作和持物不串人。不因为选择多人预设就增加角色或让所有人面向观众。',
  }),
  basePreset({
    id: 'image-preset-seedream-character-sheet',
    name: 'Seedream · 角色设定图',
    assetKind: 'character-sheet',
    description: '一张图内按当前区域和视角组织同一角色。',
    systemPrompt: '这是一张角色设定图，全部区域属于同一角色。先写整体版式，再逐区写位置、视角、景别和该视角看得见的设计。各区共享身份、体型、服装、配色和光线。',
    outputRules: '区域数量和排列只取当前图片规格。头像区保持近景，全身区才要求完整主体。不把背面扭成正脸，不把用户指定画风换成另一种媒介。',
  }),
  basePreset({
    id: SEEDREAM_FIVE_VIEW_PRESET_ID,
    name: 'Seedream · 五视图参考板',
    assetKind: 'character-sheet',
    description: '一张横向 3:2 参考板：两个头肩特写加三个全身。',
    systemPrompt: '这是一张横向3:2的五视图参考板，恰好五个区域，不是五张图。左侧约30%上下两格：左上正面头肩特写，左下严格90度左侧面头肩特写。右侧约70%三个等宽全身：正面、严格90度左侧面、背面。五个视角是同一角色，共享身份、服装、配色和光线。',
    outputRules: '先写同一角色和整体版式，再逐区写该视角可见的身份与服装。头像区保持近景；三个全身区同一比例、同一基线。不写成一组或生成五张。',
  }),
  basePreset({
    id: 'image-preset-seedream-location',
    name: 'Seedream · 场景参考图',
    assetKind: 'location',
    description: '用连贯句子写空间、固定锚点和光线。风景场景是无人环境。',
    systemPrompt: [
      '这是一张场景参考图。写空间结构、前中后景、建筑或地貌、入口与通道、固定陈设、材质、配色、天气、时间和主光方向。',
      '当前规格为风景场景时，主体是一个视点下的连续无人环境；原资料里的人物事件只取环境事实，不写角色姓名、动作或人物剪影。',
      '仅在当前明确选择剧情快照或分镜首帧时写成这一下的静帧：',
      SEEDREAM_STILL_FRAME_CONTRACT,
    ].join('\n'),
    outputRules: `风景场景只输出空镜。${narrativeOutput}`,
  }),
  basePreset({
    id: 'image-preset-seedream-prop',
    name: 'Seedream · 道具参考图',
    assetKind: 'prop',
    description: '写清目标道具的结构、比例、材质和当前状态。',
    systemPrompt: '这是一张道具参考图。锁定一个目标道具，写轮廓、相对尺度、结构连接、材料、纹理、颜色、识别纹样和当前磨损或使用状态。',
    outputRules: '展示图、图标和局部特写按当前规格取景；完整展示只用于明确要求完整主体的画面，不把特写拉远。多角度仅在当前规格要求时出现，不重复物品、不凭空添加使用者、广告文案或标签；被遮挡部位不透视补画。',
  }),
  basePreset({
    id: 'image-preset-seedream-storyboard',
    name: 'Seedream · 分镜单帧与首尾帧',
    assetKind: 'storyboard',
    description: '冻结当前时刻的机位、景别和具名动作，写成一条静帧。',
    systemPrompt: [
      '这是一张分镜静帧。只冻结当前选定时刻：先写机位、景别和裁切，再写画内主体的这一个姿势。首帧保留开始状态，尾帧保留结束状态。',
      SEEDREAM_STILL_FRAME_CONTRACT,
    ].join('\n'),
    outputRules: `最终正文直接体现这一时刻的机位、入画范围和具名动作。去掉时间戳、台词、音效和运镜过程。${narrativeOutput}`,
  }),
  basePreset({
    id: 'image-preset-seedream-multi-person-storyboard',
    name: 'Seedream · 多人分镜与动作关系',
    assetKind: 'storyboard',
    description: '多人静帧里逐人保留站位、动作对象和画外关系。',
    systemPrompt: [
      '这是一张多人分镜静帧。先冻结当前时刻的机位和共同空间，再每人一句：位置、这一个姿势和视线。',
      SEEDREAM_STILL_FRAME_CONTRACT,
    ].join('\n'),
    outputRules: `每人一句。手、腿、胸和翅膀只写一次，并留在本人身上。${narrativeOutput}`,
  }),
  basePreset({
    id: 'image-preset-seedream-grid',
    name: 'Seedream · 多宫格视觉母版',
    assetKind: 'grid',
    description: '一张图内按行列组织连续画格。',
    systemPrompt: [
      '这是一张多宫格视觉母版，所有画格在同一张图里。先写格数、行列和阅读顺序，再逐格写一个时刻的事件、机位和实际主体。跨格保持同一人物、衣着、地点锚点、光线和风格。',
      '每个画格分别写成这一下的静帧：',
      SEEDREAM_STILL_FRAME_CONTRACT,
    ].join('\n'),
    outputRules: `当前规格是3×3时恰好九格，其它规格按实际行列。不把格数写成多张输出。${narrativeOutput}`,
  }),
  {
    ...basePreset({
      id: SEEDREAM_PRIVATE_PRESET_ID,
      name: 'Seedream · 角色私密资料图',
      assetKind: 'character-private',
      description: '把当前私密全身或指定部位写成一条 Seedream 画面说明。',
      systemPrompt: [
        MOSE_JIANGHU_PRIVATE_IMAGE_PROMPT_RULE,
        '先写 Seedream 用途句和已有身份锚点，再写资料已经写明的身体状态、姿态与光线。图1只锁面部、头发和体型。',
      ].join('\n'),
      outputRules: '输入资料末尾的当前画面规格是唯一版式合同。当前规格为单画面全身目标时，使用正向空间描述锁定唯一完整主体沿中央轴出现、取景边缘完整、主体两侧延续同一背景。输出一条可直接提交的 Seedream 正向画面提示词。',
    }),
    version: '1.7.0',
  },
];

const ordinaryPresetIds = SEEDREAM_CATEGORY_PRESET_DRAFTS
  .filter((preset) => preset.assetKind !== 'character-private')
  .map((preset) => preset.id);

const draftRule = (
  value: Omit<ImagePromptRuleSet, 'enabled' | 'version' | 'updatedAt'>,
): ImagePromptRuleSet => ({
  ...value,
  enabled: true,
  version: '1.0.0',
  updatedAt: 0,
});

const SEEDREAM_RULE_DRAFTS: readonly ImagePromptRuleSet[] = [
  draftRule({
    id: SEEDREAM_RULE_ID,
    name: 'Seedream 自然语言生图规则',
    backend: 'openai',
    format: 'natural-language',
    description: '面向 Seedream 4.0–5.5 的普通生图。用途、主体、行为、环境写成连贯句子；参考图按图1、图2分工。',
    systemPrompt: ordinarySystemPrompt,
    outputRules: OUTPUT_CLAUSE,
    categoryPresetIds: ordinaryPresetIds,
    defaultPresetByAssetKind: {
      character: 'image-preset-seedream-character',
      'character-sheet': 'image-preset-seedream-character-sheet',
      location: 'image-preset-seedream-location',
      prop: 'image-preset-seedream-prop',
      storyboard: 'image-preset-seedream-storyboard',
      grid: 'image-preset-seedream-grid',
    },
  }),
  draftRule({
    id: SEEDREAM_PRIVATE_RULE_ID,
    name: 'Seedream 私密生图规则',
    backend: 'openai',
    format: 'natural-language',
    description: '面向 Seedream 的私密资料图。按当前全身或指定部位写成一条画面说明。国内官方通道对裸露审核更严；正文仍按资料转写，被拒绝后不自动改词。',
    systemPrompt: privateSystemPrompt,
    outputRules: '只输出一条可直接提交的正向画面提示词。不把私密资料改写成湿衣薄纱或普通肖像，不写叙事过程和负面标签。已给出的空间关系进入最终生图正文。',
    categoryPresetIds: [SEEDREAM_PRIVATE_PRESET_ID],
    defaultPresetByAssetKind: {
      'character-private': SEEDREAM_PRIVATE_PRESET_ID,
    },
  }),
];

export const SEEDREAM_CATEGORY_PRESETS: readonly ImagePromptCategoryPreset[] = SEEDREAM_CATEGORY_PRESET_DRAFTS
  .map(withPropImageSpecificationPreset);
export const SEEDREAM_RULE_SETS: readonly ImagePromptRuleSet[] = SEEDREAM_RULE_DRAFTS
  .map(withPropImageSpecificationRule);

const normalizedModelName = (model: string): string => model.trim().toLowerCase().replace(/[\s_]+/gu, '-');

/** Image model ids only. Doubao chat models and the 即梦 product name do not match. */
export const isSeedreamImageModel = (model: string): boolean => (
  /(?:^|[/:])(?:dola-|doubao-)?seedream(?:$|[-.:@][a-z0-9])/u.test(normalizedModelName(model))
);
