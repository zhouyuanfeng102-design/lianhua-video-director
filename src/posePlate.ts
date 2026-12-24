import { NSFW_POSE_LIBRARY } from './nsfwPoseLibrary';

export type PoseAudience = 'ordinary' | 'nsfw';
export type PoseFormat = 'zh' | 'en' | 'sd-tags' | 'nai-tags';
export type PoseSex = 'female' | 'male';
export type PoseSource = 'story' | 'library' | 'custom';

export interface PoseLibraryEntry {
  id: string;
  name: string;
  audience: PoseAudience;
  sexes: readonly PoseSex[];
  zh: string;
  en: string;
  sdTags: string;
  naiTags: string;
}

const PLATE_ZH = '一张2:3竖向全身姿势参考图，只有这一个停住的时刻。纯黑背景，一个平视机位，影棚均匀光，浅灰哑光人模，脸是空白的。';
const PLATE_EN = 'A vertical 2:3 full-body pose reference, one settled moment. Pure black background, one eye-level camera, even studio light, matte light-gray mannequins, blank faces.';

export const POSE_LIBRARY: readonly PoseLibraryEntry[] = [
  {
    id: 'stand',
    name: '站姿-直立',
    audience: 'ordinary',
    sexes: ['female'],
    zh: `${PLATE_ZH}一名成年女性人模正面站立，双脚并拢着地，膝盖伸直，双臂垂在身侧，掌心贴着大腿，上身竖直，头朝前方。从头到脚完整入画。`,
    en: `${PLATE_EN} One adult female mannequin stands facing the camera, feet together on the floor, knees straight, arms at her sides, palms against the thighs, torso upright, head forward. Head to toe in frame.`,
    sdTags: '1girl, solo, full body, standing, feet together, arms at sides, faceless, mannequin, grey skin, black background, simple background',
    naiTags: '1girl, solo, full body, standing, feet together, arms at sides, faceless, mannequin, grey skin, black background, simple background',
  },
  {
    id: 'seiza',
    name: '坐姿-正坐',
    audience: 'ordinary',
    sexes: ['female'],
    zh: `${PLATE_ZH}一名成年女性人模正面跪坐：小腿贴地，脚背贴地，臀坐在脚跟上，两膝并拢，上身竖直，双手叠放在大腿上。从头到脚完整入画。`,
    en: `${PLATE_EN} One adult female mannequin kneels facing the camera in seiza: shins and the tops of the feet on the floor, hips sitting on the heels, knees together, torso upright, hands stacked on the thighs. Head to toe in frame.`,
    sdTags: '1girl, solo, full body, seiza, kneeling, hands on own thighs, faceless, mannequin, grey skin, black background, simple background',
    naiTags: '1girl, solo, full body, seiza, kneeling, hands on own thighs, faceless, mannequin, grey skin, black background, simple background',
  },
  {
    id: 'kneel-open',
    name: '跪姿-小开跪',
    audience: 'ordinary',
    sexes: ['female'],
    zh: `${PLATE_ZH}一名成年女性人模正面跪着：两膝分开与肩同宽，小腿贴地，脚背贴地、脚尖向后，臀坐向脚跟，上身竖直，双臂垂在身侧，掌心贴着大腿外侧。从头到脚完整入画，四肢互不重叠。`,
    en: `${PLATE_EN} One adult female mannequin kneels facing the camera: knees apart at shoulder width, shins on the floor, tops of the feet down and toes back, hips sitting toward the heels, torso upright, arms at her sides, palms on the outer thighs. Head to toe in frame, limbs unobstructed.`,
    sdTags: '1girl, solo, full body, kneeling, wariza, knees apart, arms at sides, faceless, mannequin, grey skin, black background, simple background',
    naiTags: '1girl, solo, full body, kneeling, wariza, knees apart, arms at sides, faceless, mannequin, grey skin, black background, simple background',
  },
  {
    id: 'face-stand',
    name: '站姿-相对站立',
    audience: 'ordinary',
    sexes: ['male', 'female'],
    zh: `${PLATE_ZH}画面左侧一名成年男性人模正面朝右站立，双臂垂在身侧。画面右侧一名成年女性人模正面朝左站立，双臂垂在身侧。两人相距一步，脚都在地上，各自轮廓完整，从头到脚入画。`,
    en: `${PLATE_EN} An adult male mannequin stands on the left facing right, arms at his sides. An adult female mannequin stands on the right facing left, arms at her sides. One step apart, both feet on the floor, each outline complete, head to toe in frame.`,
    sdTags: '1boy, 1girl, full body, standing, facing another, arms at sides, faceless, mannequin, grey skin, black background, simple background, BREAK, 1boy on left, standing, facing right, 1girl on right, standing, facing left',
    naiTags: 'full body, faceless, mannequin, grey skin, black background, simple background | 1boy, standing, facing right, arms at sides | 1girl, standing, facing left, arms at sides',
  },
  {
    id: 'ride-open',
    name: '骑乘-骑乘小开',
    audience: 'nsfw',
    sexes: ['male', 'female'],
    zh: `${PLATE_ZH}画面下方仰卧的是一名成年男性人模：头朝画面上方，两腿伸直并稍微分开，两臂放在身侧，髋部朝上。跨在他髋部正上方的是一名成年女性人模：面向他，两膝分开落在他腰的两侧，小腿向后贴地，上身略向前倾，两手撑在他胸口两侧。两人骨盆前后相对并贴在一起，连接处只留在这一处髋部接触上。两个人各自轮廓完整，从头到脚入画。`,
    en: `${PLATE_EN} The adult male mannequin lies on his back in the lower half, head toward the top edge, legs straight and slightly apart, arms at his sides, hips facing up. The adult female mannequin straddles his hips and faces him, knees apart beside his waist, lower legs folded back against the floor, torso leaning slightly forward, both hands braced beside his chest. Their pelvises meet front to front at that single point of contact. Each outline is complete, head to toe in frame.`,
    sdTags: '1boy, 1girl, full body, hetero, faceless, mannequin, grey skin, black background, simple background, BREAK, 1boy, lying, on back, arms at sides, 1girl, girl on top, straddling, cowgirl position, kneeling, hands on another\'s chest',
    naiTags: 'full body, hetero, faceless, mannequin, grey skin, black background, simple background | 1boy, lying, on back, arms at sides | 1girl, girl on top, straddling, cowgirl position, kneeling, hands on another\'s chest',
  },
  ...NSFW_POSE_LIBRARY,
];

export const poseLibraryFor = (audience: PoseAudience, count: number): readonly PoseLibraryEntry[] => (
  POSE_LIBRARY.filter((entry) => entry.audience === audience && entry.sexes.length === count)
);

const sexZh = (sex: PoseSex): string => sex === 'female' ? '成年女性人模' : '成年男性人模';
const sexEn = (sex: PoseSex): string => sex === 'female' ? 'adult female mannequin' : 'adult male mannequin';
const sexTag = (sex: PoseSex): string => sex === 'female' ? '1girl' : '1boy';

const zhOrdinals = ['第一名', '第二名', '第三名', '第四名', '第五名', '第六名', '第七名', '第八名', '第九名', '第十名'];
const zhCounts = ['', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十'];
const enOrdinals = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

const countSentenceZh = (sexes: readonly PoseSex[]): string => {
  if (sexes.length === 1) return `画面里只有一名${sexZh(sexes[0])}`;
  const count = zhCounts[sexes.length] || String(sexes.length);
  return `画面里有${count}名人模：${sexes.map((sex, index) => `${zhOrdinals[index] || `第${index + 1}名`}是${sexZh(sex)}`).join('，')}`;
};

const countSentenceEn = (sexes: readonly PoseSex[]): string => {
  if (sexes.length === 1) return `The frame holds one ${sexEn(sexes[0])}.`;
  const count = sexes.length === 2 ? 'two' : String(sexes.length);
  return `The frame holds ${count} mannequins: ${sexes.map((sex, index) => `the ${enOrdinals[index] || `#${index + 1}`} is an ${sexEn(sex)}`).join(', ')}.`;
};

const plateTags = (sexes: readonly PoseSex[]): string => {
  const counts = sexes.length === 1
    ? `${sexTag(sexes[0])}, solo`
    : sexes.map(sexTag).join(', ');
  return `${counts}, full body, faceless, mannequin, grey skin, black background, simple background`;
};

export interface StoryPoseCharacterFact {
  name: string;
  sex: PoseSex;
}

const mannequinSex = (sex: PoseSex): string => (sex === 'female' ? '女性人模' : '男性人模');

/** People and the segment plot sent to the text API. The selected rule set and category preset write the image prompt. */
export const storyPoseConversionSource = (
  characters: readonly StoryPoseCharacterFact[],
  poseText: string,
): string => {
  const pose = poseText.trim();
  if (!pose) return '';
  const people = characters.flatMap((character) => {
    const name = character.name.trim();
    return name ? [`${name}，${mannequinSex(character.sex)}`] : [];
  });
  return people.length ? `对应人物：\n${people.join('\n')}\n人数：${people.length}\n提示词原文：\n${pose}` : pose;
};

const POSE_DIALOGUE_MARK = '【本段实际对白记录】';

/** Dialogue records and production notes stay out of a segment body. */
export const poseProseFromStory = (content: string): string => {
  const marker = content.indexOf(POSE_DIALOGUE_MARK);
  return (marker >= 0 ? content.slice(0, marker) : content).trim();
};

/** The saved Chinese prompt, unchanged. Story excerpts are not a substitute. */
export const posePlotForStory = (promptText: string): string => promptText.trim();

export interface PoseRenderInput {
  audience: PoseAudience;
  format: PoseFormat;
  source: PoseSource;
  libraryId?: string;
  poseText?: string;
  sexes: readonly PoseSex[];
}

export const renderPosePrompt = (input: PoseRenderInput): string => {
  const library = input.source === 'library'
    ? POSE_LIBRARY.find((entry) => entry.id === input.libraryId && entry.audience === input.audience && entry.sexes.length === input.sexes.length)
    : undefined;
  if (library) {
    if (input.format === 'en') return library.en;
    if (input.format === 'sd-tags') return library.sdTags;
    if (input.format === 'nai-tags') return library.naiTags;
    return library.zh;
  }
  const pose = (input.poseText || '').trim();
  if (!pose || input.sexes.length < 1) return '';
  const contact = input.audience === 'nsfw'
    ? '接触只保留这段姿势里已经写明的那一处。'
    : '这一张只画站、坐、跪、手脚和朝向。';
  const contactEn = input.audience === 'nsfw'
    ? 'Keep only the contact this pose text already states.'
    : 'This plate shows stance, limbs, and facing.';
  if (input.format === 'zh') {
    return `${PLATE_ZH}${countSentenceZh(input.sexes)}。姿势是：${pose}。${contact}每个人从头到脚入画，四肢轮廓分开。`;
  }
  if (input.format === 'en') {
    return `${PLATE_EN} ${countSentenceEn(input.sexes)} Pose: ${pose}. ${contactEn} Each figure is head to toe in frame, with a separate outline.`;
  }
  const body = plateTags(input.sexes);
  const detail = pose.replace(/[,|]/gu, ' ');
  if (input.format === 'nai-tags' && input.sexes.length >= 2) {
    return `${body} | ${input.sexes.map((sex) => `${sexTag(sex)}, ${detail}`).join(' | ')}`;
  }
  return `${body}, ${detail}`;
};
